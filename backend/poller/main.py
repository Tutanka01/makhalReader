import asyncio
import os
import re
import time
from contextlib import suppress
from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qs, urlencode, urlparse, urlunparse

import feedparser
import httpx
import structlog
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from tenacity import retry, stop_after_attempt, wait_exponential

logger = structlog.get_logger()

API_BASE = "http://api:8000"
EXTRACTOR_BASE = "http://extractor:8001"
SCORER_BASE = "http://scorer:8002"
API_SECRET = os.getenv("API_SECRET", "changeme")
FETCH_INTERVAL_MINUTES = int(os.getenv("FETCH_INTERVAL_MINUTES", "720"))

# --- Guardrails ---
# Max new articles ingested per feed per poll cycle.
MAX_NEW_PER_FEED = int(os.getenv("MAX_NEW_ARTICLES_PER_FEED", "5"))
# Articles older than this are skipped entirely (not stored, not scored).
MAX_ARTICLE_AGE_DAYS = int(os.getenv("MAX_ARTICLE_AGE_DAYS", "7"))
# Pause (seconds) after each LLM scoring call, per concurrent scoring slot.
SCORE_DELAY_SECONDS = float(os.getenv("SCORE_DELAY_SECONDS", "2.0"))
# Scoring calls in flight at once. Keep 1 for a local Ollama; a cloud provider
# can take more, within its requests-per-minute limit.
SCORING_CONCURRENCY = max(1, int(os.getenv("SCORING_CONCURRENCY", "1")))
# Durable scoring worker controls how many queued articles are claimed per pass.
SCORING_CLAIM_BATCH_SIZE = max(int(os.getenv("SCORING_CLAIM_BATCH_SIZE", "5")), SCORING_CONCURRENCY)
SCORING_WORKER_IDLE_SECONDS = float(os.getenv("SCORING_WORKER_IDLE_SECONDS", "15"))
SCORING_WORKER_ERROR_SECONDS = float(os.getenv("SCORING_WORKER_ERROR_SECONDS", "30"))
# Poll freshly added feeds (onboarding, manual add, OPML import) within seconds
# instead of waiting for the next FETCH_INTERVAL_MINUTES cycle.
NEW_FEEDS_WATCH_SECONDS = float(os.getenv("NEW_FEEDS_WATCH_SECONDS", "10"))
# Upper bound on how long a provider 429 pauses the whole scoring worker before it probes again.
SCORING_RATE_LIMIT_MAX_PAUSE_SECONDS = 900

INTERNAL_HEADERS = {"X-Internal-Secret": API_SECRET, "Content-Type": "application/json"}

# ---------------------------------------------------------------------------
# URL normalisation — canonical form used for deduplication
# ---------------------------------------------------------------------------

_TRACKING_PARAMS = frozenset({
    "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
    "utm_id", "utm_reader", "utm_name", "utm_cid",
    "fbclid", "gclid", "msclkid", "yclid", "twclid", "igshid",
    "_ga", "_gl", "mc_cid", "mc_eid", "ref", "source",
})


def normalize_url(url: str) -> str:
    """Return a canonical URL: lowercase scheme+host, strip www., remove
    tracking query params, sort remaining params, strip trailing slash."""
    try:
        p = urlparse(url.strip())
        scheme = p.scheme.lower()
        netloc = p.netloc.lower()
        if netloc.startswith("www."):
            netloc = netloc[4:]
        path = p.path.rstrip("/") or "/"
        params = parse_qs(p.query, keep_blank_values=False)
        clean = {k: v for k, v in params.items() if k.lower() not in _TRACKING_PARAMS}
        query = urlencode(sorted(clean.items()), doseq=True)
        return urlunparse((scheme, netloc, path, "", query, ""))
    except Exception:
        return url

