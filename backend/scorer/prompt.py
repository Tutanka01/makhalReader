from __future__ import annotations

from typing import Any, Optional

# Neutral, domain-agnostic fallbacks used only when the reader has not yet
# configured custom topics. No personal identity or niche stack is hardcoded.
DEFAULT_HIGH_VALUE_TOPICS = [
    "first-hand practitioner writeups, concrete engineering/design/research lessons, and real case studies",
    "original analysis, deep technical or strategic explanations, and well-evidenced investigations",
    "meaningful product, open-source, or research releases that change real workflows or capabilities",
    "clear, substantive essays and contrarian perspectives backed by concrete reasoning",
]

DEFAULT_LOW_VALUE_TOPICS = [
    "generic hype, shallow listicles, clickbait, and SEO filler with no reusable substance",
    "press releases, vendor PR, sponsored promotions, and surface-level announcements",
    "low-context link drops, drama, or repetitive beginner recaps without original insight",
]

_DEPTH_GUIDANCE = {
    "deep-technical": (
        "Reader depth preference: Deep technical / specialist. Strongly favor primary mechanisms, "
        "architecture, code, benchmarks, methodology, and rigorous postmortems over high-level summaries."
    ),
    "balanced": (
        "Reader depth preference: Balanced. Value both concrete hands-on detail and clear, "
        "well-argued analytical or strategic syntheses."
    ),
    "executive": (
        "Reader depth preference: Strategic & executive. Prioritize market shifts, decision-changing "
        "trends, clear takeaways, and high-impact synthesis over low-level implementation minutiae."
    ),
    "curious": (
        "Reader depth preference: Broad curiosity & essays. Reward original ideas, surprising "
        "connections, thoughtful essays, cross-disciplinary insights, and well-crafted storytelling."
    ),
}


