"""Tests for MakhalReader v2 API features (FTS5, Feed ROI, Save URL, Scoring Profile, Cleanup safety, Ask v2)."""
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from database import Article, Feed, Highlight, SessionLocal, init_db
import main as api_main


def _auth_client() -> TestClient:
    init_db()
    client = TestClient(api_main.app)
    resp = client.post("/auth/login", json={"password": "test-password", "remember": False})
    assert resp.status_code == 200
    return client


def _seed_feed(db, url: str, name: str, category: str = "Infra") -> Feed:
    feed = db.query(Feed).filter(Feed.url == url).first()
    if feed:
        return feed
    feed = Feed(url=url, name=name, category=category, active=True)
    db.add(feed)
    db.commit()
    db.refresh(feed)
    return feed


def test_cleanup_protects_highlighted_and_liked_articles():
    init_db()
    db = SessionLocal()
    try:
        feed = _seed_feed(db, "https://cleanup-test.example.com/rss", "Cleanup Feed")
        old_dt = datetime.now(timezone.utc) - timedelta(days=120)

        a_plain = Article(
            feed_id=feed.id,
            title="Old plain article",
            url="https://cleanup-test.example.com/plain",
            content_text="plain text",
            created_at=old_dt,
            bookmarked=False,
        )
        a_hl = Article(
            feed_id=feed.id,
            title="Old highlighted article",
            url="https://cleanup-test.example.com/hl",
            content_text="important quote here",
            created_at=old_dt,
            bookmarked=False,
        )
        a_liked = Article(
            feed_id=feed.id,
            title="Old liked article",
            url="https://cleanup-test.example.com/liked",
            content_text="great postmortem",
            created_at=old_dt,
            bookmarked=False,
            user_feedback=1,
        )
        db.add_all([a_plain, a_hl, a_liked])
        db.commit()
        db.refresh(a_plain)
        db.refresh(a_hl)
        db.refresh(a_liked)

        db.add(
            Highlight(
                article_id=a_hl.id,
                selected_text="important quote",
                color="yellow",
                created_at=old_dt,
            )
        )
        db.commit()
        plain_id, hl_id, liked_id = a_plain.id, a_hl.id, a_liked.id

        deleted = api_main._run_cleanup()
        assert deleted >= 1
        db.expire_all()
        assert db.query(Article).filter(Article.id == plain_id).first() is None
        assert db.query(Article).filter(Article.id == hl_id).first() is not None
        assert db.query(Article).filter(Article.id == liked_id).first() is not None
    finally:
        db.close()


def test_fts_search_operators_and_related_articles():
    client = _auth_client()
    db = SessionLocal()
    try:
        f1 = _seed_feed(db, "https://f1.example.com/rss", "Cloudflare Blog", "Infra")
        f2 = _seed_feed(db, "https://f2.example.com/rss", "The New Stack", "Infra")
        now = datetime.now(timezone.utc)

        a1 = Article(
            feed_id=f1.id,
            title="Cilium eBPF BGP routing outage postmortem",
            url="https://f1.example.com/cilium-bgp",
            content_text="Deep analysis of Cilium eBPF BGP route leaks in Kubernetes clusters.",
            tags_json='["cilium", "ebpf", "bgp"]',
            score=9.1,
            scoring_status="done",
            created_at=now,
        )
        a2 = Article(
            feed_id=f2.id,
            title="Postmortem: Cilium eBPF BGP routing incident details",
            url="https://f2.example.com/cilium-bgp-recap",
            content_text="Summary of the Cilium eBPF BGP incident.",
            tags_json='["cilium", "ebpf", "kubernetes"]',
            score=7.4,
            scoring_status="done",
            created_at=now,
        )
        db.add_all([a1, a2])
        db.commit()
        db.refresh(a1)
        db.refresh(a2)
        a1_id, a2_id = a1.id, a2.id
    finally:
        db.close()

    # Operator search: tag + score + free text
    res = client.get("/api/articles", params={"search": "tag:cilium score:>8 postmortem"})
    assert res.status_code == 200
    ids = [a["id"] for a in res.json()]
    assert a1_id in ids
    assert a2_id not in ids

    # Related articles clustering
    detail = client.get(f"/api/articles/{a1_id}")
    assert detail.status_code == 200
    rel_ids = [r["id"] for r in detail.json()["related_articles"]]
    assert a2_id in rel_ids