# Global semaphore: at most SCORING_CONCURRENCY LLM scoring calls in flight.
_score_semaphore = asyncio.Semaphore(SCORING_CONCURRENCY)
# time.monotonic() until which no scoring call is made, after a provider 429.
_scoring_paused_until = 0.0


class ScoringPaused(Exception):
    """The LLM provider is rate limiting us; the article should simply be retried later."""

    def __init__(self, retry_after: int):
        super().__init__(f"LLM provider rate limited; retry after {retry_after}s")
        self.retry_after = retry_after


def scoring_pause_remaining() -> float:
    return max(0.0, _scoring_paused_until - time.monotonic())


def pause_scoring(retry_after: int) -> None:
    global _scoring_paused_until
    pause = min(retry_after, SCORING_RATE_LIMIT_MAX_PAUSE_SECONDS)
    _scoring_paused_until = max(_scoring_paused_until, time.monotonic() + pause)


def retry_after_seconds(resp: httpx.Response) -> int:
    try:
        return max(1, int(float(resp.headers.get("retry-after", "60"))))
    except ValueError:
        return 60


# ---------------------------------------------------------------------------
# HTTP helpers (all retried)
# ---------------------------------------------------------------------------

@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
async def fetch_feeds(client: httpx.AsyncClient) -> list:
    resp = await client.get(
        f"{API_BASE}/api/internal/feeds",
        headers=INTERNAL_HEADERS,
        timeout=30,
    )
    resp.raise_for_status()
    return resp.json()


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
async def check_article_exists(client: httpx.AsyncClient, url: str) -> bool:
    resp = await client.get(
        f"{API_BASE}/api/internal/articles/exists",
        params={"url": url},
        headers=INTERNAL_HEADERS,
        timeout=10,
    )
    resp.raise_for_status()
    return resp.json().get("exists", False)


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
async def extract_article(
    client: httpx.AsyncClient,
    url: str,
    rss_title: str,
    rss_summary: str,
    rss_content: str = "",
    discussion_url: str | None = None,
) -> dict:
    payload = {
        "url": url,
        "rss_title": rss_title,
        "rss_summary": rss_summary,
        "rss_content": rss_content,
    }
    if discussion_url:
        payload["discussion_url"] = discussion_url
    resp = await client.post(
        f"{EXTRACTOR_BASE}/extract",
        json=payload,
        timeout=60,
    )
    resp.raise_for_status()
    return resp.json()


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
async def create_article(client: httpx.AsyncClient, payload: dict) -> dict:
    resp = await client.post(
        f"{API_BASE}/api/internal/articles",
        json=payload,
        headers=INTERNAL_HEADERS,
        timeout=30,
    )
    resp.raise_for_status()
    return resp.json()


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
async def mark_feed_fetched(
    client: httpx.AsyncClient,
    feed_id: int,
    entry_count: int,
    fetched_at: str,
    *,
    status: str = "parsed",
    etag: str | None = None,
    last_modified: str | None = None,
    http_status: int | None = None,
    error: str | None = None,
) -> dict:
    payload: dict = {
        "fetched_at": fetched_at,
        "entry_count": entry_count,
        "status": status,
    }
    if etag is not None:
        payload["etag"] = etag
    if last_modified is not None:
        payload["last_modified"] = last_modified
    if http_status is not None:
        payload["http_status"] = http_status
    if error is not None:
        payload["error"] = error[:500]
    resp = await client.post(
        f"{API_BASE}/api/internal/feeds/{feed_id}/fetched",
        json=payload,
        headers=INTERNAL_HEADERS,
        timeout=30,
    )
    resp.raise_for_status()
    return resp.json()


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
async def claim_scoring_batch(client: httpx.AsyncClient, limit: int) -> dict | list:
    resp = await client.post(
        f"{API_BASE}/api/internal/scoring/claim",
        json={"limit": limit},
        headers=INTERNAL_HEADERS,
        timeout=30,
    )
    resp.raise_for_status()
    return resp.json()


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
async def report_score_failed(
    client: httpx.AsyncClient,
    article_id: int,
    error: str,
    retry_after: int | None = None,
) -> dict:
    payload: dict = {"error": error[:2000]}
    if retry_after is not None:
        payload.update({"rate_limited": True, "retry_after_seconds": retry_after})
    resp = await client.post(
        f"{API_BASE}/api/internal/articles/{article_id}/score-failed",
        json=payload,
        headers=INTERNAL_HEADERS,
        timeout=30,
    )
    resp.raise_for_status()
    return resp.json()


