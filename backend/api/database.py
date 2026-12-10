import os
from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    create_engine,
    event,
    text,
)
from sqlalchemy.orm import DeclarativeBase, sessionmaker

DB_PATH = os.getenv("DB_PATH", "/data/makhal.db")
DATABASE_URL = f"sqlite:///{DB_PATH}"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
)


@event.listens_for(engine, "connect")
def set_wal_mode(dbapi_connection, connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.execute("PRAGMA synchronous=NORMAL")
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


class Feed(Base):
    __tablename__ = "feeds"

    id = Column(Integer, primary_key=True, index=True)
    url = Column(String, unique=True, nullable=False)
    name = Column(String, nullable=False)
    category = Column(String, nullable=False, default="General")
    active = Column(Boolean, default=True, nullable=False)
    last_fetched = Column(DateTime, nullable=True)
    etag = Column(String, nullable=True)
    last_modified = Column(String, nullable=True)
    last_error = Column(Text, nullable=True)
    consecutive_failures = Column(Integer, default=0, nullable=False)
    http_status = Column(Integer, nullable=True)


class Article(Base):
    __tablename__ = "articles"

    id = Column(Integer, primary_key=True, index=True)
    feed_id = Column(Integer, ForeignKey("feeds.id"), nullable=False)
    title = Column(String, nullable=False)
    url = Column(String, unique=True, nullable=False)
    discussion_url = Column(String, nullable=True)
    published_at = Column(DateTime, nullable=True)
    author = Column(String, nullable=True)
    content_html = Column(Text, nullable=True)
    content_text = Column(Text, nullable=True)
    images_json = Column(Text, default="[]", nullable=False)
    score = Column(Float, nullable=True)
    score_details_json = Column(Text, default="{}", nullable=False)
    tags_json = Column(Text, default="[]", nullable=False)
    summary_bullets_json = Column(Text, default="[]", nullable=False)
    reason = Column(String, nullable=True)
    read_at = Column(DateTime, nullable=True)
    bookmarked = Column(Boolean, default=False, nullable=False)
    extraction_failed = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    title_fingerprint = Column(String(16), nullable=True, index=True)
    user_feedback = Column(Integer, nullable=True)  # 1=like, -1=dislike, NULL=no feedback
    reading_time = Column(Integer, nullable=True)   # minutes, computed from word count
    scoring_status = Column(String(16), default="queued", nullable=False)
    score_attempts = Column(Integer, default=0, nullable=False)
    next_score_attempt_at = Column(DateTime, nullable=True)
    score_last_error = Column(Text, nullable=True)
    score_locked_at = Column(DateTime, nullable=True)
    scored_at = Column(DateTime, nullable=True)

    __table_args__ = (
        Index("ix_articles_title_fp_created", "title_fingerprint", "created_at"),
        Index("ix_articles_scoring_queue", "scoring_status", "next_score_attempt_at", "created_at"),
        Index("ix_articles_feed_created", "feed_id", "created_at"),
    )


class Highlight(Base):
    __tablename__ = "highlights"

    id = Column(Integer, primary_key=True, index=True)
    article_id = Column(Integer, ForeignKey("articles.id", ondelete="CASCADE"), nullable=False)
    selected_text = Column(Text, nullable=False)
    prefix_context = Column(Text, nullable=False, default="")
    suffix_context = Column(Text, nullable=False, default="")
    color = Column(String(16), nullable=False, default="yellow")
    note = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False)

    __table_args__ = (
        Index("ix_highlights_article_id", "article_id"),
    )


class Briefing(Base):
    __tablename__ = "briefings"

    id = Column(Integer, primary_key=True, index=True)
    generated_at = Column(DateTime, nullable=False, index=True)
    window_start = Column(DateTime, nullable=False)
    window_end = Column(DateTime, nullable=False)
    model_used = Column(String, nullable=True)
    article_count = Column(Integer, nullable=False, default=0)
    content_json = Column(Text, nullable=False, default="{}")


