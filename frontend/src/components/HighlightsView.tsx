import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Highlighter,
  Loader2,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import type { HighlightWithArticle } from '../types'
import { IconButton, ScoreBadge } from './ui'

interface HighlightsViewProps {
  onOpenArticle: (id: number) => void
}

const COLOR_FILTERS = [
  { id: 'all', label: 'Toutes', dot: '' },
  { id: 'yellow', label: 'Jaune', dot: '#EAB308' },
  { id: 'green', label: 'Vert', dot: '#22C55E' },
  { id: 'blue', label: 'Bleu', dot: '#60A5FA' },
  { id: 'purple', label: 'Violet', dot: '#A855F7' },
] as const

const COLOR_BORDER: Record<string, string> = {
  yellow: 'border-l-[#EAB308]',
  green: 'border-l-[#22C55E]',
  blue: 'border-l-[#60A5FA]',
  purple: 'border-l-[#A855F7]',
}

function buildObsidianMarkdown(items: HighlightWithArticle[]): string {
  const byArticle = new Map<number, HighlightWithArticle[]>()
  for (const h of items) {
    const arr = byArticle.get(h.article_id) || []
    arr.push(h)
    byArticle.set(h.article_id, arr)
  }

  const lines: string[] = [
    `# MakhalReader — Highlights & Notes`,
    `Exporté le ${new Date().toLocaleDateString('fr-FR')}`,
    '',
  ]

  for (const [, list] of byArticle) {
    const first = list[0]
    lines.push(`## [${first.article_title}](${first.article_url})`)
    const meta = [first.feed_name, first.article_score != null ? `Score ${first.article_score.toFixed(1)}/10` : '']
      .filter(Boolean)
      .join(' · ')
    if (meta) lines.push(`*${meta}*`)
    lines.push('')
    for (const h of list) {
      lines.push(`> ${h.selected_text.replace(/\n/g, '\n> ')}`)
      if (h.note) {
        lines.push('')
        lines.push(`- **Note :** ${h.note}`)
      }
      lines.push('')
    }
  }
  return lines.join('\n').trim() + '\n'
}

