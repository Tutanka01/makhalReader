import { create } from 'zustand'
import type { Article, ArticleFilter, ArticleListItem } from '../types'

interface ArticlesState {
  articles: ArticleListItem[]
  selectedId: number | null
  selectedArticle: Article | null
  filter: ArticleFilter
  loading: boolean
  hasMore: boolean
  offset: number
  searchResults: ArticleListItem[]
  isSearching: boolean

  fetchArticles: (reset?: boolean) => Promise<void>
  fetchArticle: (id: number) => Promise<void>
  markRead: (id: number) => Promise<void>
  markUnread: (id: number) => Promise<void>
  markAllRead: () => Promise<void>
  batchMarkRead: (ids: number[]) => Promise<void>
  toggleBookmark: (id: number) => Promise<void>
  submitFeedback: (id: number, value: 1 | -1 | 0) => Promise<void>
  saveUrl: (url: string, bookmark?: boolean) => Promise<Article | null>
  reextractArticle: (id: number) => Promise<Article | null>
  rescoreArticle: (id: number) => Promise<boolean>
  searchArticles: (query: string) => Promise<void>
  clearSearch: () => void
  setFilter: (partial: Partial<ArticleFilter>) => void
  /** Insert a freshly scored article, or refresh it in place if already loaded. */
  upsertArticle: (article: ArticleListItem) => void
  setSelectedId: (id: number | null) => void
}

const PAGE_SIZE = 50
const PAPER_CATEGORY = 'Papers'

// Track the latest list fetch so filter changes always supersede in-flight
// requests and stale responses can never overwrite a newer filter.
let activeFetchController: AbortController | null = null
let fetchRequestSeq = 0

function insertArticleOrdered(
  articles: ArticleListItem[],
  incoming: ArticleListItem,
  sort: ArticleFilter['sort'],
): ArticleListItem[] {
  if (sort !== 'score') {
    return [incoming, ...articles]
  }
  const incomingRead = Boolean(incoming.read_at)
  const incomingScore = incoming.score ?? -1
  const idx = articles.findIndex(existing => {
    const existingRead = Boolean(existing.read_at)
    if (incomingRead !== existingRead) return !incomingRead && existingRead
    return incomingScore >= (existing.score ?? -1)
  })
  if (idx === -1) return [...articles, incoming]
  return [...articles.slice(0, idx), incoming, ...articles.slice(idx)]
}

/**
 * Fields owned by the scorer. Read state, bookmark and feedback are left out on
 * purpose: the local copy may carry an optimistic mutation newer than the
 * server snapshot that came with the event.
 */
export function scoringPatch(article: Partial<ArticleListItem>): Partial<ArticleListItem> {
  const patch: Partial<ArticleListItem> = {}
  const keys = [
    'score',
    'score_details',
    'tags',
    'summary_bullets',
    'reason',
    'scoring_status',
    'score_attempts',
    'scored_at',
    'reading_time',
    'extraction_failed',
  ] as const
  for (const key of keys) {
    if (article[key] !== undefined) (patch as Record<string, unknown>)[key] = article[key]
  }
  return patch
}

/** True while the scorer has not produced a score yet and has not given up. */
export function isScorePending(article: Pick<ArticleListItem, 'score' | 'scoring_status'>): boolean {
  if (article.score !== null && article.score !== undefined) return false
  return article.scoring_status !== 'failed'
}

function buildQueryParams(filter: ArticleFilter, limit: number, offset: number): string {
  const params = new URLSearchParams()
  params.set('status', filter.bookmarked ? 'all' : filter.status)
  params.set('sort', filter.sort)
  params.set('limit', String(limit))
  params.set('offset', String(offset))
  if (filter.feedId) {
    params.set('feed_id', String(filter.feedId))
  } else if (filter.category && filter.category !== 'All') {
    params.set('category', filter.category)
  } else if (!filter.bookmarked && !filter.tag) {
    params.set('exclude_category', PAPER_CATEGORY)
  }
  if (filter.tag) {
    params.set('tag', filter.tag)
  }
  if (filter.bookmarked) {
    params.set('bookmarked', 'true')
  }
  if (filter.minScore > 0) {
    params.set('min_score', String(filter.minScore))
  }
  if (filter.lens !== 'all') {
    params.set('lens', filter.lens)
  }
  return params.toString()
}