class AuthSession(Base):
    """Persistent login sessions. One row per active login."""
    __tablename__ = "auth_sessions"

    id = Column(String(64), primary_key=True)          # secrets.token_hex(32)
    created_at = Column(DateTime, nullable=False)
    expires_at = Column(DateTime, nullable=False, index=True)
    last_seen = Column(DateTime, nullable=True)
    user_agent = Column(String(500), nullable=True)
    remember_me = Column(Boolean, default=False, nullable=False)


class AppSetting(Base):
    """Key-value JSON settings (e.g. live scoring profile & deterministic rules)."""
    __tablename__ = "app_settings"

    key = Column(String(64), primary_key=True)
    value_json = Column(Text, nullable=False, default="{}")
    updated_at = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _estimate_reading_time(text: str | None) -> int:
    """Estimate reading time in minutes based on word count (200 WPM)."""
    if not text:
        return 1
    return max(1, round(len(text.split()) / 200))


def backfill_reading_time() -> int:
    """Compute reading_time for all existing articles where it is NULL.
    Returns the number of updated rows."""
    from sqlalchemy.orm import Session

    db = SessionLocal()
    try:
        articles = (
            db.query(Article.id, Article.content_text)
            .filter(Article.reading_time.is_(None), Article.content_text.isnot(None))
            .all()
        )
        updated = 0
        for article_id, content_text in articles:
            db.query(Article).filter(Article.id == article_id).update(
                {"reading_time": _estimate_reading_time(content_text)}
            )
            updated += 1
        if updated:
            db.commit()
        return updated
    except Exception as e:
        db.rollback()
        print(f"[backfill] Error: {e}")
        return 0
    finally:
        db.close()


FTS_ENABLED = False


def _init_fts(conn) -> bool:
    """Create and sync the SQLite FTS5 index for articles. Safe to re-run."""
    global FTS_ENABLED
    try:
        fts_existed = conn.execute(
            text("SELECT 1 FROM sqlite_master WHERE type='table' AND name='articles_fts'")
        ).first() is not None

        conn.execute(text("""
            CREATE VIRTUAL TABLE IF NOT EXISTS articles_fts USING fts5(
                title,
                content_text,
                tags_json,
                reason,
                content='articles',
                content_rowid='id',
                tokenize='unicode61 remove_diacritics 2'
            )
        """))
        conn.execute(text("""
            CREATE TRIGGER IF NOT EXISTS articles_fts_ai AFTER INSERT ON articles BEGIN
                INSERT INTO articles_fts(rowid, title, content_text, tags_json, reason)
                VALUES (new.id, COALESCE(new.title, ''), COALESCE(new.content_text, ''), COALESCE(new.tags_json, ''), COALESCE(new.reason, ''));
            END
        """))
        conn.execute(text("""
            CREATE TRIGGER IF NOT EXISTS articles_fts_ad AFTER DELETE ON articles BEGIN
                INSERT INTO articles_fts(articles_fts, rowid, title, content_text, tags_json, reason)
                VALUES ('delete', old.id, COALESCE(old.title, ''), COALESCE(old.content_text, ''), COALESCE(old.tags_json, ''), COALESCE(old.reason, ''));
            END
        """))
        conn.execute(text("""
            CREATE TRIGGER IF NOT EXISTS articles_fts_au AFTER UPDATE OF title, content_text, tags_json, reason ON articles BEGIN
                INSERT INTO articles_fts(articles_fts, rowid, title, content_text, tags_json, reason)
                VALUES ('delete', old.id, COALESCE(old.title, ''), COALESCE(old.content_text, ''), COALESCE(old.tags_json, ''), COALESCE(old.reason, ''));
                INSERT INTO articles_fts(rowid, title, content_text, tags_json, reason)
                VALUES (new.id, COALESCE(new.title, ''), COALESCE(new.content_text, ''), COALESCE(new.tags_json, ''), COALESCE(new.reason, ''));
            END
        """))
        if not fts_existed:
            conn.execute(text("INSERT INTO articles_fts(articles_fts) VALUES('rebuild')"))
        conn.commit()
        FTS_ENABLED = True
        return True
    except Exception as e:
        print(f"[db] FTS5 unavailable, falling back to LIKE search: {e}")
        FTS_ENABLED = False
        return False