export function HighlightsView({ onOpenArticle }: HighlightsViewProps) {
  const [items, setItems] = useState<HighlightWithArticle[]>([])
  const [loading, setLoading] = useState(true)
  const [color, setColor] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editNote, setEditNote] = useState('')
  const [copiedMd, setCopiedMd] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ limit: '300' })
      if (color !== 'all') params.set('color', color)
      if (search.trim()) params.set('search', search.trim())
      const resp = await fetch(`/api/highlights?${params}`, { credentials: 'include' })
      if (resp.ok) {
        setItems(await resp.json())
      }
    } catch (err) {
      console.error('Failed to load highlights:', err)
    } finally {
      setLoading(false)
    }
  }, [color, search])

  useEffect(() => {
    const t = setTimeout(load, search ? 220 : 0)
    return () => clearTimeout(t)
  }, [load, search])

  const handleSaveNote = async (h: HighlightWithArticle) => {
    const resp = await fetch(`/api/articles/${h.article_id}/highlights/${h.id}`, {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ note: editNote.trim() || '' }),
    })
    if (resp.ok) {
      setItems(prev => prev.map(x => (x.id === h.id ? { ...x, note: editNote.trim() || null } : x)))
    }
    setEditingId(null)
  }

  const handleDelete = async (h: HighlightWithArticle) => {
    const resp = await fetch(`/api/articles/${h.article_id}/highlights/${h.id}`, {
      method: 'DELETE',
      credentials: 'include',
    })
    if (resp.ok) {
      setItems(prev => prev.filter(x => x.id !== h.id))
    }
  }

  const markdown = useMemo(() => buildObsidianMarkdown(items), [items])

  const copyMarkdown = () => {
    navigator.clipboard?.writeText(markdown).catch(() => {})
    setCopiedMd(true)
    setTimeout(() => setCopiedMd(false), 1800)
  }

  const downloadMarkdown = () => {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `makhalreader-notes-${new Date().toISOString().slice(0, 10)}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-bg-base">
      {/* Toolbar */}
      <div className="flex h-[52px] flex-shrink-0 items-center justify-between gap-2 border-b border-border-subtle bg-bg-surface px-3 sm:px-4">
        <div className="flex items-center gap-2">
          <Highlighter className="h-4 w-4 text-accent-yellow" />
          <h2 className="text-sm font-semibold text-text-primary">Notes & Surlignages</h2>
          <span className="rounded-full bg-bg-elevated px-2 py-0.5 text-xs tabular-nums text-text-muted">
            {items.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={copyMarkdown}
            disabled={!items.length}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-text-secondary transition-colors hover:bg-bg-hover hover:text-text-primary disabled:opacity-40"
            title="Copier en Markdown (Obsidian)"
          >
            {copiedMd ? <Check className="h-3.5 w-3.5 text-accent-green" /> : <Copy className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{copiedMd ? 'Copié' : 'Copier MD'}</span>
          </button>
          <button
            type="button"
            onClick={downloadMarkdown}
            disabled={!items.length}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent-blue/12 px-2.5 text-xs font-medium text-accent-blue transition-colors hover:bg-accent-blue/20 disabled:opacity-40"
            title="Télécharger en fichier .md"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Exporter .md</span>
          </button>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border-subtle bg-bg-base px-4 py-2.5">
        <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-lg border border-border-subtle bg-bg-surface px-2.5 py-1.5 focus-within:border-accent-blue/50">
          <Search className="h-3.5 w-3.5 text-text-muted" />
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Rechercher dans tes citations, notes ou articles…"
            className="min-w-0 flex-1 bg-transparent text-xs text-text-primary placeholder-text-muted outline-none"
          />
          {search && (
            <button type="button" onClick={() => setSearch('')} className="text-text-muted hover:text-text-primary">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          {COLOR_FILTERS.map(c => (
            <button
              key={c.id}
              type="button"
              onClick={() => setColor(c.id)}
              className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs transition-colors ${
                color === c.id
                  ? 'border-accent-blue/40 bg-accent-blue/12 text-text-primary'
                  : 'border-transparent text-text-muted hover:bg-bg-hover hover:text-text-primary'
              }`}
            >
              {c.dot && <span className="h-2 w-2 rounded-full" style={{ background: c.dot }} />}
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      <div className="scroll-pane flex-1">
        <div className="mx-auto w-full max-w-3xl space-y-3 px-4 py-5 pb-24 sm:px-6">
          {loading && (
            <div className="flex justify-center py-16">
              <Loader2 className="h-5 w-5 animate-spin text-text-muted" />
            </div>
          )}

          {!loading && items.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-bg-surface text-accent-yellow">
                <Highlighter className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-text-primary">Aucun surlignage trouvé</p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-text-muted">
                Sélectionne un passage dans n’importe quel article pour le surligner, l’annoter et le retrouver ici.
              </p>
            </div>
          )}

          {!loading && items.map(h => (
            <article
              key={h.id}
              className={`rounded-xl border border-border-subtle border-l-[3px] bg-bg-surface p-4 ${COLOR_BORDER[h.color] || 'border-l-accent-yellow'}`}
            >
              <div className="mb-2.5 flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onOpenArticle(h.article_id)}
                  className="group min-w-0 text-left"
                >
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-text-primary transition-colors group-hover:text-accent-blue">
                    <span className="line-clamp-1">{h.article_title}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 flex-shrink-0 opacity-60 group-hover:opacity-100" />
                  </p>
                  <p className="mt-0.5 text-[11px] text-text-muted">
                    {h.feed_name} · {new Date(h.created_at).toLocaleDateString('fr-FR')}
                  </p>
                </button>
                <div className="flex flex-shrink-0 items-center gap-1">
                  {h.article_score != null && <ScoreBadge score={h.article_score} compact />}
                  <IconButton
                    icon={Pencil}
                    label="Modifier la note"
                    onClick={() => {
                      setEditingId(h.id)
                      setEditNote(h.note || '')
                    }}
                  />
                  <IconButton
                    icon={Trash2}
                    label="Supprimer le surlignage"
                    tone="danger"
                    onClick={() => handleDelete(h)}
                  />
                </div>
              </div>

              <blockquote className="font-serif text-[15px] leading-relaxed text-text-primary">
                « {h.selected_text} »
              </blockquote>

              {editingId === h.id ? (
                <div className="mt-3 space-y-2">
                  <textarea
                    autoFocus
                    rows={2}
                    value={editNote}
                    onChange={e => setEditNote(e.target.value)}
                    placeholder="Ta note personnelle…"
                    className="w-full rounded-lg border border-border-default bg-bg-elevated px-3 py-2 text-xs text-text-primary outline-none focus:border-accent-blue/50"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-md px-2.5 py-1 text-xs text-text-muted hover:bg-bg-hover"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveNote(h)}
                      className="rounded-md bg-accent-blue px-3 py-1 text-xs font-semibold text-on-accent"
                    >
                      Enregistrer
                    </button>
                  </div>
                </div>
              ) : h.note ? (
                <p className="mt-2.5 rounded-lg bg-bg-elevated/70 px-3 py-2 text-xs leading-relaxed text-text-secondary">
                  {h.note}
                </p>
              ) : null}
            </article>
          ))}
        </div>
      </div>
    </div>
  )
}
