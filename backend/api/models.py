import json
from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field, field_validator, model_validator

_HIGHLIGHT_COLORS = {"yellow", "green", "blue", "purple"}


class FeedCreate(BaseModel):
    url: str
    name: str = ""
    category: str = "General"


class FeedUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    active: Optional[bool] = None


class FeedOut(BaseModel):
    id: int
    url: str
    name: str
    category: str
    active: bool
    last_fetched: Optional[datetime] = None
    last_error: Optional[str] = None
    consecutive_failures: int = 0
    http_status: Optional[int] = None

    model_config = {"from_attributes": True}


class RelatedArticleOut(BaseModel):
    id: int
    title: str
    url: str
    feed_name: str = ""
    score: Optional[float] = None
    published_at: Optional[datetime] = None
    created_at: datetime


class ArticleOut(BaseModel):
    id: int
    feed_id: int
    title: str
    url: str
    discussion_url: Optional[str] = None
    published_at: Optional[datetime] = None
    author: Optional[str] = None
    content_html: Optional[str] = None
    content_text: Optional[str] = None
    images_json: str = "[]"
    score: Optional[float] = None
    score_details_json: str = "{}"
    tags_json: str = "[]"
    summary_bullets_json: str = "[]"
    reason: Optional[str] = None
    read_at: Optional[datetime] = None
    bookmarked: bool = False
    extraction_failed: bool = False
    created_at: datetime
    user_feedback: Optional[int] = None
    reading_time: Optional[int] = None
    scoring_status: str = "queued"
    score_attempts: int = 0
    next_score_attempt_at: Optional[datetime] = None
    score_last_error: Optional[str] = None
    score_locked_at: Optional[datetime] = None
    scored_at: Optional[datetime] = None

    # Computed fields
    tags: List[str] = []
    summary_bullets: List[str] = []
    images: List[str] = []
    score_details: Dict[str, Any] = {}
    related_articles: List[RelatedArticleOut] = []

    model_config = {"from_attributes": True}

    @model_validator(mode="after")
    def parse_json_fields(self) -> "ArticleOut":
        try:
            self.tags = json.loads(self.tags_json or "[]")
        except Exception:
            self.tags = []
        try:
            self.summary_bullets = json.loads(self.summary_bullets_json or "[]")
        except Exception:
            self.summary_bullets = []
        try:
            self.images = json.loads(self.images_json or "[]")
        except Exception:
            self.images = []
        try:
            self.score_details = json.loads(self.score_details_json or "{}")
        except Exception:
            self.score_details = {}
        return self


class ArticleListItem(BaseModel):
    id: int
    feed_id: int
    title: str
    url: str
    discussion_url: Optional[str] = None
    published_at: Optional[datetime] = None
    score: Optional[float] = None
    score_details_json: str = "{}"
    tags_json: str = "[]"
    summary_bullets_json: str = "[]"
    reason: Optional[str] = None
    read_at: Optional[datetime] = None
    bookmarked: bool = False
    extraction_failed: bool = False
    created_at: datetime
    feed_name: str = ""
    feed_category: str = ""
    user_feedback: Optional[int] = None
    reading_time: Optional[int] = None
    scoring_status: str = "queued"
    score_attempts: int = 0
    next_score_attempt_at: Optional[datetime] = None
    scored_at: Optional[datetime] = None
    search_snippet: Optional[str] = None

    # Computed fields
    tags: List[str] = []
    summary_bullets: List[str] = []
    score_details: Dict[str, Any] = {}

    model_config = {"from_attributes": True}

    @model_validator(mode="after")
    def parse_json_fields(self) -> "ArticleListItem":
        try:
            self.tags = json.loads(self.tags_json or "[]")
        except Exception:
            self.tags = []
        try:
            self.summary_bullets = json.loads(self.summary_bullets_json or "[]")
        except Exception:
            self.summary_bullets = []
        try:
            self.score_details = json.loads(self.score_details_json or "{}")
        except Exception:
            self.score_details = {}
        return self


class FeedWithCount(FeedOut):
    article_count: int = 0
    unread_count: int = 0
    read_count: int = 0
    avg_score: Optional[float] = None
    high_signal_count: int = 0


class BriefingOut(BaseModel):
    id: int
    generated_at: datetime
    window_start: datetime
    window_end: datetime
    model_used: Optional[str] = None
    article_count: int = 0
    content_json: str = "{}"

    content: Dict[str, Any] = {}

    model_config = {"from_attributes": True}

    @model_validator(mode="after")
    def parse_content(self) -> "BriefingOut":
        try:
            self.content = json.loads(self.content_json or "{}")
        except Exception:
            self.content = {}
        return self


class BriefingSummaryOut(BaseModel):
    """Lightweight list-row shape for browsing briefing history — omits the
    per-article content snapshot that makes a full BriefingOut expensive."""

    id: int
    generated_at: datetime
    window_start: datetime
    window_end: datetime
    model_used: Optional[str] = None
    article_count: int = 0
    intro: str = ""
    sections_count: int = 0
    top_picks_count: int = 0
    top_tags: List[str] = []

    model_config = {"from_attributes": True}