export const useArticlesStore = create<ArticlesState>((set, get) => ({
  articles: [],
  selectedId: null,
  selectedArticle: null,
  filter: {
    category: null,
    sort: 'score',
    status: 'unread',
    bookmarked: false,
    minScore: 0,
    lens: 'all',
    tag: null,
    feedId: null,
  },
  loading: false,
  hasMore: true,
  offset: 0,
  searchResults: [],
  isSearching: false,

  fetchArticles: async (reset = false) => {
    const state = get()
    if (!reset && state.loading) return

    if (reset && activeFetchController) {
      activeFetchController.abort()
      activeFetchController = null
    }

    const seq = ++fetchRequestSeq
    const controller = new AbortController()
    activeFetchController = controller

    const offset = reset ? 0 : state.offset
    set({ loading: true })

    try {
      const qs = buildQueryParams(state.filter, PAGE_SIZE, offset)
      const resp = await fetch(`/api/articles?${qs}`, { signal: controller.signal })
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
      const data: ArticleListItem[] = await resp.json()

      if (seq !== fetchRequestSeq) return

      set(prev => {
        // Deduplicate on append (score changes between pages can cause overlaps)
        const existingIds = reset ? new Set<number>() : new Set(prev.articles.map(a => a.id))
        const fresh = data.filter(a => !existingIds.has(a.id))
        return {
          articles: reset ? data : [...prev.articles, ...fresh],
          hasMore: data.length === PAGE_SIZE,
          offset: offset + data.length,
          loading: false,
        }
      })
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return
      if (seq !== fetchRequestSeq) return
      console.error('Failed to fetch articles:', err)
      set({ loading: false })
    } finally {
      if (activeFetchController === controller) {
        activeFetchController = null
      }
    }
  },

  fetchArticle: async (id: number) => {
    set({ selectedId: id, selectedArticle: null })
    try {
      const resp = await fetch(`/api/articles/${id}`)
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
      const data: Article = await resp.json()
      set({ selectedArticle: data })
    } catch (err) {
      console.error('Failed to fetch article:', err)
    }
  },

  markRead: async (id: number) => {
    const read_at = new Date().toISOString()

    set(state => {
      const article = state.articles.find(a => a.id === id)
      const updated = article ? { ...article, read_at } : null

      let articles: ArticleListItem[]
      if (!updated) {
        articles = state.articles
      } else {
        // All articles: gray out in place during current session.
        // On next reload the backend re-sorts: read articles are excluded
        // from the unread filter (or sunk to the bottom in "all" view).
        articles = state.articles.map(a => a.id === id ? updated : a)
      }

      return {
        articles,
        selectedArticle: state.selectedArticle?.id === id
          ? { ...state.selectedArticle, read_at }
          : state.selectedArticle,
      }
    })

    try {
      await fetch(`/api/articles/${id}/read`, { method: 'POST' })
    } catch (err) {
      console.error('Failed to mark article as read:', err)
      get().fetchArticles(true)
    }
  },

  markUnread: async (id: number) => {
    set(state => ({
      articles: state.articles.map(a => a.id === id ? { ...a, read_at: null } : a),
      selectedArticle: state.selectedArticle?.id === id
        ? { ...state.selectedArticle, read_at: null }
        : state.selectedArticle,
    }))

    try {
      await fetch(`/api/articles/${id}/unread`, { method: 'POST' })
    } catch (err) {
      console.error('Failed to mark article as unread:', err)
      get().fetchArticles(true)
    }
  },

  markAllRead: async () => {
    const state = get()
    const params = new URLSearchParams()
    if (state.filter.category && state.filter.category !== 'All') {
      params.set('category', state.filter.category)
    } else if (!state.filter.bookmarked) {
      params.set('exclude_category', PAPER_CATEGORY)
    }
    if (state.filter.minScore > 0) {
      params.set('min_score', String(state.filter.minScore))
    }
    try {
      await fetch(`/api/articles/read-all?${params}`, { method: 'POST' })
      get().fetchArticles(true)
    } catch (err) {
      console.error('Failed to mark all as read:', err)
    }
  },

  batchMarkRead: async (ids: number[]) => {
    if (!ids.length) return
    const idSet = new Set(ids)
    const read_at = new Date().toISOString()
    set(state => ({
      articles: state.articles.map(a => (idSet.has(a.id) && !a.read_at ? { ...a, read_at } : a)),
      selectedArticle:
        state.selectedArticle && idSet.has(state.selectedArticle.id) && !state.selectedArticle.read_at
          ? { ...state.selectedArticle, read_at }
          : state.selectedArticle,
    }))
    try {
      await fetch('/api/articles/batch-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ article_ids: ids }),
      })
    } catch (err) {
      console.error('Failed to batch mark read:', err)
    }
  },

  saveUrl: async (url: string, bookmark = true) => {
    try {
      const resp = await fetch('/api/articles/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, bookmark }),
      })
      if (!resp.ok) return null
      const saved: Article = await resp.json()
      set({ selectedId: saved.id, selectedArticle: saved })
      return saved
    } catch (err) {
      console.error('Failed to save URL:', err)
      return null
    }
  },

  reextractArticle: async (id: number) => {
    try {
      const resp = await fetch(`/api/articles/${id}/reextract`, { method: 'POST' })
      if (!resp.ok) return null
      const updated: Article = await resp.json()
      set(state => ({
        selectedArticle: state.selectedArticle?.id === id ? updated : state.selectedArticle,
        articles: state.articles.map(a =>
          a.id === id
            ? { ...a, extraction_failed: updated.extraction_failed, reading_time: updated.reading_time, title: updated.title }
            : a
        ),
      }))
      return updated
    } catch (err) {
      console.error('Failed to re-extract article:', err)
      return null
    }
  },

  rescoreArticle: async (id: number) => {
    try {
      const resp = await fetch(`/api/articles/${id}/rescore`, { method: 'POST' })
      if (!resp.ok) return false
      set(state => ({
        selectedArticle:
          state.selectedArticle?.id === id
            ? { ...state.selectedArticle, score: null, scoring_status: 'queued' }
            : state.selectedArticle,
        articles: state.articles.map(a =>
          a.id === id ? { ...a, score: null, scoring_status: 'queued' } : a
        ),
      }))
      return true
    } catch (err) {
      console.error('Failed to re-score article:', err)
      return false
    }
  },

  toggleBookmark: async (id: number) => {
    // Optimistic update first for instant feedback
    set(state => {
      const article = state.articles.find(a => a.id === id)
      if (!article) return {}
      const bookmarked = !article.bookmarked

      // Only remove from list when explicitly in bookmarks-only view and unbookmarking
      if (state.filter.bookmarked && !bookmarked) {
        return {
          articles: state.articles.filter(a => a.id !== id),
          selectedArticle: state.selectedArticle?.id === id
            ? { ...state.selectedArticle, bookmarked }
            : state.selectedArticle,
        }
      }

      return {
        articles: state.articles.map(a => a.id === id ? { ...a, bookmarked } : a),
        selectedArticle: state.selectedArticle?.id === id
          ? { ...state.selectedArticle, bookmarked }
          : state.selectedArticle,
      }
    })

    try {
      const resp = await fetch(`/api/articles/${id}/bookmark`, { method: 'POST' })
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
      // Server response confirms the new bookmarked state — sync it back
      const data = await resp.json()
      set(state => ({
        articles: state.articles.map(a => a.id === id ? { ...a, bookmarked: data.bookmarked } : a),
        selectedArticle: state.selectedArticle?.id === id
          ? { ...state.selectedArticle, bookmarked: data.bookmarked }
          : state.selectedArticle,
      }))
    } catch (err) {
      console.error('Failed to toggle bookmark:', err)
      // Revert optimistic update on error
      get().fetchArticles(true)
    }
  },

  submitFeedback: async (id: number, value: 1 | -1 | 0) => {
    // Optimistic update
    set(state => ({
      articles: state.articles.map(a => a.id === id ? { ...a, user_feedback: value === 0 ? null : value } : a),
      selectedArticle: state.selectedArticle?.id === id
        ? { ...state.selectedArticle, user_feedback: value === 0 ? null : value }
        : state.selectedArticle,
    }))
    try {
      await fetch(`/api/articles/${id}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value }),
      })
    } catch (err) {
      console.error('Failed to submit feedback:', err)
    }
  },

  searchArticles: async (query: string) => {
    if (!query.trim()) {
      set({ searchResults: [], isSearching: false })
      return
    }
    set({ isSearching: true })
    try {
      const { filter } = get()
      const params = new URLSearchParams({ search: query, limit: '50', sort: 'score', status: 'all' })
      if (filter.category && filter.category !== 'All') {
        params.set('category', filter.category)
      } else if (!filter.bookmarked) {
        params.set('exclude_category', PAPER_CATEGORY)
      }
      if (filter.bookmarked) {
        params.set('bookmarked', 'true')
      }
      if (filter.minScore > 0) {
        params.set('min_score', String(filter.minScore))
      }
      if (filter.lens !== 'all') {
        params.set('lens', filter.lens)
      }
      const resp = await fetch(`/api/articles?${params}`)
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
      const data: ArticleListItem[] = await resp.json()
      set({ searchResults: data, isSearching: false })
    } catch (err) {
      console.error('Search failed:', err)
      set({ isSearching: false })
    }
  },

  clearSearch: () => set({ searchResults: [], isSearching: false }),

  setFilter: (partial: Partial<ArticleFilter>) => {
    set(state => ({
      filter: { ...state.filter, ...partial },
      articles: [],
      offset: 0,
      hasMore: true,
    }))
    get().fetchArticles(true)
  },

  upsertArticle: (article: ArticleListItem) => {
    set(state => {
      // The API broadcasts an article once the scorer is done with it. Most of
      // the time it is already on screen with a pending score: refresh it in
      // place (without moving it under the reader's finger).
      const patch = scoringPatch(article)
      const inList = state.articles.some(a => a.id === article.id)
      const inSearch = state.searchResults.some(a => a.id === article.id)
      const isSelected = state.selectedArticle?.id === article.id
      if (inList || inSearch || isSelected) {
        const nextArticles = inList
          ? state.articles
              .map(a => a.id === article.id ? { ...a, ...patch } : a)
              .filter(a => !(state.filter.minScore > 0 && a.id === article.id && a.score !== null && a.score < state.filter.minScore))
          : state.articles
        return {
          articles: nextArticles,
          searchResults: inSearch
            ? state.searchResults.map(a => a.id === article.id ? { ...a, ...patch } : a)
            : state.searchResults,
          selectedArticle: isSelected && state.selectedArticle
            ? { ...state.selectedArticle, ...patch }
            : state.selectedArticle,
        }
      }

      const { filter } = state

      // Skip if doesn't match active filters
      if (filter.bookmarked && !article.bookmarked) return {}
      if (filter.feedId && article.feed_id !== filter.feedId) return {}
      if (filter.tag && !(article.tags || []).some(t => t.toLowerCase() === filter.tag?.toLowerCase())) return {}
      if (!filter.bookmarked && !filter.category && !filter.feedId && !filter.tag && article.feed_category === PAPER_CATEGORY) return {}
      if (filter.category && filter.category !== article.feed_category) return {}
      if (filter.minScore > 0 && (article.score ?? 0) < filter.minScore) return {}
      if (filter.lens !== 'all') return {}
      // New articles from SSE are always unread — skip only if filtering to read-only
      if (filter.status === 'read') return {}

      return { articles: insertArticleOrdered(state.articles, article, filter.sort) }
    })
  },

  setSelectedId: (id: number | null) => {
    set({ selectedId: id })
  },
}))