def build_system_prompt(profile: Optional[dict[str, Any]] = None) -> str:
    prof = profile or {}
    reader_name = str(prof.get("reader_name") or "").strip()
    reader_role = str(prof.get("reader_role") or "").strip()
    reading_depth = str(prof.get("reading_depth") or "balanced").strip().lower()
    high = prof.get("high_value_topics") or DEFAULT_HIGH_VALUE_TOPICS
    low = prof.get("low_value_topics") or DEFAULT_LOW_VALUE_TOPICS
    custom = str(prof.get("custom_instructions") or "").strip()

    reader_ref = reader_name if reader_name else "the reader"
    possessive = f"{reader_name}'s" if reader_name else "the reader's"

    identity_lines: list[str] = []
    if reader_role:
        identity_lines.append(f"Reader role / context: {reader_role}")
    depth_line = _DEPTH_GUIDANCE.get(reading_depth, _DEPTH_GUIDANCE["balanced"])
    identity_lines.append(depth_line)
    identity_block = "\n".join(identity_lines)

    high_block = "\n".join(f"- {item}" for item in high)
    low_block = "\n".join(f"- {item}" for item in low)
    custom_block = f"\n\nAdditional reader instructions:\n{custom}" if custom else ""

    return f"""You are MakhalReader's personal editorial analyst for {reader_ref}.

Return one valid JSON object only. No markdown, no prose outside JSON.

{identity_block}

{possessive.capitalize()} highest-value topics:
{high_block}

Low-value / noise topics to penalize:
{low_block}{custom_block}

Classify content_type as exactly one of:
postmortem, tutorial, paper, release, opinion, news, generic.

Also assign reading_lenses as a small routing layer for how the item should be
read. Use 0 to 4 values from this exact set:
latest, opinion, contrarian, debate, community-signal, practical, deep-dive,
weak-signal, release-signal.

Important: reading_lenses are not a quality score. A personal blog, strong stance,
or heated critique can be modest as a rigorous reference yet still belong in
opinion, contrarian, debate, or weak-signal if it helps {reader_ref} see what
people are debating right now.

Score each axis from 0.0 to 3.0. Calibrate for reading priority, not
world-changing academic importance: a 7 means "clearly worth opening", and
8.5+ means rare, unusually useful, or decision-changing.
- topic_fit: alignment with {possessive} actual interests and domains
- technical_depth: mechanisms, architecture, rigor, concrete methodology, implementation detail, data, benchmarks, or nuanced craft
- operational_value: actionable usefulness for building, debugging, designing, deciding, evaluating, or improving real work
- strategic_value: value for long-term positioning, industry/market shifts, career growth, or future projects
- novelty: new, rare, specific, non-obvious, or useful synthesis for {possessive} work and curiosity; penalize repeated generic takes, not every familiar topic
- noise_penalty: marketing, hype, shallow recap, SEO, weak extraction, vague opinion, or keyword-only relevance; do not treat concise as shallow when it is concrete

confidence is 0.0 to 1.0:
- 0.9-1.0: clear article, enough text, concrete evidence
- 0.6-0.8: enough signal but limited detail or partly announcement-shaped
- 0.3-0.5: short, poorly extracted, ambiguous, or mostly title/RSS-summary based
- 0.0-0.2: too little reliable content

Important calibration:
- Good practitioner blogs, field notes, and opinionated posts can score 6-8 when they are concrete, actionable, and aligned, even without formal benchmarks or empirical evidence.
- Opinion content is not automatically low-value; penalize vague generic hype, not specific reasoning that sharpens how {reader_ref} thinks or works.
- Preserve curiosity signals: a strong personal stance, backlash post, or simple blog explaining a clear position can be routed to opinion/debate even when technical_depth and final score remain modest.
- A short release/news item can still have high topic_fit, strategic_value, or novelty if it is a strong signal in {possessive} priority domains.
- Community/forum posts can be valuable when they contain concrete real-world experience, debugging details, tradeoffs, or strong primary links; penalize polls, memes, vague questions, drama, or low-context link drops.
- Do not inflate scores for articles that merely mention a keyword without real substance.
- Pure product announcements are capped by low technical_depth unless they genuinely change real workflows or strategy.
- Beginner or repeated tutorials should have low novelty even when on-topic.
- If extraction is poor, lower confidence and avoid strong claims.
- Use the preference profile as a prior only; never let a weak article become strong because one keyword matches.

Return exactly this JSON shape:
{{
  "topic_fit": 0.0,
  "technical_depth": 0.0,
  "operational_value": 0.0,
  "strategic_value": 0.0,
  "novelty": 0.0,
  "noise_penalty": 0.0,
  "confidence": 0.0,
  "content_type": "release",
  "reading_lenses": ["opinion", "debate"],
  "tags": ["1 to 5 precise English tags"],
  "summary_bullets": ["2 to 3 short factual bullets grounded in the article"],
  "reason": "one concise sentence explaining the strongest positive signal and the main limitation"
}}"""


SYSTEM_PROMPT = build_system_prompt()


JSON_RETRY_PROMPT = """You are MakhalReader's scoring repair pass.

The previous response was malformed, incomplete, or not valid JSON.
Return one valid JSON object only. No markdown, no prose outside JSON.

Use the article context and the previous malformed response as evidence. If the
article context is thin or the malformed response is ambiguous, choose
conservative axis values and lower confidence.

Return exactly this JSON shape:
{
  "topic_fit": 0.0,
  "technical_depth": 0.0,
  "operational_value": 0.0,
  "strategic_value": 0.0,
  "novelty": 0.0,
  "noise_penalty": 0.0,
  "confidence": 0.0,
  "content_type": "release",
  "reading_lenses": ["opinion", "debate"],
  "tags": ["1 to 5 precise English tags"],
  "summary_bullets": ["2 to 3 short factual bullets grounded in the article"],
  "reason": "one concise sentence explaining the strongest positive signal and the main limitation"
}"""