class InternalArticleCreate(BaseModel):
    feed_id: int
    title: str
    url: str
    discussion_url: Optional[str] = None
    published_at: Optional[datetime] = None
    author: Optional[str] = None
    content_html: Optional[str] = None
    content_text: Optional[str] = None
    images: List[str] = []
    extraction_failed: bool = False
    reading_time: Optional[int] = None


class InternalScoreUpdate(BaseModel):
    score: float
    tags: List[str] = []
    summary_bullets: List[str] = []
    reason: Optional[str] = None
    score_details: Dict[str, Any] = {}


class InternalScoringClaimRequest(BaseModel):
    limit: int = 5

    @field_validator("limit")
    @classmethod
    def validate_limit(cls, v: int) -> int:
        return max(1, min(int(v), 50))


class InternalScoreFailure(BaseModel):
    error: str = ""
    # Provider quota/rate limit: reschedule without consuming a scoring attempt.
    rate_limited: bool = False
    retry_after_seconds: Optional[int] = None

    @field_validator("error")
    @classmethod
    def validate_error(cls, v: str) -> str:
        return str(v or "").strip()[:2000]

    @field_validator("retry_after_seconds")
    @classmethod
    def validate_retry_after(cls, v: Optional[int]) -> Optional[int]:
        if v is None:
            return None
        return max(1, min(int(v), 86400))


class InternalFeedFetched(BaseModel):
    fetched_at: Optional[datetime] = None
    entry_count: int = 0
    status: str = "parsed"
    etag: Optional[str] = None
    last_modified: Optional[str] = None
    http_status: Optional[int] = None
    error: Optional[str] = None


class SaveUrlRequest(BaseModel):
    url: str
    bookmark: bool = True

    @field_validator("url")
    @classmethod
    def validate_url(cls, v: str) -> str:
        cleaned = (v or "").strip()
        if not cleaned.startswith(("http://", "https://")):
            raise ValueError("url must start with http:// or https://")
        if len(cleaned) > 2048:
            raise ValueError("url is too long")
        return cleaned


class BatchReadRequest(BaseModel):
    article_ids: List[int]

    @field_validator("article_ids")
    @classmethod
    def validate_ids(cls, v: List[int]) -> List[int]:
        return [int(i) for i in v[:200] if int(i) > 0]


_READING_DEPTHS = {"balanced", "deep-technical", "executive", "curious"}


class ScoringProfile(BaseModel):
    configured: bool = False
    reader_name: str = ""
    reader_role: str = ""
    selected_domains: List[str] = []
    reading_depth: Literal["balanced", "deep-technical", "executive", "curious"] = "balanced"
    preferred_language: str = "français"
    high_value_topics: List[str] = []
    low_value_topics: List[str] = []
    boost_keywords: List[str] = []
    mute_keywords: List[str] = []
    custom_instructions: str = ""
    updated_at: Optional[datetime] = None

    @field_validator("reader_name", mode="before")
    @classmethod
    def clean_reader_name(cls, v: Any) -> str:
        return str(v or "").strip()[:80]

    @field_validator("reader_role", mode="before")
    @classmethod
    def clean_reader_role(cls, v: Any) -> str:
        return str(v or "").strip()[:140]

    @field_validator("selected_domains", mode="before")
    @classmethod
    def clean_domains(cls, v: Any) -> List[str]:
        if not isinstance(v, list):
            return []
        out: List[str] = []
        for x in v[:16]:
            d = str(x).strip().lower()[:60]
            if d and d not in out:
                out.append(d)
        return out

    @field_validator("reading_depth", mode="before")
    @classmethod
    def clean_reading_depth(cls, v: Any) -> str:
        val = str(v or "").strip().lower()
        return val if val in _READING_DEPTHS else "balanced"

    @field_validator("preferred_language", mode="before")
    @classmethod
    def clean_language(cls, v: Any) -> str:
        val = str(v or "").strip()[:40]
        return val or "français"

    @field_validator("high_value_topics", "low_value_topics", mode="before")
    @classmethod
    def clean_topics(cls, v: Any) -> List[str]:
        if not isinstance(v, list):
            return []
        return [str(x).strip()[:220] for x in v[:24] if str(x).strip()]

    @field_validator("boost_keywords", "mute_keywords", mode="before")
    @classmethod
    def clean_keywords(cls, v: Any) -> List[str]:
        if not isinstance(v, list):
            return []
        out: List[str] = []
        for x in v[:40]:
            kw = str(x).strip().lower()[:60]
            if kw and kw not in out:
                out.append(kw)
        return out

    @field_validator("custom_instructions", mode="before")
    @classmethod
    def clean_instructions(cls, v: Any) -> str:
        return str(v or "").strip()[:1200]