def test_scoring_profile_feed_roi_batch_read_rescore_and_highlights_hub():
    client = _auth_client()

    # Scoring profile GET (unconfigured neutral default on fresh DB — no personal profile hardcoded)
    p0 = client.get("/api/settings/scoring-profile")
    assert p0.status_code == 200
    assert p0.json()["configured"] is False
    assert p0.json()["high_value_topics"] == []
    assert p0.json()["reader_name"] == ""

    # Starter feed packs are exposed for onboarding
    packs = client.get("/api/settings/starter-packs")
    assert packs.status_code == 200
    pack_domains = {p["domain"] for p in packs.json()}
    assert {"ai-agents", "product-design", "science-deeptech"}.issubset(pack_domains)

    # First-login onboarding completion saves profile, applies starter feeds & marks configured=True
    onb = client.post(
        "/api/settings/onboarding/complete",
        json={
            "reader_name": "Alex",
            "reader_role": "Product Designer",
            "selected_domains": ["product-design", "frontend-web"],
            "reading_depth": "curious",
            "preferred_language": "français",
            "high_value_topics": ["Design systems & UI craft", "Local-first web apps"],
            "low_value_topics": ["Generic hype"],
            "boost_keywords": ["Design-Systems", "Local-First"],
            "mute_keywords": ["Sponsored"],
            "custom_instructions": "Favor thoughtful essays and real case studies.",
            "starter_feed_domains": ["product-design"],
            "replace_existing_feeds": False,
            "rescore_recent": False,
        },
    )
    assert onb.status_code == 200
    onb_body = onb.json()
    assert onb_body["profile"]["configured"] is True
    assert onb_body["profile"]["reader_name"] == "Alex"
    assert onb_body["profile"]["reading_depth"] == "curious"
    assert onb_body["profile"]["boost_keywords"] == ["design-systems", "local-first"]
    assert onb_body["feeds_added"] >= 1

    updated = client.put(
        "/api/settings/scoring-profile",
        json={
            "reader_name": "Alex",
            "high_value_topics": ["eBPF and Linux kernel"],
            "low_value_topics": ["AI hype"],
            "boost_keywords": ["Cilium", "CVE"],
            "mute_keywords": ["Webinar"],
            "custom_instructions": "Focus on production Kubernetes.",
        },
    )
    assert updated.status_code == 200
    body = updated.json()
    assert body["configured"] is True
    assert body["boost_keywords"] == ["cilium", "cve"]
    assert body["mute_keywords"] == ["webinar"]

    # Internal profile endpoint enforces secret
    assert client.get("/api/internal/scoring-profile").status_code == 403
    ip = client.get("/api/internal/scoring-profile", headers={"X-Internal-Secret": "test-secret"})
    assert ip.status_code == 200
    assert ip.json()["boost_keywords"] == ["cilium", "cve"]

    # Feed discovery helper
    html = '<html><head><link rel="alternate" type="application/atom+xml" href="/feed.atom"></head></html>'
    assert api_main._discover_feed_urls_in_html(html, "https://blog.example.com/posts") == [
        "https://blog.example.com/feed.atom"
    ]

    # Save URL (mocking extractor call)
    fake_extract_resp = AsyncMock()
    fake_extract_resp.is_success = True
    fake_extract_resp.json = lambda: {
        "title": "Saved Deep Dive",
        "content_html": "<p>Full body text</p>",
        "content_text": "Full body text for testing save url",
        "images": [],
        "author": "Alice",
        "read_time_minutes": 4,
        "extraction_failed": False,
        "canonical_url": None,
        "discussion_url": "https://news.ycombinator.com/item?id=12345",
    }
    with patch("main.httpx.AsyncClient.post", new=AsyncMock(return_value=fake_extract_resp)):
        saved = client.post("/api/articles/save", json={"url": "https://saved.example.com/post?utm_source=x", "bookmark": True})
    assert saved.status_code == 200
    saved_id = saved.json()["id"]
    assert saved.json()["bookmarked"] is True
    assert saved.json()["discussion_url"] == "https://news.ycombinator.com/item?id=12345"

    # Highlight + global highlights hub
    hl = client.post(
        f"/api/articles/{saved_id}/highlights",
        json={"selected_text": "Full body text", "color": "green", "note": "Keep this"},
    )
    assert hl.status_code == 201
    hub = client.get("/api/highlights", params={"color": "green", "search": "Keep"})
    assert hub.status_code == 200
    assert any(h["article_id"] == saved_id for h in hub.json())

    # Batch read & rescore
    br = client.post("/api/articles/batch-read", json={"article_ids": [saved_id]})
    assert br.status_code == 200
    assert br.json()["marked_read"] == 1

    rs = client.post(f"/api/articles/{saved_id}/rescore")
    assert rs.status_code == 200
    assert rs.json()["status"] == "queued"

    # Curated SRE/Cloud/Infra, Cyber & Hacker News starter packs + 1-click install endpoint
    packs_by_domain = {p["domain"]: p for p in packs.json()}
    infra_urls = [f["url"] for f in packs_by_domain["cloud-infra"]["feeds"]]
    sec_urls = [f["url"] for f in packs_by_domain["security"]["feeds"]]
    assert len(infra_urls) == len(set(infra_urls))
    assert len(sec_urls) == len(set(sec_urls))
    assert "https://charity.wtf/feed/" in infra_urls
    assert "https://brooker.co.za/blog/rss.xml" in infra_urls
    assert any(u.startswith("https://hnrss.org/") for u in infra_urls)
    assert "https://words.filippo.io/rss/" in sec_urls
    assert "https://securitylabs.datadoghq.com/rss/feed.xml" in sec_urls
    assert any(u.startswith("https://hnrss.org/") for u in sec_urls)

    # Install single catalog feed, then full pack (idempotent skip on already-added)
    one = client.post(
        "/api/feeds/starter-packs",
        json={"feed_urls": ["https://charity.wtf/feed/"]},
    )
    assert one.status_code == 200
    assert one.json() == {"added": 1, "reactivated": 0, "skipped": 0}

    full = client.post(
        "/api/feeds/starter-packs",
        json={"domains": ["cloud-infra"]},
    )
    assert full.status_code == 200
    full_body = full.json()
    assert full_body["added"] == len(infra_urls) - 1
    assert full_body["skipped"] == 1

    # Re-applying the same pack skips everything
    again = client.post("/api/feeds/starter-packs", json={"domains": ["cloud-infra"]})
    assert again.status_code == 200
    assert again.json()["added"] == 0
    assert again.json()["skipped"] == len(infra_urls)

    # Reject empty/invalid pack request
    bad = client.post("/api/feeds/starter-packs", json={"domains": ["does-not-exist"]})
    assert bad.status_code == 400


    # Ask context keeps head + tail on long articles
    long_art = Article(title="Long", content_text=("A" * 20000) + ("Z" * 10000))
    ctx = api_main._build_ask_context(long_art, max_chars=24000)
    assert ctx.startswith("AAAA")
    assert ctx.endswith("ZZZZ")
    assert len(ctx) <= 24100
