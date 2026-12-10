"""Tests for v2 extractor additions (GitHub Releases & Hacker News enrichment)."""
import asyncio
import sys
from pathlib import Path
from unittest.mock import AsyncMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import extractor as ext_mod
from extractor import (
    ExtractRequest,
    build_hn_discussion_block,
    extract_github_release,
    extract_hackernews_item,
    extract_hn_item_id,
    is_github_release_url,
    is_hackernews_url,
)


def test_github_release_extraction():
    url = "https://github.com/cilium/cilium/releases/tag/v1.17.0"
    assert is_github_release_url(url) is True
    assert is_github_release_url("https://github.com/cilium/cilium") is False

    html = """
    <html><body>
      <h1>v1.17.0</h1>
      <div class="markdown-body">
        <h2>Major Changes</h2>
        <ul><li>Improved BGP Control Plane performance and reduced memory usage.</li></ul>
      </div>
    </body></html>
    """
    data = extract_github_release(html, url)
    assert "cilium" in data["title"].lower()
    assert "v1.17.0" in data["title"]
    assert "BGP Control Plane" in data["text"]
    assert data["author"] == "cilium"


def test_hackernews_url_parsing():
    assert extract_hn_item_id("https://news.ycombinator.com/item?id=42001234") == "42001234"
    assert extract_hn_item_id("https://news.ycombinator.com/item?id=99&p=2") == "99"
    assert is_hackernews_url("https://news.ycombinator.com/item?id=42001234") is True
    assert is_hackernews_url("https://news.ycombinator.com/newest") is False
    assert is_hackernews_url("https://example.com/item?id=42") is False


def test_build_hn_discussion_block():
    sample_item = {
        "id": 42001234,
        "points": 312,
        "children": [
            {
                "author": "sre_vet",
                "text": "<p>We hit the exact same BGP route leak during a regional failover last year. Rate-limiting announcements saved us.</p>",
                "children": [
                    {"author": "netops", "text": "<p>RPKI + max-prefix limits are mandatory in production.</p>", "children": []}
                ],
            },
            {"author": "short", "text": "<p>Nice!</p>", "children": []},
            {"author": "deleted_user", "text": "[deleted]", "children": []},
            {
                "author": "sec_eng",
                "text": "<p>Worth noting that this failure mode also affects multi-cluster Cilium deployments when kube-proxy replacement is enabled.</p>",
                "children": [],
            },
        ],
    }
    html, text = build_hn_discussion_block(sample_item, "https://news.ycombinator.com/item?id=42001234")
    assert 'class="hn-discussion"' in html
    assert "312 pts" in html
    assert "5 commentaires" in html
    assert "sre_vet" in html
    assert "sec_eng" in html
    assert "Nice!" not in html
    assert "312 pts" in text
    assert "sre_vet" in text


def test_extract_hackernews_self_post():
    sample_item = {
        "id": 42009999,
        "title": "Ask HN: Best postmortems that actually changed how you run production?",
        "author": "oncall_lead",
        "points": 428,
        "url": None,
        "text": "<p>Looking for brutally honest SRE postmortems with concrete architectural takeaways rather than PR apologies.</p>",
        "children": [
            {
                "author": "db_ops",
                "text": "<p>The GitLab 2017 database outage and Cloudflare's 2019 regex CPU exhaustion postmortem remain gold standards for transparency.</p>",
                "children": [],
            }
        ],
    }
    req = ExtractRequest(url="https://news.ycombinator.com/item?id=42009999")
    with patch.object(ext_mod, "fetch_hn_item", new=AsyncMock(return_value=sample_item)):
        data = asyncio.run(extract_hackernews_item(AsyncMock(), req))
    assert data["title"].startswith("Ask HN:")
    assert data["author"] == "oncall_lead"
    assert data["discussion_url"] == "https://news.ycombinator.com/item?id=42009999"
    assert "428 pts" in data["text"]
    assert "Cloudflare" in data["text"]
    assert 'class="hn-discussion"' in data["raw_html"]


def test_extract_endpoint_enriches_external_article_with_hn_discussion():
    article_html = """
    <html><head><title>Deep Dive into Linux eBPF</title></head>
    <body><article><h1>Deep Dive into Linux eBPF</h1>
    <p>""" + ("Linux eBPF lets SRE and security teams inspect kernel events safely in production without loading custom modules. " * 8) + """</p>
    </article></body></html>
    """
    sample_hn = {
        "id": 42005555,
        "points": 245,
        "children": [
            {
                "author": "kernel_dev",
                "text": "<p>Verifier limits improved drastically in Linux 6.6+, making CO-RE programs far easier to maintain across distros.</p>",
                "children": [],
            }
        ],
    }
    req = ExtractRequest(
        url="https://infra.example.com/ebpf-deep-dive",
        discussion_url="https://news.ycombinator.com/item?id=42005555",
    )
    with (
        patch.object(ext_mod, "fetch_url", new=AsyncMock(return_value=article_html)),
        patch.object(ext_mod, "fetch_hn_item", new=AsyncMock(return_value=sample_hn)),
    ):
        resp = asyncio.run(ext_mod.extract(req))
    assert resp.extraction_failed is False
    assert resp.discussion_url == "https://news.ycombinator.com/item?id=42005555"
    assert "245 pts" in (resp.content_text or "")
    assert "kernel_dev" in (resp.content_text or "")
    assert 'class="hn-discussion"' in (resp.content_html or "")