class OnboardingCompleteRequest(ScoringProfile):
    starter_feed_domains: List[str] = []
    replace_existing_feeds: bool = False
    rescore_recent: bool = False

    @field_validator("starter_feed_domains", mode="before")
    @classmethod
    def clean_starter_domains(cls, v: Any) -> List[str]:
        if not isinstance(v, list):
            return []
        out: List[str] = []
        for x in v[:16]:
            d = str(x).strip().lower()[:60]
            if d and d not in out:
                out.append(d)
        return out


class StarterFeedItem(BaseModel):
    url: str
    name: str
    category: str
    note: Optional[str] = None


class StarterFeedPackOut(BaseModel):
    domain: str
    label: str
    description: str
    feeds: List[StarterFeedItem]


class ApplyStarterPacksRequest(BaseModel):
    domains: List[str] = Field(default_factory=list)
    feed_urls: List[str] = Field(default_factory=list)

    @field_validator("domains")
    @classmethod
    def clean_domains(cls, v: Any) -> List[str]:
        if not isinstance(v, list):
            return []
        out: List[str] = []
        for x in v[:16]:
            d = str(x).strip().lower()[:60]
            if d and d not in out:
                out.append(d)
        return out

    @field_validator("feed_urls")
    @classmethod
    def clean_feed_urls(cls, v: Any) -> List[str]:
        if not isinstance(v, list):
            return []
        out: List[str] = []
        for x in v[:100]:
            u = str(x).strip()
            if u and u not in out:
                out.append(u)
        return out


class ApplyStarterPacksOut(BaseModel):
    added: int = 0
    reactivated: int = 0
    skipped: int = 0


class OnboardingCompleteOut(BaseModel):
    profile: ScoringProfile
    feeds_added: int = 0
    feeds_reactivated: int = 0
    feeds_deactivated: int = 0
    articles_requeued: int = 0


# ---------------------------------------------------------------------------
# Highlights
# ---------------------------------------------------------------------------

class HighlightCreate(BaseModel):
    selected_text: str
    prefix_context: str = ""
    suffix_context: str = ""
    color: str = "yellow"
    note: Optional[str] = None

    @field_validator("selected_text")
    @classmethod
    def validate_text(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("selected_text cannot be empty")
        if len(v) > 2000:
            raise ValueError("selected_text must be ≤ 2000 characters")
        return v

    @field_validator("color")
    @classmethod
    def validate_color(cls, v: str) -> str:
        if v not in _HIGHLIGHT_COLORS:
            raise ValueError(f"color must be one of {sorted(_HIGHLIGHT_COLORS)}")
        return v


class HighlightUpdate(BaseModel):
    color: Optional[str] = None
    note: Optional[str] = None

    @field_validator("color")
    @classmethod
    def validate_color(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v not in _HIGHLIGHT_COLORS:
            raise ValueError(f"color must be one of {sorted(_HIGHLIGHT_COLORS)}")
        return v


class HighlightOut(BaseModel):
    id: int
    article_id: int
    selected_text: str
    prefix_context: str
    suffix_context: str
    color: str
    note: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class HighlightWithArticleOut(HighlightOut):
    article_title: str = ""
    article_url: str = ""
    feed_name: str = ""
    article_score: Optional[float] = None


# ---------------------------------------------------------------------------
# Ask AI
# ---------------------------------------------------------------------------

class AskTurn(BaseModel):
    role: str
    content: str

    @field_validator("role")
    @classmethod
    def validate_role(cls, v: str) -> str:
        if v not in ("user", "assistant"):
            raise ValueError("role must be user or assistant")
        return v

    @field_validator("content")
    @classmethod
    def validate_content(cls, v: str) -> str:
        return str(v or "").strip()[:3000]


class AskRequest(BaseModel):
    question: str
    history: List[AskTurn] = []
    selected_text: Optional[str] = None

    @field_validator("question")
    @classmethod
    def validate_question(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("question cannot be empty")
        if len(v) > 800:
            raise ValueError("question must be ≤ 800 characters")
        return v

    @field_validator("history")
    @classmethod
    def limit_history(cls, v: List[AskTurn]) -> List[AskTurn]:
        return [t for t in v[-10:] if t.content]

    @field_validator("selected_text", mode="before")
    @classmethod
    def clean_selected_text(cls, v: Any) -> Optional[str]:
        if v is None:
            return None
        s = str(v).strip()[:2000]
        return s or None


# ---------------------------------------------------------------------------
# Reading statistics
# ---------------------------------------------------------------------------

class DailyReadCount(BaseModel):
    date: str   # "2026-04-17"
    count: int


class TagFrequency(BaseModel):
    tag: str
    count: int


class StatsOut(BaseModel):
    total_read: int
    total_unread: int
    total_bookmarked: int
    streak_days: int
    daily_counts: List[DailyReadCount]
    avg_score_read: Optional[float]
    top_tags: List[TagFrequency]
    total_highlights: int
    articles_per_category: Dict[str, int]