async def score_article_rate_limited(
    client: httpx.AsyncClient,
    article_id: int,
    title: str,
    content_text: str,
    rss_summary: str,
    feed_name: str = "",
    feed_category: str = "",
):
    """Acquire a scoring slot before calling the scorer, then wait SCORE_DELAY_SECONDS."""
    async with _score_semaphore:
        remaining = scoring_pause_remaining()
        if remaining > 0:
            raise ScoringPaused(int(remaining) + 1)
        try:
            resp = await client.post(
                f"{SCORER_BASE}/score",
                json={
                    "article_id": article_id,
                    "title": title,
                    "content_text": content_text or "",
                    "rss_summary": rss_summary or "",
                    "feed_name": feed_name or "",
                    "feed_category": feed_category or "",
                },
                timeout=120,
            )
            if resp.status_code == 429:
                retry_after = retry_after_seconds(resp)
                pause_scoring(retry_after)
                raise ScoringPaused(retry_after)
            resp.raise_for_status()
            return resp.json()
        finally:
            # Always wait, even on error, to avoid hammering the LLM on retries.
            await asyncio.sleep(SCORE_DELAY_SECONDS)


def claim_items_from_response(data: dict | list) -> list[dict]:
    """Accept the planned claim response, plus common aliases during API rollout."""
    if isinstance(data, list):
        items = data
    elif isinstance(data, dict):
        items = (
            data.get("items")
            or data.get("articles")
            or data.get("claimed")
            or data.get("claims")
            or []
        )
    else:
        items = []
    return [item for item in items if isinstance(item, dict)]


def compact_error(exc: Exception) -> str:
    if isinstance(exc, httpx.HTTPStatusError):
        if exc.response is None:
            return str(exc)[:500]
        response_text = exc.response.text[:500]
        return f"HTTP {exc.response.status_code}: {response_text}"
    return str(exc)[:500]


def scoring_item_article_id(item: dict) -> int | None:
    article_id = item.get("article_id", item.get("id"))
    try:
        return int(article_id)
    except (TypeError, ValueError):
        return None


async def process_scoring_item(client: httpx.AsyncClient, item: dict):
    article_id = scoring_item_article_id(item)
    if article_id is None:
        logger.warning("Skipping malformed scoring claim", item=item)
        return

    attempts = item.get("attempts", item.get("scoring_attempts"))
    next_retry_at = item.get("next_retry_at", item.get("next_retry"))
    log = logger.bind(article_id=article_id, attempts=attempts, next_retry_at=next_retry_at)

    log.info("Scoring claimed article", status=item.get("status", "claimed"))
    try:
        result = await score_article_rate_limited(
            client,
            article_id,
            item.get("title") or "",
            item.get("content_text") or "",
            item.get("rss_summary") or item.get("summary") or "",
            item.get("feed_name") or "",
            item.get("feed_category") or "",
        )
        log.info("Scoring completed", status=result.get("status", "ok") if isinstance(result, dict) else "ok")
    except ScoringPaused as paused:
        try:
            await report_score_failed(client, article_id, str(paused), retry_after=paused.retry_after)
        except Exception as report_exc:
            log.error("Failed to reschedule rate-limited article", report_error=compact_error(report_exc))
            return
        log.warning("Scoring deferred: LLM provider rate limit", retry_after=paused.retry_after)
    except Exception as exc:
        error = compact_error(exc)
        try:
            failure = await report_score_failed(client, article_id, error)
        except Exception as report_exc:
            log.error(
                "Scoring failed and failure report failed",
                status="report_failed",
                error=error,
                report_error=compact_error(report_exc),
            )
            return

        if isinstance(failure, dict):
            attempts = failure.get("attempts", attempts)
            next_retry_at = failure.get("next_retry_at", failure.get("next_retry", next_retry_at))
            status = failure.get("status", "failed")
        else:
            status = "failed"

        log.error(
            "Scoring failed",
            status=status,
            error=error,
            attempts=attempts,
            next_retry_at=next_retry_at,
        )


