import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Bot,
  ChevronRight,
  CircleCheck,
  ExternalLink,
  Hash,
  Highlighter,
  Layers,
  Link,
  List,
  MessageSquare,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react'
import { isScorePending, useArticlesStore } from '../store/articles'
import { useHighlightsStore } from '../store/highlights'
import type { Article, Highlight } from '../types'
import type { Layout } from '../hooks/useLayout'
import { PaperView } from './PaperView'
import { HighlightPopover } from './HighlightPopover'
import { HighlightList } from './HighlightList'
import { AskAIPanel } from './AskAIPanel'
import { IconButton, Kbd, ScoreBadge } from './ui'
import { ArticleLensStrip } from './ArticleLenses'
import { getArticleLenses } from '../lenses'
import { pickHeroImage } from '../images'
import { articleDate, hostLabel, longDate } from '../format'
import { AXIS_MAX, cleanReason, parseScoreDetails, scoreAxes, scoreCaps, scoreConfidence } from '../scoreDetails'
import { applyDomHighlights } from '../utils/domHighlights'
import { detectCodeLanguage, highlightCode } from '../utils/syntaxHighlight'
import {
  ReadingSettings,
  getSavedAutoReadMode,
  getSavedFont,
  getSavedFontSize,
  saveAutoReadMode,
  saveFont,
  saveFontSize,
  type AutoReadMode,
  type ReaderFont,
} from './ReadingSettings'


// Heuristic: does this string look like HTML rather than plain text?
// Checks for at least one block-level or common inline HTML tag.
function looksLikeHtml(text: string): boolean {
  return /<(p|div|h[1-6]|ul|ol|li|blockquote|pre|code|a|strong|em|br|img|table|thead|tbody|tr|td|th)\b/i.test(text)
}

// ── Highlight utilities ──────────────────────────────────────────────────

interface PendingSelection {
  selectedText: string
  prefixContext: string
  suffixContext: string
  /** Viewport coords of the selection rectangle */
  position: { x: number; top: number; bottom: number }
}

/** Get selected text + surrounding context from within a container element. */
function getSelectionContext(container: HTMLElement): PendingSelection | null {
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null

  const range = sel.getRangeAt(0)
  const selectedText = sel.toString().trim()
  if (!selectedText || selectedText.length < 3) return null

  if (!container.contains(range.commonAncestorContainer)) return null

  const fullText = container.textContent || ''
  const idx = fullText.indexOf(selectedText)
  const prefixContext = idx >= 0 ? fullText.slice(Math.max(0, idx - 20), idx) : ''
  const suffixContext = idx >= 0 ? fullText.slice(idx + selectedText.length, idx + selectedText.length + 20) : ''

  const rect = range.getBoundingClientRect()
  return {
    selectedText,
    prefixContext,
    suffixContext,
    position: { x: rect.left + rect.width / 2, top: rect.top, bottom: rect.bottom },
  }
}

// ── Scroll position memory (LRU 100 articles) ────────────────────────────

const SCROLL_STORAGE_KEY = 'makhal_scroll_positions'

function loadScrollRatio(articleId: number): number {
  try {
    const raw = localStorage.getItem(SCROLL_STORAGE_KEY)
    if (!raw) return 0
    const map = JSON.parse(raw) as Record<string, number>
    const ratio = map[String(articleId)]
    return typeof ratio === 'number' && ratio > 0.03 && ratio < 0.96 ? ratio : 0
  } catch {
    return 0
  }
}

function saveScrollRatio(articleId: number, ratio: number) {
  try {
    const raw = localStorage.getItem(SCROLL_STORAGE_KEY)
    const map: Record<string, number> = raw ? JSON.parse(raw) : {}
    delete map[String(articleId)]
    if (ratio > 0.03 && ratio < 0.96) {
      map[String(articleId)] = Math.round(ratio * 1000) / 1000
    }
    const keys = Object.keys(map)
    if (keys.length > 100) {
      for (const k of keys.slice(0, keys.length - 100)) delete map[k]
    }
    localStorage.setItem(SCROLL_STORAGE_KEY, JSON.stringify(map))
  } catch {}
}

interface TocItem {
  id: string
  text: string
  level: 2 | 3
}

const NO_HIGHLIGHTS: Highlight[] = []

interface ReaderViewProps {
  articleId: number
  /** Source name taken from the list, when the article was opened from it. */
  feedName?: string
  layout: Layout
  /** Return to the list (compact/medium layouts, where the reader covers it). */
  onBack?: () => void
  /** Whether the article list currently shows next to (or over) the reader. */
  listOpen: boolean
  onToggleList?: () => void
  onNext?: () => void
  nextTitle?: string
  onSelectArticle?: (id: number) => void
  onSelectTag?: (tag: string) => void
}

function isArxivUrl(url: string): boolean {
  return /arxiv\.org\/abs\//i.test(url)
}

