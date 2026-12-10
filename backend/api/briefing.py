import json
import os
from datetime import datetime, timedelta, timezone
from typing import Optional

from sqlalchemy.orm import Session

from database import AppSetting, Article, Briefing, Feed
from llm import complete_json, resolve_provider

BRIEFING_MIN_SCORE = float(os.getenv("BRIEFING_MIN_SCORE", "6.0"))
BRIEFING_MAX_ARTICLES = int(os.getenv("BRIEFING_MAX_ARTICLES", "40"))
BRIEFING_LANGUAGE = os.getenv("BRIEFING_LANGUAGE", "français")

MAX_TITLE = 160
MAX_BULLET = 180


def compact_articles(rows: list[dict]) -> list[dict]:
    """Reduce article rows to the minimum the LLM needs to cluster + synthesize."""
    out = []
    for r in rows:
        out.append({
            "id": r["id"],
            "title": (r["title"] or "")[:MAX_TITLE],
            "score": r["score"],
            "feed_name": r.get("feed_name", ""),
            "tags": (r.get("tags") or [])[:5],
            "summary_bullets": [b[:MAX_BULLET] for b in (r.get("summary_bullets") or [])[:3]],
        })
    return out


_SYSTEM_TEMPLATE = (
    "Tu es l'éditeur de briefing de MakhalReader{reader_context}.\n"
    "On te donne les meilleurs articles ({window_label}, métadonnées compactes).\n"
    "Produis un briefing en {language}, dense, clair et sans bla-bla.\n"
    "{profile_note}\n"
    "Règles:\n"
    "- Regroupe les articles par THÈME (3 à 6 sections). Ne crée pas une section par article.\n"
    "- Pour chaque section: un titre court, une synthèse d'un paragraphe (ce qui se passe, "
    "ce qui est nouveau vs déjà-vu), et une phrase 'pourquoi ça compte'.\n"
    "- Identifie les tendances transversales entre sources.\n"
    "- Choisis AU PLUS 3 articles à vraiment ouvrir (top_picks), les plus denses.\n"
    "- N'invente aucun fait: utilise seulement les métadonnées fournies.\n"
    "- Réfère les articles par leur id numérique uniquement.\n"
    "{continuity_note}\n"
    "Réponds avec un UNIQUE objet JSON valide, sans texte autour, de cette forme:\n"
    '{{"intro": "1-2 phrases", "sections": [{{"title": "...", "synthesis": "...", '
    '"why_it_matters": "...", "article_ids": [12, 45]}}], "top_picks": [45, 12, 78]}}'
)


def _load_profile_dict(db: Session) -> dict:
    row = db.query(AppSetting).filter(AppSetting.key == "scoring_profile").first()
    if not row or not row.value_json:
        return {}
    try:
        data = json.loads(row.value_json)
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def _window_label(hours: int) -> str:
    if hours >= 144:
        return "revue hebdomadaire des 7 derniers jours"
    if hours >= 40:
        return f"des dernières {hours}h"
    return "des dernières 24h"


def _previous_briefing_topics(db: Session) -> list[str]:
    prev = db.query(Briefing).order_by(Briefing.generated_at.desc()).first()
    if not prev or not prev.content_json:
        return []
    try:
        content = json.loads(prev.content_json)
        return [
            str(s.get("title", "")).strip()
            for s in (content.get("sections") or [])
            if isinstance(s, dict) and str(s.get("title", "")).strip()
        ][:6]
    except Exception:
        return []


def build_briefing_messages(
    items: list[dict],
    language: str,
    *,
    hours: int = 24,
    previous_topics: Optional[list[str]] = None,
    profile: Optional[dict] = None,
) -> list[dict]:
    prof = profile or {}
    reader_name = str(prof.get("reader_name") or "").strip()
    reader_role = str(prof.get("reader_role") or "").strip()
    topics = [str(t).strip() for t in (prof.get("high_value_topics") or []) if str(t).strip()][:6]

    context_parts: list[str] = []
    if reader_name:
        context_parts.append(f"pour {reader_name}")
    if reader_role:
        context_parts.append(f"({reader_role})")
    reader_context = f", {' '.join(context_parts)}" if context_parts else ""

    profile_note = ""
    if topics:
        profile_note = "Centres d'intérêt prioritaires du lecteur : " + " ; ".join(topics) + ".\n"

    continuity_note = ""
    if previous_topics:
        continuity_note = (
            "- Sujets déjà couverts dans le briefing précédent : "
            + ", ".join(previous_topics)
            + ". Signale explicitement ce qui est réellement nouveau vs simple suite.\n"
        )
    user = (
        f"Articles ({len(items)}), triés par score décroissant:\n"
        f"{json.dumps(items, ensure_ascii=False)}"
    )
    return [
        {
            "role": "system",
            "content": _SYSTEM_TEMPLATE.format(
                reader_context=reader_context,
                profile_note=profile_note,
                language=language,
                window_label=_window_label(hours),
                continuity_note=continuity_note,
            ),
        },
        {"role": "user", "content": user},
    ]