async def scoring_worker_loop():
    logger.info(
        "Scoring worker running",
        claim_batch_size=SCORING_CLAIM_BATCH_SIZE,
        concurrency=SCORING_CONCURRENCY,
        score_delay_s=SCORE_DELAY_SECONDS,
    )
    async with httpx.AsyncClient() as client:
        while True:
            paused_for = scoring_pause_remaining()
            if paused_for > 0:
                logger.info("Scoring worker paused by LLM rate limit", seconds=round(paused_for))
                await asyncio.sleep(paused_for)
            try:
                claimed = await claim_scoring_batch(client, SCORING_CLAIM_BATCH_SIZE)
                items = claim_items_from_response(claimed)
            except asyncio.CancelledError:
                raise
            except Exception as exc:
                logger.error("Failed to claim scoring batch", error=compact_error(exc))
                await asyncio.sleep(SCORING_WORKER_ERROR_SECONDS)
                continue

            if not items:
                await asyncio.sleep(SCORING_WORKER_IDLE_SECONDS)
                continue

            logger.info("Claimed scoring batch", count=len(items))
            results = await asyncio.gather(
                *(process_scoring_item(client, item) for item in items),
                return_exceptions=True,
            )
            for result in results:
                if isinstance(result, Exception):
                    logger.error("Scoring task crashed", error=compact_error(result))


# ---------------------------------------------------------------------------
# Entry helpers
# ---------------------------------------------------------------------------

_EPOCH = datetime.min.replace(tzinfo=timezone.utc)


def parse_published_dt(entry) -> datetime | None:
    """Return a timezone-aware datetime or None."""
    # Primary: standard published_parsed field
    if hasattr(entry, "published_parsed") and entry.published_parsed:
        try:
            return datetime(*entry.published_parsed[:6], tzinfo=timezone.utc)
        except Exception:
            pass
    # Fallback: updated_parsed (used by some Atom feeds instead of published)
    if hasattr(entry, "updated_parsed") and entry.updated_parsed:
        try:
            return datetime(*entry.updated_parsed[:6], tzinfo=timezone.utc)
        except Exception:
            pass
    return None


def entry_recency_key(entry) -> datetime:
    """Sort key: dated entries by their date, undated entries last."""
    dt = parse_published_dt(entry)
    return dt if dt is not None else _EPOCH


def is_too_old(entry) -> bool:
    """Return True if the article is older than MAX_ARTICLE_AGE_DAYS.

    Undated entries are kept only if the feed itself is mostly undated
    (some aggregators never set dates). In practice, they are processed
    last thanks to the sort, so the MAX_NEW_PER_FEED cap naturally
    prioritises dated recent entries over undated ones.
    """
    dt = parse_published_dt(entry)
    if dt is None:
        return False  # Can't determine age — let sort order handle priority
    cutoff = datetime.now(tz=timezone.utc) - timedelta(days=MAX_ARTICLE_AGE_DAYS)
    return dt < cutoff


# ---------------------------------------------------------------------------
# Core polling logic
# ---------------------------------------------------------------------------

FEED_FETCH_HEADERS = {
    "User-Agent": "MakhalReader/2.0 (+https://github.com/Tutanka01/makhalReader)",
    "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, */*;q=0.8",
}


