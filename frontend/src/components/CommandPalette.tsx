import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BarChart2,
  BookmarkPlus,
  Highlighter,
  Loader2,
  Moon,
  Newspaper,
  Rss,
  Search,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Wand2,
  X,
} from 'lucide-react'
import type { Feed } from '../types'
import type { AppView } from './NavRail'
import { MISSION_OPTIONS, type MissionKey } from './MissionSelect'
import type { Theme } from '../theme'

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
  feeds: Feed[]
  theme: Theme
  onToggleTheme: () => void
  onChangeView: (view: AppView) => void
  onSelectMission: (mission: MissionKey) => void
  onSelectFeed: (feedId: number) => void
  onSaveUrl: (url: string) => Promise<void>
  onOpenFeedManager: () => void
  onOpenScoringProfile: () => void
  onOpenOnboardingWizard?: () => void
}

interface PaletteItem {
  id: string
  group: string
  label: string
  subtitle?: string
  icon: React.ComponentType<{ className?: string }>
  action: () => void
}

function looksLikeUrl(input: string): boolean {
  return /^https?:\/\/\S+\.\S+/i.test(input.trim())
}

export function CommandPalette({
  open,
  onClose,
  feeds,
  theme,
  onToggleTheme,
  onChangeView,
  onSelectMission,
  onSelectFeed,
  onSaveUrl,
  onOpenFeedManager,
  onOpenScoringProfile,
  onOpenOnboardingWizard,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [savingUrl, setSavingUrl] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActiveIndex(0)
    setSavingUrl(false)
    setTimeout(() => inputRef.current?.focus(), 20)
  }, [open])

  const trimmed = query.trim()
  const isUrl = looksLikeUrl(trimmed)

  const items = useMemo<PaletteItem[]>(() => {
    const out: PaletteItem[] = []

    if (isUrl) {
      out.push({
        id: 'save-url',
        group: 'Sauvegarder une URL',
        label: `Lire et sauvegarder : ${trimmed}`,
        subtitle: 'Extrait le texte complet, ajoute aux favoris et lance le scoring IA',
        icon: BookmarkPlus,
        action: async () => {
          setSavingUrl(true)
          await onSaveUrl(trimmed)
          setSavingUrl(false)
          onClose()
        },
      })
    }

    const q = trimmed.toLowerCase()
    const matches = (label: string, subtitle = '') =>
      !q || label.toLowerCase().includes(q) || subtitle.toLowerCase().includes(q)

    const views: PaletteItem[] = [
      { id: 'v-feed', group: 'Vues', label: 'Articles', subtitle: 'Liste et lecture', icon: Newspaper, action: () => { onChangeView('feed'); onClose() } },
      { id: 'v-briefing', group: 'Vues', label: 'Briefing', subtitle: 'Synthèse IA du flux', icon: Sparkles, action: () => { onChangeView('briefing'); onClose() } },
      { id: 'v-notes', group: 'Vues', label: 'Notes & Surlignages', subtitle: 'Hub highlights + export Markdown', icon: Highlighter, action: () => { onChangeView('notes'); onClose() } },
      { id: 'v-stats', group: 'Vues', label: 'Statistiques', subtitle: 'Habitudes de lecture', icon: BarChart2, action: () => { onChangeView('stats'); onClose() } },
    ]
    out.push(...views.filter(v => matches(v.label, v.subtitle)))

    const actions: PaletteItem[] = [
      { id: 'a-profile', group: 'Actions', label: 'Profil IA & Règles de scoring', subtitle: 'Éditer sujets, mots-clés boost et mute', icon: SlidersHorizontal, action: () => { onClose(); onOpenScoringProfile() } },
      ...(onOpenOnboardingWizard
        ? [{ id: 'a-wizard', group: 'Actions', label: 'Configurer mon profil (assistant guidé)', subtitle: 'Ajuster thèmes, filtres et sources de départ', icon: Wand2, action: () => { onClose(); onOpenOnboardingWizard() } }]
        : []),
      { id: 'a-feeds', group: 'Actions', label: 'Gérer les sources RSS', subtitle: 'Ajouter, éditer, voir le ROI par source', icon: Settings2, action: () => { onClose(); onOpenFeedManager() } },
      {
        id: 'a-theme',
        group: 'Actions',
        label: theme === 'light' ? 'Passer en mode sombre' : 'Passer en mode clair',
        icon: theme === 'light' ? Moon : Sun,
        action: () => { onToggleTheme(); onClose() },
      },
    ]
    out.push(...actions.filter(a => matches(a.label, a.subtitle)))

    const missions: PaletteItem[] = MISSION_OPTIONS.map(m => ({
      id: `m-${m.key}`,
      group: 'Missions',
      label: m.label,
      subtitle: m.description,
      icon: m.icon,
      action: () => { onSelectMission(m.key); onChangeView('feed'); onClose() },
    }))
    out.push(...missions.filter(m => matches(m.label, m.subtitle)))

    if (q) {
      const matchingFeeds = feeds
        .filter(f => matches(f.name, f.category))
        .slice(0, 8)
        .map<PaletteItem>(f => ({
          id: `f-${f.id}`,
          group: 'Sources',
          label: f.name,
          subtitle: `${f.category}${f.avg_score != null ? ` · moy. ${f.avg_score.toFixed(1)}` : ''}`,
          icon: Rss,
          action: () => { onSelectFeed(f.id); onChangeView('feed'); onClose() },
        }))
      out.push(...matchingFeeds)
    }

    return out
  }, [trimmed, isUrl, feeds, theme, onChangeView, onSelectMission, onSelectFeed, onSaveUrl, onOpenFeedManager, onOpenScoringProfile, onOpenOnboardingWizard, onToggleTheme, onClose])

  useEffect(() => {
    setActiveIndex(0)
  }, [trimmed])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex(i => Math.min(i + 1, Math.max(0, items.length - 1)))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex(i => Math.max(i - 1, 0))
      } else if (e.key === 'Enter' && items[activeIndex]) {
        e.preventDefault()
        items[activeIndex].action()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, items, activeIndex, onClose])

  if (!open) return null

  return (
    <div
      className="animate-fade-in fixed inset-0 z-[75] flex items-start justify-center p-4 pt-[12vh] backdrop-blur-sm"
      style={{ background: 'var(--color-overlay)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Palette de commandes"
        className="animate-pop-in w-full max-w-lg overflow-hidden rounded-2xl border border-border-default bg-bg-surface shadow-elevated"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-border-subtle px-4 py-3">
          {savingUrl ? (
            <Loader2 className="h-4 w-4 animate-spin text-accent-blue" />
          ) : (
            <Search className="h-4 w-4 text-text-muted" />
          )}
          <input
            ref={inputRef}
            type="text"
            value={query}
            disabled={savingUrl}
            onChange={e => setQuery(e.target.value)}
            placeholder="Aller à une vue, une source, ou coller une URL https://… à sauvegarder"
            className="min-w-0 flex-1 bg-transparent text-sm text-text-primary placeholder-text-muted outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-text-muted hover:bg-bg-hover hover:text-text-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <p className="py-8 text-center text-xs text-text-muted">Aucune commande correspondante</p>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon
              const active = idx === activeIndex
              const prevGroup = idx > 0 ? items[idx - 1].group : null
              return (
                <div key={item.id}>
                  {item.group !== prevGroup && (
                    <p className="px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                      {item.group}
                    </p>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={item.action}
                    disabled={savingUrl}
                    className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors ${
                      active ? 'bg-accent-blue/12 text-text-primary' : 'text-text-secondary hover:bg-bg-hover'
                    }`}
                  >
                    <Icon className={`h-4 w-4 flex-shrink-0 ${active ? 'text-accent-blue' : 'text-text-muted'}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{item.label}</span>
                      {item.subtitle && (
                        <span className="block truncate text-[11px] text-text-muted">{item.subtitle}</span>
                      )}
                    </span>
                  </button>
                </div>
              )
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border-subtle bg-bg-elevated/40 px-4 py-2 text-[11px] text-text-muted">
          <span>Colle n’importe quelle URL pour la lire dans MakhalReader</span>
          <span>↑↓ · Entrée · Échap</span>
        </div>
      </div>
    </div>
  )
}
