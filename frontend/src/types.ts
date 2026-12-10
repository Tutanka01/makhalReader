export interface Feed {
  id: number
  url: string
  name: string
  category: string
  active: boolean
  last_fetched: string | null
  last_error?: string | null
  consecutive_failures?: number
  http_status?: number | null
  article_count?: number
  unread_count?: number
  read_count?: number
  avg_score?: number | null
  high_signal_count?: number
}

export interface RelatedArticle {
  id: number
  title: string
  url: string
  feed_name: string
  score: number | null
  published_at: string | null
  created_at: string
}

/**
 * Where an article stands in the LLM scoring queue (see API `scoring_status`).
 * `queued`/`processing`/`retry` mean a score is still on its way.
 */
export type ScoringStatus = 'queued' | 'processing' | 'retry' | 'failed' | 'done'

export interface Article {
  id: number
  feed_id: number
  title: string
  url: string
  discussion_url?: string | null
  published_at: string | null
  author: string | null
  content_html: string | null
  content_text: string | null
  images_json: string
  score: number | null
  score_details_json: string
  tags_json: string
  summary_bullets_json: string
  reason: string | null
  read_at: string | null
  bookmarked: boolean
  extraction_failed: boolean
  created_at: string
  user_feedback: number | null
  reading_time: number | null
  scoring_status?: ScoringStatus
  score_attempts?: number
  scored_at?: string | null
  tags: string[]
  summary_bullets: string[]
  images: string[]
  score_details?: Record<string, unknown>
  related_articles?: RelatedArticle[]
}

export interface ArticleListItem {
  id: number
  feed_id: number
  title: string
  url: string
  discussion_url?: string | null
  published_at: string | null
  score: number | null
  tags_json: string
  summary_bullets_json: string
  reason: string | null
  read_at: string | null
  bookmarked: boolean
  extraction_failed: boolean
  created_at: string
  feed_name: string
  feed_category: string
  user_feedback: number | null
  reading_time: number | null
  scoring_status?: ScoringStatus
  score_attempts?: number
  scored_at?: string | null
  tags: string[]
  summary_bullets: string[]
  score_details?: Record<string, unknown>
  search_snippet?: string | null
}

export interface Highlight {
  id: number
  article_id: number
  selected_text: string
  prefix_context: string
  suffix_context: string
  color: 'yellow' | 'green' | 'blue' | 'purple'
  note: string | null
  created_at: string
}

export interface HighlightWithArticle extends Highlight {
  article_title: string
  article_url: string
  feed_name: string
  article_score: number | null
}

export type ReadingDepth = 'balanced' | 'deep-technical' | 'executive' | 'curious'

export interface ScoringProfile {
  configured: boolean
  reader_name: string
  reader_role: string
  selected_domains: string[]
  reading_depth: ReadingDepth
  preferred_language: string
  high_value_topics: string[]
  low_value_topics: string[]
  boost_keywords: string[]
  mute_keywords: string[]
  custom_instructions: string
  updated_at?: string | null
}

export interface StarterFeedItem {
  url: string
  name: string
  category: string
  note?: string | null
}

export interface StarterFeedPack {
  domain: string
  label: string
  description: string
  feeds: StarterFeedItem[]
}

export interface OnboardingCompletePayload extends ScoringProfile {
  starter_feed_domains: string[]
  replace_existing_feeds: boolean
  rescore_recent: boolean
}

export interface OnboardingCompleteResult {
  profile: ScoringProfile
  feeds_added: number
  feeds_reactivated: number
  feeds_deactivated: number
  articles_requeued: number
}

export interface AskTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface DailyReadCount {
  date: string
  count: number
}

export interface TagFrequency {
  tag: string
  count: number
}

export interface Stats {
  total_read: number
  total_unread: number
  total_bookmarked: number
  streak_days: number
  daily_counts: DailyReadCount[]
  avg_score_read: number | null
  top_tags: TagFrequency[]
  total_highlights: number
  articles_per_category: Record<string, number>
}

export type SortOption = 'score' | 'date'
export type StatusOption = 'unread' | 'read' | 'all'
export type ReadingLensKey = 'all' | 'latest' | 'opinions' | 'debates' | 'practical' | 'deep'

export interface ArticleFilter {
  category: string | null
  sort: SortOption
  status: StatusOption
  bookmarked: boolean
  minScore: number  // 0 = all, 6 = 6+, 8 = 8+
  lens: ReadingLensKey
  tag?: string | null
  feedId?: number | null
}

export interface BriefingArticle {
  id: number
  title: string
  url: string
  score: number | null
  feed_name: string
  tags: string[]
  summary_bullets: string[]
  reading_time: number | null
  read_at: string | null
}

export interface BriefingSection {
  title: string
  synthesis: string
  why_it_matters: string
  article_ids: number[]
}

export interface BriefingContent {
  intro: string
  sections: BriefingSection[]
  top_picks: number[]
  articles: Record<string, BriefingArticle>
}

export interface Briefing {
  id: number
  generated_at: string
  window_start: string
  window_end: string
  model_used: string | null
  article_count: number
  content_json: string
  content: BriefingContent
}

export interface BriefingSummary {
  id: number
  generated_at: string
  window_start: string
  window_end: string
  model_used: string | null
  article_count: number
  intro: string
  sections_count: number
  top_picks_count: number
  top_tags: string[]
}