def _clean_ids(ids, valid_ids: set[int]) -> list[int]:
    seen, out = set(), []
    for x in ids if isinstance(ids, list) else []:
        try:
            i = int(x)
        except (TypeError, ValueError):
            continue
        if i in valid_ids and i not in seen:
            seen.add(i)
            out.append(i)
    return out


def parse_briefing(raw: dict, valid_ids: set[int]) -> Optional[dict]:
    """Validate the LLM output. Returns a clean dict or None if structurally unusable."""
    if not isinstance(raw, dict):
        return None
    sections_in = raw.get("sections")
    if not isinstance(sections_in, list) or not sections_in:
        return None

    sections = []
    for s in sections_in:
        if not isinstance(s, dict):
            continue
        ids = _clean_ids(s.get("article_ids"), valid_ids)
        if not ids:
            continue
        sections.append({
            "title": str(s.get("title", "")).strip()[:120] or "Sans titre",
            "synthesis": str(s.get("synthesis", "")).strip()[:1200],
            "why_it_matters": str(s.get("why_it_matters", "")).strip()[:300],
            "article_ids": ids,
        })
    if not sections:
        return None

    return {
        "intro": str(raw.get("intro", "")).strip()[:600],
        "sections": sections,
        "top_picks": _clean_ids(raw.get("top_picks"), valid_ids)[:3],
    }


def assemble_content(parsed: dict, articles_by_id: dict[int, dict]) -> dict:
    """Attach a denormalized snapshot of every referenced article (self-contained briefing)."""
    referenced: set[int] = set(parsed.get("top_picks", []))
    for s in parsed["sections"]:
        referenced.update(s["article_ids"])

    articles = {}
    for aid in referenced:
        r = articles_by_id.get(aid)
        if not r:
            continue
        articles[str(aid)] = {
            "id": r["id"],
            "title": r["title"],
            "url": r["url"],
            "score": r["score"],
            "feed_name": r.get("feed_name", ""),
            "tags": (r.get("tags") or [])[:5],
            "summary_bullets": (r.get("summary_bullets") or [])[:3],
            "reading_time": r.get("reading_time"),
            "read_at": r.get("read_at"),
        }
    return {
        "intro": parsed["intro"],
        "sections": parsed["sections"],
        "top_picks": parsed["top_picks"],
        "articles": articles,
    }


def select_articles(db: Session, hours: int) -> tuple[list[dict], datetime, datetime]:
    """Fetch scored articles in the window as plain dicts (with feed name + parsed json)."""
    window_end = datetime.now(timezone.utc)
    window_start = window_end - timedelta(hours=hours)
    rows = (
        db.query(Article, Feed.name.label("feed_name"))
        .join(Feed, Article.feed_id == Feed.id)
        .filter(
            Article.created_at >= window_start,
            Article.score.isnot(None),
            Article.score >= BRIEFING_MIN_SCORE,
        )
        .order_by(Article.score.desc())
        .limit(BRIEFING_MAX_ARTICLES)
        .all()
    )
    articles = []
    for art, feed_name in rows:
        articles.append({
            "id": art.id,
            "title": art.title,
            "url": art.url,
            "score": art.score,
            "feed_name": feed_name or "",
            "tags": json.loads(art.tags_json or "[]"),
            "summary_bullets": json.loads(art.summary_bullets_json or "[]"),
            "reading_time": art.reading_time,
            "read_at": art.read_at.isoformat() if art.read_at else None,
        })
    return articles, window_start, window_end


async def generate_briefing(db: Session, *, hours: int = 24, llm=complete_json) -> Optional[Briefing]:
    """Build and persist a Briefing for the last `hours`. Returns the row, or None."""
    articles, window_start, window_end = select_articles(db, hours)
    if not articles:
        return None

    by_id = {a["id"]: a for a in articles}
    previous_topics = _previous_briefing_topics(db)
    profile = _load_profile_dict(db)
    language = str(profile.get("preferred_language") or "").strip() or BRIEFING_LANGUAGE
    messages = build_briefing_messages(
        compact_articles(articles),
        language,
        hours=hours,
        previous_topics=previous_topics,
        profile=profile,
    )
    raw = await llm(messages, max_tokens=4096, temperature=0.4)
    if raw is None:
        return None

    parsed = parse_briefing(raw, valid_ids=set(by_id))
    if parsed is None:
        return None

    content = assemble_content(parsed, by_id)
    content["window_hours"] = hours
    _, _, _, model_used = resolve_provider()

    briefing = Briefing(
        generated_at=window_end,
        window_start=window_start,
        window_end=window_end,
        model_used=model_used,
        article_count=len(articles),
        content_json=json.dumps(content, ensure_ascii=False),
    )
    db.add(briefing)
    db.commit()
    db.refresh(briefing)
    return briefing