_HN_DISCUSSION_RE = re.compile(r"https?://news\.ycombinator\.com/item\?id=\d+", re.I)


def extract_entry_discussion_url(entry, article_url: str) -> str | None:
    """Capture HN / Lobsters / community comment thread URL from RSS entry."""
    comments = getattr(entry, "comments", None)
    if isinstance(comments, str):
        comments = comments.strip()
        if comments.startswith(("http://", "https://")) and normalize_url(comments) != article_url:
            return comments
    summary = getattr(entry, "summary", None)
    if isinstance(summary, str) and "news.ycombinator.com/item?id=" in summary:
        match = _HN_DISCUSSION_RE.search(summary)
        if match:
            candidate = match.group(0)
            if normalize_url(candidate) != article_url:
                return candidate
    return None


async def process_feed(client: httpx.AsyncClient, feed: dict):
    feed_id = feed["id"]
    feed_url = feed["url"]
    feed_name = feed["name"]
    log = logger.bind(feed=feed_name)

    log.info("Polling feed")
    req_headers = dict(FEED_FETCH_HEADERS)
    if feed.get("etag"):
        req_headers["If-None-Match"] = feed["etag"]
    if feed.get("last_modified"):
        req_headers["If-Modified-Since"] = feed["last_modified"]

    now_iso = datetime.now(tz=timezone.utc).isoformat()
    try:
        resp = await client.get(feed_url, headers=req_headers, follow_redirects=True, timeout=25)
    except Exception as e:
        log.error("Failed to fetch feed", error=str(e))
        with suppress(Exception):
            await mark_feed_fetched(client, feed_id, 0, now_iso, status="error", error=str(e))
        return

    if resp.status_code == 304:
        log.info("Feed not modified (304)")
        with suppress(Exception):
            await mark_feed_fetched(
                client,
                feed_id,
                0,
                now_iso,
                status="not_modified",
                etag=resp.headers.get("etag") or feed.get("etag"),
                last_modified=resp.headers.get("last-modified") or feed.get("last_modified"),
                http_status=304,
            )
        return

    if not resp.is_success:
        err = f"HTTP {resp.status_code}"
        log.error("Feed returned HTTP error", status_code=resp.status_code)
        with suppress(Exception):
            await mark_feed_fetched(
                client,
                feed_id,
                0,
                now_iso,
                status="error",
                http_status=resp.status_code,
                error=err,
            )
        return

    try:
        parsed = await asyncio.to_thread(feedparser.parse, resp.content)
    except Exception as e:
        log.error("Failed to parse feed", error=str(e))
        with suppress(Exception):
            await mark_feed_fetched(client, feed_id, 0, now_iso, status="error", http_status=resp.status_code, error=str(e))
        return

    all_entries = parsed.entries
    log.info(f"Feed has {len(all_entries)} entries in RSS")
    try:
        await mark_feed_fetched(
            client,
            feed_id,
            len(all_entries),
            now_iso,
            status="parsed",
            etag=resp.headers.get("etag"),
            last_modified=resp.headers.get("last-modified"),
            http_status=resp.status_code,
        )
    except Exception as e:
        log.warning("Failed to mark feed fetched", feed_id=feed_id, error=str(e))

    # 1. Sort entries newest-first BEFORE any filtering.
    #    This is critical: it ensures MAX_NEW_PER_FEED always captures the
    #    most recent articles regardless of how the feed orders its entries.
    #    Undated entries sort to the end and are processed last.
    all_entries = sorted(all_entries, key=entry_recency_key, reverse=True)

    # 2. Drop entries that are too old.
    fresh_entries = [e for e in all_entries if not is_too_old(e)]
    skipped_old = len(all_entries) - len(fresh_entries)
    if skipped_old:
        log.info(f"Skipped {skipped_old} entries older than {MAX_ARTICLE_AGE_DAYS} days")

    new_count = 0

    for entry in fresh_entries:
        if new_count >= MAX_NEW_PER_FEED:
            log.info(f"Reached MAX_NEW_ARTICLES_PER_FEED={MAX_NEW_PER_FEED}, stopping feed")
            break

        raw_url = getattr(entry, "link", None)
        if not raw_url:
            continue
        article_url = normalize_url(raw_url)

        try:
            # Check both the canonical (normalized) URL and the original URL so that
            # articles ingested before URL normalization was introduced are not
            # re-extracted and re-scored on every poll cycle.
            exists = await check_article_exists(client, article_url)
            if not exists and raw_url != article_url:
                exists = await check_article_exists(client, raw_url)
            if exists:
                continue
        except Exception as e:
            log.warning("Failed to check article existence", url=article_url, error=str(e))
            continue

        rss_title = getattr(entry, "title", "") or ""
        rss_summary = getattr(entry, "summary", "") or ""
        # content:encoded — full article HTML, present in many newsletter/Ghost feeds
        rss_content = ""
        if hasattr(entry, "content") and entry.content:
            rss_content = entry.content[0].get("value", "") or ""
        rss_author = getattr(entry, "author", "") or None
        published_dt = parse_published_dt(entry)
        published_at = published_dt.isoformat() if published_dt else None

        entry_discussion_url = extract_entry_discussion_url(entry, article_url)

        log.info("Extracting article", url=article_url)
        try:
            extracted = await extract_article(
                client,
                article_url,
                rss_title,
                rss_summary,
                rss_content,
                discussion_url=entry_discussion_url,
            )
        except Exception as e:
            log.error("Extraction failed", url=article_url, error=str(e))
            extracted = {
                "title": rss_title,
                "content_html": None,
                "content_text": rss_summary,
                "images": [],
                "author": rss_author,
                "extraction_failed": True,
                "canonical_url": None,
            }

        # Use the site's canonical URL if the extractor found one — it is the
        # most reliable dedup key.  Normalize it the same way as other URLs.
        canonical_from_html = extracted.get("canonical_url")
        if canonical_from_html:
            storage_url = normalize_url(canonical_from_html)
            if storage_url != article_url:
                # Guard: the canonical might already be in the DB
                try:
                    if await check_article_exists(client, storage_url):
                        log.info("Skipped (canonical already exists)", canonical=storage_url)
                        continue
                except Exception:
                    pass
                log.info("Using canonical URL", original=article_url, canonical=storage_url)
                article_url = storage_url

        discussion_url = extracted.get("discussion_url") or entry_discussion_url

        payload = {
            "feed_id": feed_id,
            "title": extracted.get("title") or rss_title,
            "url": article_url,
            "discussion_url": discussion_url,
            "published_at": published_at,
            "author": extracted.get("author") or rss_author,
            "content_html": extracted.get("content_html"),
            "content_text": extracted.get("content_text"),
            "images": extracted.get("images", []),
            "extraction_failed": extracted.get("extraction_failed", False),
            "reading_time": extracted.get("read_time_minutes"),
        }

        try:
            result = await create_article(client, payload)
        except Exception as e:
            log.error("Failed to create article", url=article_url, error=str(e))
            continue

        if not result.get("created", False):
            continue

        article_id = result["id"]
        new_count += 1
        log.info(
            "Article stored for durable scoring",
            article_id=article_id,
            new_count=new_count,
            status=result.get("scoring_status", "queued"),
            attempts=result.get("scoring_attempts"),
            next_retry_at=result.get("scoring_next_retry_at"),
        )

    log.info(f"Feed done: {new_count} new articles ingested")