def init_db():
    Base.metadata.create_all(bind=engine)
    # Additive migrations — safe to run multiple times.
    _migrations = [
        "ALTER TABLE feeds ADD COLUMN etag VARCHAR",
        "ALTER TABLE feeds ADD COLUMN last_modified VARCHAR",
        "ALTER TABLE feeds ADD COLUMN last_error TEXT",
        "ALTER TABLE feeds ADD COLUMN consecutive_failures INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE feeds ADD COLUMN http_status INTEGER",
        "ALTER TABLE articles ADD COLUMN discussion_url VARCHAR",
        "ALTER TABLE articles ADD COLUMN title_fingerprint VARCHAR(16)",
        "ALTER TABLE articles ADD COLUMN user_feedback INTEGER",
        "ALTER TABLE articles ADD COLUMN reading_time INTEGER",
        "ALTER TABLE articles ADD COLUMN score_details_json TEXT NOT NULL DEFAULT '{}'",
        "ALTER TABLE articles ADD COLUMN scoring_status VARCHAR(16) NOT NULL DEFAULT 'queued'",
        "ALTER TABLE articles ADD COLUMN score_attempts INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE articles ADD COLUMN next_score_attempt_at DATETIME",
        "ALTER TABLE articles ADD COLUMN score_last_error TEXT",
        "ALTER TABLE articles ADD COLUMN score_locked_at DATETIME",
        "ALTER TABLE articles ADD COLUMN scored_at DATETIME",
        "UPDATE feeds SET consecutive_failures = 0 WHERE consecutive_failures IS NULL",
        "UPDATE articles SET scoring_status = 'queued' WHERE scoring_status IS NULL",
        "UPDATE articles SET scoring_status = 'queued' WHERE score IS NULL AND scoring_status = 'done'",
        "UPDATE articles SET scoring_status = 'done' WHERE score IS NOT NULL AND scoring_status IN ('queued', 'processing', 'retry')",
        "UPDATE articles SET score_attempts = 0 WHERE score_attempts IS NULL",
        "CREATE TABLE IF NOT EXISTS highlights (id INTEGER PRIMARY KEY AUTOINCREMENT, article_id INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE, selected_text TEXT NOT NULL, prefix_context TEXT NOT NULL DEFAULT '', suffix_context TEXT NOT NULL DEFAULT '', color VARCHAR(16) NOT NULL DEFAULT 'yellow', note TEXT, created_at DATETIME NOT NULL)",
        "CREATE INDEX IF NOT EXISTS ix_highlights_article_id ON highlights(article_id)",
        "CREATE TABLE IF NOT EXISTS briefings (id INTEGER PRIMARY KEY AUTOINCREMENT, generated_at DATETIME NOT NULL, window_start DATETIME NOT NULL, window_end DATETIME NOT NULL, model_used VARCHAR, article_count INTEGER NOT NULL DEFAULT 0, content_json TEXT NOT NULL DEFAULT '{}')",
        "CREATE INDEX IF NOT EXISTS ix_briefings_generated_at ON briefings(generated_at)",
        "CREATE TABLE IF NOT EXISTS app_settings (key VARCHAR(64) PRIMARY KEY, value_json TEXT NOT NULL DEFAULT '{}', updated_at DATETIME NOT NULL)",
        "CREATE INDEX IF NOT EXISTS ix_articles_scoring_queue ON articles(scoring_status, next_score_attempt_at, created_at)",
        "CREATE INDEX IF NOT EXISTS ix_articles_feed_created ON articles(feed_id, created_at)",
    ]
    with engine.connect() as conn:
        for stmt in _migrations:
            try:
                conn.execute(text(stmt))
                conn.commit()
            except Exception:
                pass  # column already exists
        _init_fts(conn)