export function ReaderView({
  articleId,
  feedName,
  layout,
  onBack,
  listOpen,
  onToggleList,
  onNext,
  nextTitle,
  onSelectArticle,
  onSelectTag,
}: ReaderViewProps) {
  const {
    selectedArticle,
    fetchArticle,
    markRead,
    markUnread,
    toggleBookmark,
    submitFeedback,
    reextractArticle,
    rescoreArticle,
  } = useArticlesStore()
  const { highlights, fetchHighlights, createHighlight, deleteHighlight } = useHighlightsStore()
  const [fontSize, setFontSize] = useState(getSavedFontSize)
  const [font, setFont] = useState<ReaderFont>(getSavedFont)
  const [autoReadMode, setAutoReadMode] = useState<AutoReadMode>(getSavedAutoReadMode)
  const [copied, setCopied] = useState(false)
  const [showHighlightList, setShowHighlightList] = useState(false)
  const [showAskPanel, setShowAskPanel] = useState(false)
  const [askContext, setAskContext] = useState<{ selectedText?: string; initialPrompt?: string }>({})
  const [showToc, setShowToc] = useState(false)
  const [showMoreMenu, setShowMoreMenu] = useState(false)
  const [tocItems, setTocItems] = useState<TocItem[]>([])
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null)
  const [reextracting, setReextracting] = useState(false)
  const [rescoring, setRescoring] = useState(false)
  const [pendingSelection, setPendingSelection] = useState<PendingSelection | null>(null)
  const [noteTooltip, setNoteTooltip] = useState<{ note: string; x: number; y: number } | null>(null)
  const [titleInView, setTitleInView] = useState(true)
  const scrollRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  const moreMenuRef = useRef<HTMLDivElement>(null)
  const progressFrameRef = useRef<number | null>(null)
  const scrollSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const articleHighlightsRef = useRef<Highlight[]>([])
  const autoReadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const autoReadTriggeredForRef = useRef<number | null>(null)

  const articleHighlights = highlights[articleId] ?? NO_HIGHLIGHTS
  articleHighlightsRef.current = articleHighlights
  const loaded = selectedArticle && selectedArticle.id === articleId ? selectedArticle : null
  const loadedId = loaded?.id ?? null

  useEffect(() => {
    fetchArticle(articleId)
    fetchHighlights(articleId)
    setPendingSelection(null)
    setShowToc(false)
    setShowMoreMenu(false)
    setTocItems([])
    setLightboxSrc(null)
    setAskContext({})
    setTitleInView(true)
    if (scrollRef.current) scrollRef.current.scrollTop = 0
    if (progressRef.current) progressRef.current.style.transform = 'scaleX(0)'
    if (autoReadTimerRef.current) {
      clearTimeout(autoReadTimerRef.current)
      autoReadTimerRef.current = null
    }
    autoReadTriggeredForRef.current = null
  }, [articleId])

  // Keyboard shortcut `a` from App.tsx toggles Ask AI panel
  useEffect(() => {
    const onToggleAsk = () => {
      setShowAskPanel(v => !v)
      setShowHighlightList(false)
      setShowToc(false)
      setShowMoreMenu(false)
    }
    window.addEventListener('makhal:toggle-ask', onToggleAsk)
    return () => window.removeEventListener('makhal:toggle-ask', onToggleAsk)
  }, [])

  // Close overflow menu on outside click or Escape
  useEffect(() => {
    if (!showMoreMenu) return
    const onPointer = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowMoreMenu(false)
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [showMoreMenu])

  useEffect(() => () => {
    if (progressFrameRef.current !== null) cancelAnimationFrame(progressFrameRef.current)
    if (scrollSaveTimerRef.current) clearTimeout(scrollSaveTimerRef.current)
  }, [])

  // Auto-mark as read: respects 'scroll' (80% or short unscrollable article), 'timer' (5s), or 'manual'
  useEffect(() => {
    if (!loaded || loaded.read_at || autoReadMode === 'manual') return
    if (autoReadTriggeredForRef.current === loaded.id) return

    if (autoReadMode === 'timer') {
      autoReadTriggeredForRef.current = loaded.id
      autoReadTimerRef.current = setTimeout(() => markRead(loaded.id), 5000)
      return () => {
        if (autoReadTimerRef.current) clearTimeout(autoReadTimerRef.current)
      }
    }

    // Scroll mode: if the article is very short and doesn't scroll at all, mark read after 5s
    const checkShort = setTimeout(() => {
      const el = scrollRef.current
      if (!el || autoReadTriggeredForRef.current === loaded.id) return
      const scrollable = el.scrollHeight - el.clientHeight
      if (scrollable < 80) {
        autoReadTriggeredForRef.current = loaded.id
        markRead(loaded.id)
      }
    }, 5000)
    return () => clearTimeout(checkShort)
  }, [loaded?.id, loaded?.read_at, autoReadMode, markRead])

  // Restore saved scroll position once content mounts
  useEffect(() => {
    if (!loadedId) return
    const ratio = loadScrollRatio(loadedId)
    if (ratio <= 0) return
    const raf = requestAnimationFrame(() => {
      const el = scrollRef.current
      if (!el) return
      const max = el.scrollHeight - el.clientHeight
      if (max > 200) {
        el.scrollTop = Math.round(max * ratio)
        if (progressRef.current) progressRef.current.style.transform = `scaleX(${ratio})`
      }
    })
    return () => cancelAnimationFrame(raf)
  }, [loadedId])

  // Detect text selection for highlighting
  useEffect(() => {
    const handleMouseUp = () => {
      const container = contentRef.current
      if (!container) return
      const ctx = getSelectionContext(container)
      if (ctx) setPendingSelection(ctx)
    }
    document.addEventListener('mouseup', handleMouseUp)
    document.addEventListener('touchend', handleMouseUp)
    return () => {
      document.removeEventListener('mouseup', handleMouseUp)
      document.removeEventListener('touchend', handleMouseUp)
    }
  }, [])

  // Close lightbox on Escape
  useEffect(() => {
    if (!lightboxSrc) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setLightboxSrc(null)
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [lightboxSrc])

  // Note tooltip on highlight hover. Re-attached once the article body exists.
  useEffect(() => {
    const container = contentRef.current
    if (!container) return

    const handleMouseOver = (e: MouseEvent) => {
      const mark = (e.target as HTMLElement).closest('mark[data-hid]') as HTMLElement | null
      if (!mark) { setNoteTooltip(null); return }
      const hid = parseInt(mark.getAttribute('data-hid') || '0', 10)
      const h = articleHighlightsRef.current.find(h => h.id === hid)
      if (!h?.note) { setNoteTooltip(null); return }
      const rect = mark.getBoundingClientRect()
      setNoteTooltip({ note: h.note, x: rect.left + rect.width / 2, y: rect.top })
    }

    const handleMouseLeave = () => setNoteTooltip(null)

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      if (target.tagName === 'IMG') {
        const src = (target as HTMLImageElement).src
        if (src) setLightboxSrc(src)
      }
    }

    container.addEventListener('mouseover', handleMouseOver)
    container.addEventListener('mouseleave', handleMouseLeave)
    container.addEventListener('click', handleClick)
    return () => {
      container.removeEventListener('mouseover', handleMouseOver)
      container.removeEventListener('mouseleave', handleMouseLeave)
      container.removeEventListener('click', handleClick)
    }
  }, [loadedId])

  // Once the big title scrolls away, repeat it in the toolbar.
  useEffect(() => {
    const title = titleRef.current
    const root = scrollRef.current
    if (!title || !root || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      ([entry]) => setTitleInView(entry.isIntersecting),
      { root, threshold: 0 },
    )
    observer.observe(title)
    return () => observer.disconnect()
  }, [loadedId])

  // Highlights are spliced cleanly via DOM TreeWalker so selections crossing
  // inline markup (<code>, <strong>, <a>) still render accurately.
  const bodyHtml = useMemo(() => {
    if (!loaded) return null
    const raw = loaded.content_html
      || (loaded.content_text && looksLikeHtml(loaded.content_text) ? loaded.content_text : null)
    return raw ? applyDomHighlights(raw, articleHighlights) : null
  }, [loaded?.id, loaded?.content_html, loaded?.content_text, articleHighlights])

  // Enhance rendered DOM: syntax highlighting + copy button on <pre>, and extract TOC
  useEffect(() => {
    const container = contentRef.current
    if (!container) return

    // 1. TOC from h2 / h3
    const headings = Array.from(container.querySelectorAll('h2, h3')) as HTMLElement[]
    const items: TocItem[] = []
    headings.forEach((h, idx) => {
      const txt = (h.textContent || '').trim()
      if (!txt) return
      const id = `sec-${loadedId ?? 0}-${idx}`
      h.id = id
      items.push({ id, text: txt, level: h.tagName === 'H3' ? 3 : 2 })
    })
    setTocItems(items)

    // 2. Code blocks: language detection, syntax highlighting, and copy button
    const pres = Array.from(container.querySelectorAll('pre')) as HTMLElement[]
    for (const pre of pres) {
      if (pre.dataset.enhanced === '1') continue
      pre.dataset.enhanced = '1'
      const codeEl = pre.querySelector('code') as HTMLElement | null
      const rawText = (codeEl || pre).textContent || ''
      if (!rawText.trim()) continue

      const lang = detectCodeLanguage(
        `${pre.className || ''} ${codeEl?.className || ''}`,
        rawText,
      )
      if (codeEl && !codeEl.querySelector('mark[data-hid]')) {
        codeEl.innerHTML = highlightCode(rawText, lang)
      }

      const bar = document.createElement('div')
      bar.className = 'code-bar'
      const label = document.createElement('span')
      label.textContent = lang || 'Code'
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'code-copy-btn'
      btn.textContent = 'Copier'
      btn.addEventListener('click', () => {
        navigator.clipboard?.writeText(rawText).catch(() => {})
        btn.textContent = 'Copié ✓'
        setTimeout(() => { btn.textContent = 'Copier' }, 1500)
      })
      bar.appendChild(label)
      bar.appendChild(btn)
      pre.classList.add('has-code-bar')
      pre.insertBefore(bar, pre.firstChild)
    }
  }, [loadedId, bodyHtml])

  const handleSaveHighlight = async (color: string, note: string) => {
    if (!pendingSelection) return
    setPendingSelection(null)
    window.getSelection()?.removeAllRanges()
    await createHighlight(articleId, {
      selected_text: pendingSelection.selectedText,
      prefix_context: pendingSelection.prefixContext,
      suffix_context: pendingSelection.suffixContext,
      color,
      note: note || undefined,
    })
  }

  const handleAskSelection = (text: string) => {
    setPendingSelection(null)
    window.getSelection()?.removeAllRanges()
    setAskContext({
      selectedText: text,
      initialPrompt: 'Explique ce passage clairement dans le contexte de cet article.',
    })
    setShowHighlightList(false)
    setShowToc(false)
    setShowAskPanel(true)
  }

  const handleScrollToHighlight = (h: Highlight) => {
    const el = document.querySelector(`mark[data-hid="${h.id}"]`)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const handleJumpToSection = (id: string) => {
    const el = document.getElementById(id)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setShowToc(false)
  }

  // Reading progress + scroll memory + 80% auto-mark-as-read
  const handleScroll = () => {
    if (progressFrameRef.current !== null) return
    progressFrameRef.current = requestAnimationFrame(() => {
      progressFrameRef.current = null
      const el = scrollRef.current
      const bar = progressRef.current
      if (!el || !bar) return
      const max = el.scrollHeight - el.clientHeight
      const ratio = max > 0 ? Math.min(1, el.scrollTop / max) : 0
      bar.style.transform = `scaleX(${ratio})`

      // Auto-mark as read at 80% scroll when in scroll mode
      if (
        autoReadMode === 'scroll' &&
        loaded &&
        !loaded.read_at &&
        ratio >= 0.8 &&
        autoReadTriggeredForRef.current !== loaded.id
      ) {
        autoReadTriggeredForRef.current = loaded.id
        markRead(loaded.id)
      }

      if (loaded) {
        if (scrollSaveTimerRef.current) clearTimeout(scrollSaveTimerRef.current)
        scrollSaveTimerRef.current = setTimeout(() => saveScrollRatio(loaded.id, ratio), 400)
      }
    })
  }

  const changeFontSize = (size: number) => {
    setFontSize(size)
    saveFontSize(size)
  }

  const changeFont = (next: ReaderFont) => {
    setFont(next)
    saveFont(next)
  }

  const changeAutoReadMode = (mode: AutoReadMode) => {
    setAutoReadMode(mode)
    saveAutoReadMode(mode)
  }

  const handleReextract = async () => {
    if (!loaded || reextracting) return
    setReextracting(true)
    await reextractArticle(loaded.id)
    setReextracting(false)
  }

  const handleRescore = async () => {
    if (!loaded || rescoring) return
    setRescoring(true)
    await rescoreArticle(loaded.id)
    setRescoring(false)
  }

  const copyLink = () => {
    if (!loaded) return
    navigator.clipboard?.writeText(loaded.url).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const compact = layout === 'compact'

  const navButtons = (
    <>
      {onToggleList && (
        <IconButton
          onClick={onToggleList}
          icon={listOpen ? PanelLeftClose : PanelLeftOpen}
          label={listOpen ? 'Masquer la liste  [' : 'Afficher la liste  ['}
        />
      )}
      {onBack && <IconButton onClick={onBack} icon={ArrowLeft} label="Retour à la liste" />}
    </>
  )

  // ── Loading state ──
  if (!loaded) {
    return (
      <div className="flex h-full flex-col bg-bg-base">
        <div className="flex h-[52px] flex-shrink-0 items-center gap-1 border-b border-border-subtle bg-bg-surface px-2 sm:px-3">
          {navButtons}
        </div>
        <div className="mx-auto w-full max-w-[44rem] px-5 pt-10 sm:px-8 sm:pt-14" aria-busy="true" aria-label="Chargement de l’article">
          <div className="briefing-shimmer mb-5 h-4 w-32 rounded" />
          <div className="briefing-shimmer mb-3 h-9 w-full rounded-md" />
          <div className="briefing-shimmer mb-8 h-9 w-2/3 rounded-md" />
          <div className="briefing-shimmer mb-10 h-36 w-full rounded-xl" />
          {[100, 96, 92, 98, 70].map((w, i) => (
            <div key={i} className="briefing-shimmer mb-3.5 h-4 rounded" style={{ width: `${w}%` }} />
          ))}
        </div>
      </div>
    )
  }

  const article = loaded
  const isPaper = isArxivUrl(article.url)
  const date = article.published_at ? new Date(article.published_at) : articleDate(article)
  const source = feedName || hostLabel(article.url)
  const host = hostLabel(article.url)
  const heroImage = pickHeroImage(article.images, article.content_html)
  const isRead = Boolean(article.read_at)
  const toggleRead = () => (isRead ? markUnread(article.id) : markRead(article.id))

  return (
    <div className={`relative flex h-full flex-col overflow-hidden bg-bg-base ${font === 'sans' ? 'reader-sans' : ''}`}>
      {/* Toolbar */}
      <div className="relative z-20 flex h-[52px] flex-shrink-0 items-center gap-2 border-b border-border-subtle bg-bg-surface px-2 sm:px-3">
        <div className="flex min-w-0 flex-1 items-center gap-1">
          {navButtons}
          <p
            aria-hidden={titleInView}
            className={`
              ml-1 min-w-0 truncate text-sm font-medium text-text-primary transition-opacity duration-200
              ${titleInView ? 'opacity-0' : 'opacity-100'}
            `}
          >
            {article.title}
          </p>
        </div>

        <div className="flex flex-shrink-0 items-center gap-0.5">
          <IconButton
            onClick={toggleRead}
            icon={CircleCheck}
            label={isRead ? 'Marquer non lu  r' : 'Marquer lu  r'}
            active={isRead}
            tone={isRead ? 'success' : 'default'}
          />
          <IconButton
            onClick={() => toggleBookmark(article.id)}
            icon={article.bookmarked ? BookmarkCheck : Bookmark}
            label={article.bookmarked ? 'Retirer des favoris  b' : 'Ajouter aux favoris  b'}
            active={article.bookmarked}
          />

          {!compact && (
            <>
              <span aria-hidden className="mx-1 h-4 w-px bg-border-subtle" />
              <IconButton
                onClick={() => submitFeedback(article.id, article.user_feedback === 1 ? 0 : 1)}
                icon={ThumbsUp}
                label={article.user_feedback === 1 ? 'Retirer « pertinent »  u' : 'Pertinent  u'}
                active={article.user_feedback === 1}
                tone={article.user_feedback === 1 ? 'success' : 'default'}
              />
              <IconButton
                onClick={() => submitFeedback(article.id, article.user_feedback === -1 ? 0 : -1)}
                icon={ThumbsDown}
                label={article.user_feedback === -1 ? 'Retirer « pas pour moi »  d' : 'Pas pour moi  d'}
                active={article.user_feedback === -1}
                tone={article.user_feedback === -1 ? 'danger' : 'default'}
              />
            </>
          )}

          <span aria-hidden className="mx-1 hidden h-4 w-px bg-border-subtle sm:block" />

          {!isPaper && (
            <span className="relative">
              <IconButton
                onClick={() => { setShowHighlightList(v => !v); setShowAskPanel(false); setShowToc(false); setShowMoreMenu(false) }}
                icon={Highlighter}
                label={`Surlignages (${articleHighlights.length})`}
                active={showHighlightList}
                tone={showHighlightList ? 'warning' : 'default'}
              />
              {articleHighlights.length > 0 && (
                <span className="pointer-events-none absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-yellow px-1 text-[10px] font-semibold tabular-nums text-on-accent">
                  {articleHighlights.length}
                </span>
              )}
            </span>
          )}
          <IconButton
            onClick={() => { setShowAskPanel(v => !v); setShowHighlightList(false); setShowToc(false); setShowMoreMenu(false) }}
            icon={Bot}
            label="Poser une question à l’IA  a"
            active={showAskPanel}
          />
          <ReadingSettings
            fontSize={fontSize}
            onFontSize={changeFontSize}
            font={font}
            onFont={changeFont}
            autoReadMode={autoReadMode}
            onAutoReadMode={changeAutoReadMode}
          />

          <span aria-hidden className="mx-1 hidden h-4 w-px bg-border-subtle sm:block" />

          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-bg-hover hover:text-text-primary touch:h-10 touch:w-10"
            title="Ouvrir l’original  o"
            aria-label="Ouvrir l’original"
          >
            <ExternalLink className="h-4 w-4" />
          </a>

          {/* Overflow menu for secondary utilities */}
          <div ref={moreMenuRef} className="relative">
            <IconButton
              onClick={() => setShowMoreMenu(v => !v)}
              icon={MoreHorizontal}
              label="Plus d’actions"
              active={showMoreMenu || showToc}
            />
            {showMoreMenu && (
              <div
                role="menu"
                className="animate-pop-in absolute right-0 top-full z-30 mt-1.5 w-52 rounded-lg border border-border-default bg-bg-surface p-1 shadow-elevated"
              >
                {compact && (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        submitFeedback(article.id, article.user_feedback === 1 ? 0 : 1)
                        setShowMoreMenu(false)
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs transition-colors hover:bg-bg-hover ${
                        article.user_feedback === 1 ? 'text-accent-green' : 'text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                      <span>{article.user_feedback === 1 ? 'Retirer « pertinent »' : 'Pertinent'}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        submitFeedback(article.id, article.user_feedback === -1 ? 0 : -1)
                        setShowMoreMenu(false)
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs transition-colors hover:bg-bg-hover ${
                        article.user_feedback === -1 ? 'text-accent-red' : 'text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      <ThumbsDown className="h-3.5 w-3.5" />
                      <span>{article.user_feedback === -1 ? 'Retirer « pas pour moi »' : 'Pas pour moi'}</span>
                    </button>
                    <div aria-hidden className="my-1 h-px bg-border-subtle" />
                  </>
                )}
                {!isPaper && tocItems.length >= 3 && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowMoreMenu(false)
                      setShowToc(v => !v)
                      setShowHighlightList(false)
                    }}
                    className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs text-text-secondary transition-colors hover:bg-bg-hover hover:text-text-primary"
                  >
                    <List className="h-3.5 w-3.5 text-text-muted" />
                    <span className="flex-1">Table des matières</span>
                    <span className="font-mono text-[10px] tabular-nums text-text-muted">{tocItems.length}</span>
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    copyLink()
                    setShowMoreMenu(false)
                  }}
                  className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs text-text-secondary transition-colors hover:bg-bg-hover hover:text-text-primary"
                >
                  <Link className="h-3.5 w-3.5 text-text-muted" />
                  <span>{copied ? 'Lien copié' : 'Copier le lien'}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={reextracting}
                  onClick={() => {
                    setShowMoreMenu(false)
                    handleReextract()
                  }}
                  className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs text-text-secondary transition-colors hover:bg-bg-hover hover:text-text-primary disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 text-text-muted ${reextracting ? 'animate-spin' : ''}`} />
                  <span>{reextracting ? 'Ré-extraction…' : 'Ré-extraire le texte'}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Reading progress */}
        <div aria-hidden className="absolute inset-x-0 -bottom-px h-[2px] overflow-hidden">
          <div ref={progressRef} className="h-full origin-left bg-accent-blue" style={{ transform: 'scaleX(0)' }} />
        </div>
      </div>

      {/* Paper view — dedicated layout for ArXiv papers (now with Ask AI too) */}
      {isPaper ? (
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          <PaperView article={article} fontSize={fontSize} />
          {showAskPanel && (
            <AskAIPanel
              articleId={articleId}
              selectedText={askContext.selectedText}
              initialPrompt={askContext.initialPrompt}
              onClearSelection={() => setAskContext({})}
              onClose={() => setShowAskPanel(false)}
            />
          )}
        </div>
      ) : (
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          {showToc && tocItems.length >= 3 && (
            <div className="animate-pop-in absolute right-3 top-3 z-30 max-h-[60vh] w-72 overflow-y-auto rounded-xl border border-border-default bg-bg-surface p-3 shadow-elevated">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-text-primary">Table des matières</span>
                <button
                  type="button"
                  onClick={() => setShowToc(false)}
                  className="rounded p-1 text-text-muted hover:bg-bg-hover hover:text-text-primary"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <ul className="space-y-0.5">
                {tocItems.map(item => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleJumpToSection(item.id)}
                      className={`w-full truncate rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-bg-hover hover:text-text-primary ${
                        item.level === 3 ? 'pl-5 text-text-muted' : 'font-medium text-text-secondary'
                      }`}
                    >
                      {item.text}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {showHighlightList && (
            <HighlightList
              highlights={articleHighlights}
              onDelete={(id) => deleteHighlight(articleId, id)}
              onClose={() => setShowHighlightList(false)}
              onScrollTo={handleScrollToHighlight}
            />
          )}

          <div ref={scrollRef} className="scroll-pane min-h-0 flex-1" onScroll={handleScroll}>
            <article className="mx-auto w-full max-w-[44rem] px-5 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-8 sm:px-8 sm:pt-12">
              <header className="mb-8">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-accent-blue">{source}</p>
                  {article.discussion_url && (
                    <a
                      href={article.discussion_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-border-default bg-bg-elevated px-2.5 py-0.5 text-xs font-medium text-text-secondary transition-colors hover:border-accent-blue/40 hover:text-accent-blue"
                    >
                      <MessageSquare className="h-3 w-3" />
                      Discussion
                    </a>
                  )}
                </div>
                <h1
                  ref={titleRef}
                  className="reader-title text-[1.85rem] leading-[1.18] text-text-primary sm:text-[2.3rem]"
                >
                  {article.title}
                </h1>
                <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-text-muted">
                  {article.author && (
                    <span className="font-medium text-text-secondary">{article.author}</span>
                  )}
                  <MetaItem first={!article.author}>
                    <time dateTime={date.toISOString()}>{longDate(date)}</time>
                  </MetaItem>
                  {article.reading_time ? (
                    <MetaItem>{article.reading_time} min de lecture</MetaItem>
                  ) : null}
                </div>
                {article.tags.length > 0 && (
                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {article.tags.map(t => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => onSelectTag?.(t)}
                        className="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-bg-elevated px-2 py-0.5 text-xs text-text-secondary transition-colors hover:border-accent-blue/40 hover:text-accent-blue"
                        title={`Filtrer par #${t}`}
                      >
                        <Hash className="h-3 w-3 opacity-60" />
                        {t}
                      </button>
                    ))}
                  </div>
                )}
              </header>

              <AnalysisCard
                article={article}
                rescoring={rescoring}
                showFeedback={compact}
                onRescore={handleRescore}
                onFeedback={(value) => submitFeedback(article.id, value)}
              />

              {heroImage && (
                <div className="reader-hero mb-8 overflow-hidden rounded-lg">
                  <img
                    src={heroImage}
                    alt=""
                    className="h-auto w-full cursor-zoom-in"
                    loading="lazy"
                    onClick={() => setLightboxSrc(heroImage)}
                    onError={e => {
                      const el = e.target as HTMLImageElement
                      const wrap = el.closest('.reader-hero') as HTMLElement | null
                      if (wrap) wrap.style.display = 'none'
                    }}
                  />
                </div>
              )}

              {/* Body */}
              {bodyHtml ? (
                <div
                  ref={contentRef}
                  className="reader-content"
                  style={{ fontSize: `${fontSize}px`, lineHeight: font === 'sans' ? 1.7 : 1.75 }}
                  dangerouslySetInnerHTML={{ __html: bodyHtml }}
                />
              ) : article.content_text ? (
                <div
                  ref={contentRef}
                  className="reader-plain space-y-4 font-serif text-text-primary"
                  style={{ fontSize: `${fontSize}px`, lineHeight: font === 'sans' ? 1.7 : 1.75 }}
                >
                  {article.content_text.split('\n\n').filter(Boolean).map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-border-subtle bg-bg-surface px-5 py-8 text-center">
                  <p className="text-sm font-medium text-text-secondary">Le texte n’a pas pu être extrait de la page.</p>
                  <p className="mt-1 text-sm text-text-muted">L’article reste lisible sur le site d’origine ou tu peux tenter une ré-extraction.</p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleReextract}
                      disabled={reextracting}
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-border-default bg-bg-elevated px-4 text-sm font-medium text-text-primary transition-colors hover:bg-bg-hover disabled:opacity-50"
                    >
                      <RefreshCw className={`h-4 w-4 ${reextracting ? 'animate-spin' : ''}`} />
                      {reextracting ? 'Extraction…' : 'Ré-extraire'}
                    </button>
                    <a
                      href={article.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent-blue px-4 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90"
                    >
                      Lire sur {host}
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </div>
                </div>
              )}

              {/* Story cluster — related coverage across other feeds */}
              {article.related_articles && article.related_articles.length > 0 && (
                <section className="mt-12 rounded-xl border border-border-subtle bg-bg-surface p-4 sm:p-5">
                  <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
                    <Layers className="h-3.5 w-3.5 text-accent-blue" />
                    Aussi couvert par {article.related_articles.length} autre{article.related_articles.length > 1 ? 's' : ''} source{article.related_articles.length > 1 ? 's' : ''}
                  </h2>
                  <ul className="divide-y divide-border-subtle">
                    {article.related_articles.map(rel => (
                      <li key={rel.id}>
                        <button
                          type="button"
                          onClick={() => onSelectArticle?.(rel.id)}
                          className="flex w-full items-center gap-3 py-2.5 text-left transition-colors hover:text-accent-blue"
                        >
                          <ScoreBadge score={rel.score} compact />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-text-primary">{rel.title}</span>
                            <span className="text-xs text-text-muted">{rel.feed_name}</span>
                          </span>
                          <ArrowRight className="h-4 w-4 flex-shrink-0 text-text-muted" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <footer className="mt-14 border-t border-border-subtle pt-6">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-border-default px-3.5 text-sm font-medium text-text-secondary transition-colors hover:border-accent-blue/40 hover:text-accent-blue"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Lire sur {host}
                  </a>
                  {article.discussion_url && (
                    <a
                      href={article.discussion_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-border-default px-3.5 text-sm font-medium text-text-secondary transition-colors hover:border-accent-blue/40 hover:text-accent-blue"
                    >
                      <MessageSquare className="h-4 w-4" />
                      Voir la discussion
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={toggleRead}
                    className="inline-flex h-10 items-center gap-2 rounded-lg px-3.5 text-sm text-text-muted transition-colors hover:bg-bg-hover hover:text-text-primary"
                  >
                    <CircleCheck className={`h-4 w-4 ${isRead ? 'text-accent-green' : ''}`} />
                    {isRead ? 'Marquer non lu' : 'Marquer lu'}
                  </button>
                </div>

                {onNext && nextTitle && (
                  <button
                    type="button"
                    onClick={onNext}
                    className="group mt-6 flex w-full items-center gap-4 rounded-xl border border-border-subtle bg-bg-surface p-4 text-left transition-colors hover:border-border-default sm:p-5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-xs text-text-muted">
                        Article suivant
                        {!compact && <Kbd>j</Kbd>}
                      </span>
                      <span className="mt-1.5 line-clamp-2 block font-semibold leading-snug text-text-primary">
                        {nextTitle}
                      </span>
                    </span>
                    <ArrowRight className="h-5 w-5 flex-shrink-0 text-text-muted transition-colors group-hover:text-accent-blue" />
                  </button>
                )}
              </footer>
            </article>
          </div>

          {showAskPanel && (
            <AskAIPanel
              articleId={articleId}
              selectedText={askContext.selectedText}
              initialPrompt={askContext.initialPrompt}
              onClearSelection={() => setAskContext({})}
              onClose={() => setShowAskPanel(false)}
            />
          )}
        </div>
      )}

      {/* Image / diagram Lightbox */}
      {lightboxSrc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Aperçu de l’image"
          className="animate-fade-in fixed inset-0 z-[80] flex items-center justify-center p-4 backdrop-blur-sm"
          style={{ background: 'rgba(0, 0, 0, 0.84)' }}
          onClick={() => setLightboxSrc(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            aria-label="Fermer l’aperçu"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-bg-surface/90 text-text-primary shadow-lg transition-colors hover:bg-bg-elevated"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxSrc}
            alt=""
            className="max-h-[90vh] max-w-[92vw] cursor-zoom-out rounded-lg bg-white object-contain shadow-2xl"
            onClick={e => { e.stopPropagation(); setLightboxSrc(null) }}
          />
        </div>
      )}

      {/* Highlight popover — appears on text selection */}
      {pendingSelection && (
        <HighlightPopover
          position={pendingSelection.position}
          selectedText={pendingSelection.selectedText}
          onSave={handleSaveHighlight}
          onAskAI={handleAskSelection}
          onClose={() => setPendingSelection(null)}
        />
      )}

      {/* Note tooltip — appears on hovering a highlight that has a note */}
      {noteTooltip && (
        <div
          className="pointer-events-none fixed z-[70]"
          style={{
            left: noteTooltip.x,
            top: noteTooltip.y - 10,
            transform: 'translateX(-50%) translateY(-100%)',
          }}
        >
          <div
            className="relative rounded-xl border border-border-default bg-bg-surface px-3 py-2 text-xs leading-relaxed text-text-secondary"
            style={{ maxWidth: 220, boxShadow: 'var(--shadow-elevated)' }}
          >
            {noteTooltip.note}
            <div
              className="absolute left-1/2 -translate-x-1/2"
              style={{
                bottom: -6,
                width: 0,
                height: 0,
                borderLeft: '6px solid transparent',
                borderRight: '6px solid transparent',
                borderTop: '6px solid var(--color-popover-arrow)',
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}

/** A meta item that carries its own leading separator, so a wrapped line never ends on a dot. */
function MetaItem({ children, first = false }: { children: React.ReactNode; first?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      {!first && <span aria-hidden className="h-[3px] w-[3px] rounded-full bg-text-muted/60" />}
      {children}
    </span>
  )
}

/**
 * Everything the scorer said about the article in one place: score, summary,
 * rationale, reading intent, and the feedback that trains the next scores.
 */
function AnalysisCard({
  article,
  rescoring,
  showFeedback,
  onRescore,
  onFeedback,
}: {
  article: Article
  rescoring: boolean
  showFeedback: boolean
  onRescore: () => void
  onFeedback: (value: 1 | -1 | 0) => void
}) {
  const pending = isScorePending(article)
  const failed = article.score === null && article.scoring_status === 'failed'
  const hasLenses = getArticleLenses(article).some(l => l.key !== 'latest' || l.tone === 'curiosity')
  const reason = cleanReason(article.reason)
  const hasSummary = article.summary_bullets.length > 0 || Boolean(reason)
  const details = parseScoreDetails(article)
  const axes = article.score !== null ? scoreAxes(details) : []

  return (
    <section
      aria-label="Synthèse IA"
      className="mb-8 rounded-lg border border-border-subtle bg-bg-surface/75 px-4 py-3.5 sm:px-5 sm:py-4"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-text-muted">
          Synthèse
        </span>
        <div className="flex items-center gap-1">
          {showFeedback && article.score !== null && (
            <>
              <button
                type="button"
                onClick={() => onFeedback(article.user_feedback === 1 ? 0 : 1)}
                aria-pressed={article.user_feedback === 1}
                title={article.user_feedback === 1 ? 'Retirer « pertinent »' : 'Pertinent  u'}
                aria-label="Pertinent"
                className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                  article.user_feedback === 1
                    ? 'bg-accent-green/12 text-accent-green'
                    : 'text-text-muted hover:bg-bg-hover hover:text-text-primary'
                }`}
              >
                <ThumbsUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onFeedback(article.user_feedback === -1 ? 0 : -1)}
                aria-pressed={article.user_feedback === -1}
                title={article.user_feedback === -1 ? 'Retirer « pas pour moi »' : 'Pas pour moi  d'}
                aria-label="Pas pour moi"
                className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                  article.user_feedback === -1
                    ? 'bg-accent-red/12 text-accent-red'
                    : 'text-text-muted hover:bg-bg-hover hover:text-text-primary'
                }`}
              >
                <ThumbsDown className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          {!pending && (
            <button
              type="button"
              onClick={onRescore}
              disabled={rescoring}
              title="Relancer le scoring IA"
              aria-label="Relancer le scoring IA"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-bg-hover hover:text-text-primary disabled:opacity-50"
            >
              <RotateCcw className={`h-3.5 w-3.5 ${rescoring ? 'animate-spin' : ''}`} />
            </button>
          )}
          <ScoreBadge score={article.score} status={article.scoring_status} compact className="ml-1" />
        </div>
      </div>

      {pending && !hasSummary && (
        <p className="mt-2.5 text-sm leading-relaxed text-text-muted">
          Évaluation en cours. Le résumé et le score apparaîtront ici automatiquement.
        </p>
      )}
      {failed && !hasSummary && (
        <p className="mt-2.5 text-sm leading-relaxed text-text-muted">
          Le scoring IA a échoué pour cet article. Le texte reste lisible normalement.
        </p>
      )}

      {article.summary_bullets.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {article.summary_bullets.map((bullet, i) => (
            <li key={i} className="flex gap-2.5 text-[14px] leading-relaxed text-text-secondary">
              <span aria-hidden className="select-none text-text-muted">—</span>
              <span>{bullet}</span>
            </li>
          ))}
        </ul>
      )}

      {reason && (
        <p className="mt-3 text-xs leading-relaxed text-text-muted">
          {reason}
        </p>
      )}

      {(hasLenses || axes.length > 0) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-2.5">
          {hasLenses ? <ArticleLensStrip article={article} max={4} compact skipFresh /> : <span />}
          {axes.length > 0 && <ScoreBreakdown axes={axes} caps={scoreCaps(details)} confidence={scoreConfidence(details)} />}
        </div>
      )}
    </section>
  )
}

/** The scorer's axes as small meters, folded away until asked for. */
function ScoreBreakdown({
  axes,
  caps,
  confidence,
}: {
  axes: ReturnType<typeof scoreAxes>
  caps: string[]
  confidence: number | null
}) {
  return (
    <details className="group w-full">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs text-text-muted transition-colors hover:text-text-primary [&::-webkit-details-marker]:hidden">
        <ChevronRight className="h-3 w-3 transition-transform group-open:rotate-90" />
        Détail du score
      </summary>
      <div className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2.5 sm:grid-cols-3">
        {axes.map(axis => (
          <div key={axis.key} className="min-w-0">
            <div className="mb-1 flex items-baseline justify-between gap-2 text-[11px]">
              <span className="truncate text-text-secondary">{axis.label}</span>
              <span className="font-mono tabular-nums text-text-muted">{axis.value.toFixed(1)}</span>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-bg-elevated">
              <div
                className={`h-full rounded-full ${axis.penalty ? 'bg-accent-red/70' : 'bg-text-secondary'}`}
                style={{ width: `${(axis.value / AXIS_MAX) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      {(caps.length > 0 || confidence !== null) && (
        <p className="mt-3 text-xs leading-relaxed text-text-muted">
          {confidence !== null && <>Confiance : {Math.round(confidence * 100)} %. </>}
          {caps.length > 0 && <>Plafonné : {caps.join(', ')}.</>}
        </p>
      )}
    </details>
  )
}