# Serializes full poll cycles and new-feed catch-up polls so a feed is never polled twice concurrently.
_poll_lock = asyncio.Lock()


async def poll_all_feeds():
    if _poll_lock.locked():
        logger.info("Poll cycle skipped (another poll is already running)")
        return
    async with _poll_lock:
        logger.info(
            "Starting poll cycle",
            max_new_per_feed=MAX_NEW_PER_FEED,
            max_age_days=MAX_ARTICLE_AGE_DAYS,
            score_delay_s=SCORE_DELAY_SECONDS,
        )
        async with httpx.AsyncClient() as client:
            try:
                feeds = await fetch_feeds(client)
            except Exception as e:
                logger.error("Failed to fetch feeds", error=str(e))
                return

            # Process feeds concurrently; durable scoring runs in its own worker loop.
            results = await asyncio.gather(
                *[process_feed(client, feed) for feed in feeds],
                return_exceptions=True,
            )
            for result in results:
                if isinstance(result, Exception):
                    logger.error("Feed processing task failed", error=compact_error(result))

        logger.info("Poll cycle complete")


async def poll_unfetched_feeds():
    """Immediately poll any active feed that has never been fetched yet
    (e.g. added via first-run onboarding, FeedManager, or OPML import)."""
    if _poll_lock.locked():
        return
    async with _poll_lock:
        async with httpx.AsyncClient() as client:
            try:
                feeds = await fetch_feeds(client)
            except Exception as e:
                logger.warning("New-feeds watcher failed to list feeds", error=compact_error(e))
                return

            unfetched = [f for f in feeds if not f.get("last_fetched")]
            if not unfetched:
                return

            logger.info("Polling newly added feeds immediately", count=len(unfetched))
            results = await asyncio.gather(
                *[process_feed(client, feed) for feed in unfetched],
                return_exceptions=True,
            )
            for result in results:
                if isinstance(result, Exception):
                    logger.error("New-feed processing task failed", error=compact_error(result))
            logger.info("Newly added feeds poll complete", count=len(unfetched))


async def new_feeds_watcher_loop():
    logger.info("New-feeds watcher running", interval_s=NEW_FEEDS_WATCH_SECONDS)
    while True:
        await asyncio.sleep(NEW_FEEDS_WATCH_SECONDS)
        try:
            await poll_unfetched_feeds()
        except asyncio.CancelledError:
            raise
        except Exception as e:
            logger.error("New-feeds watcher iteration failed", error=compact_error(e))


# ---------------------------------------------------------------------------
# Startup + scheduler
# ---------------------------------------------------------------------------

async def wait_for_api():
    logger.info("Waiting for API to be ready...")
    await asyncio.sleep(10)
    for attempt in range(30):
        try:
            async with httpx.AsyncClient() as client:
                resp = await client.get(f"{API_BASE}/api/health", timeout=5)
                if resp.status_code == 200:
                    logger.info("API is ready")
                    return
        except Exception:
            pass
        logger.info(f"API not ready, retry {attempt + 1}/30...")
        await asyncio.sleep(5)
    logger.error("API never became ready, starting scheduler anyway")


async def main():
    await wait_for_api()

    scheduler = AsyncIOScheduler()
    scheduler.add_job(
        poll_all_feeds,
        "interval",
        minutes=FETCH_INTERVAL_MINUTES,
        id="poll_feeds",
        next_run_time=datetime.now(),
    )
    scheduler.start()
    logger.info(f"Scheduler running, interval={FETCH_INTERVAL_MINUTES}min")
    scoring_task = asyncio.create_task(scoring_worker_loop(), name="scoring_worker")
    watcher_task = asyncio.create_task(new_feeds_watcher_loop(), name="new_feeds_watcher")

    try:
        while True:
            await asyncio.sleep(3600)
    except (KeyboardInterrupt, SystemExit):
        pass
    finally:
        scheduler.shutdown()
        scoring_task.cancel()
        watcher_task.cancel()
        with suppress(asyncio.CancelledError):
            await scoring_task
        with suppress(asyncio.CancelledError):
            await watcher_task


if __name__ == "__main__":
    asyncio.run(main())
