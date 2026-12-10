import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { X, Plus, Upload, Download, Rss, Loader2, Trash2, AlertCircle, CheckCircle2, Pencil, Check, ChevronDown } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { fr } from 'date-fns/locale'
import type { Feed, StarterFeedPack } from '../types'

interface FeedManagerPanelProps {
  open: boolean
  onClose: () => void
  feeds: Feed[]
  onFeedsChange: () => void
  onSelectFeed?: (feedId: number) => void
}

function escapeXml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function exportOPML(feeds: Feed[]) {
  const categories = [...new Set(feeds.map(f => f.category))]
  const outlines = categories.map(cat => {
    const catFeeds = feeds.filter(f => f.category === cat)
    const feedOutlines = catFeeds
      .map(f => `      <outline type="rss" text="${escapeXml(f.name)}" title="${escapeXml(f.name)}" xmlUrl="${escapeXml(f.url)}"/>`)
      .join('\n')
    return `    <outline text="${escapeXml(cat)}" title="${escapeXml(cat)}">\n${feedOutlines}\n    </outline>`
  }).join('\n')
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="1.0">\n  <head><title>MakhalReader Feeds</title></head>\n  <body>\n${outlines}\n  </body>\n</opml>`
  const blob = new Blob([xml], { type: 'text/xml' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `makhalreader-feeds-${new Date().toISOString().slice(0, 10)}.opml`
  a.click()
  URL.revokeObjectURL(url)
}

function isHealthy(feed: Feed) {
  if ((feed.consecutive_failures ?? 0) > 0) return false
  if (!feed.last_fetched) return false
  return Date.now() - new Date(feed.last_fetched).getTime() < 7 * 86_400_000
}

export function FeedManagerPanel({ open, onClose, feeds, onFeedsChange, onSelectFeed }: FeedManagerPanelProps) {
  const [addUrl, setAddUrl] = useState('')
  const [addName, setAddName] = useState('')
  const [addCategory, setAddCategory] = useState('')
  const [adding, setAdding] = useState(false)
  const [addError, setAddError] = useState('')
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editName, setEditName] = useState('')
  const [editCategory, setEditCategory] = useState('')
  const [sortMode, setSortMode] = useState<'category' | 'roi' | 'errors' | 'catalog'>('category')
  const [starterPacks, setStarterPacks] = useState<StarterFeedPack[]>([])
  const [packsLoading, setPacksLoading] = useState(false)
  const [expandedDomain, setExpandedDomain] = useState<string | null>('cloud-infra')
  const [installingKey, setInstallingKey] = useState<string | null>(null)
  const confirmTimers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map())
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [importing, setImporting] = useState(false)
  const [importMsg, setImportMsg] = useState('')

  const existingFeedUrls = useMemo(() => new Set(feeds.map(f => f.url)), [feeds])

  useEffect(() => {
    if (!open || sortMode !== 'catalog' || starterPacks.length > 0) return
    let active = true
    setPacksLoading(true)
    fetch('/api/settings/starter-packs', { credentials: 'include' })
      .then(r => (r.ok ? r.json() : []))
      .then((data: StarterFeedPack[]) => {
        if (active && Array.isArray(data)) setStarterPacks(data)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setPacksLoading(false)
      })
    return () => {
      active = false
    }
  }, [open, sortMode, starterPacks.length])

  const handleInstallCatalog = async (
    payload: { domains?: string[]; feed_urls?: string[] },
    key: string,
    label: string,
  ) => {
    setInstallingKey(key)
    setImportMsg('')
    try {
      const res = await fetch('/api/feeds/starter-packs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      })
      if (res.ok) {
        const data = await res.json()
        const totalNew = (data.added ?? 0) + (data.reactivated ?? 0)
        setImportMsg(
          totalNew > 0
            ? `${totalNew} source${totalNew > 1 ? 's' : ''} ajoutée${totalNew > 1 ? 's' : ''} (${label})`
            : `Déjà abonné (${label})`,
        )
        onFeedsChange()
      } else {
        setImportMsg('Impossible d’ajouter ce pack.')
      }
    } catch {
      setImportMsg('Erreur réseau.')
    } finally {
      setInstallingKey(null)
    }
  }

  const categories = [...new Set(feeds.map(f => f.category))].sort()
  const brokenCount = useMemo(() => feeds.filter(f => (f.consecutive_failures ?? 0) > 0).length, [feeds])

  const sortedFlatFeeds = useMemo(() => {
    const copy = [...feeds]
    if (sortMode === 'roi') {
      copy.sort((a, b) => (b.avg_score ?? -1) - (a.avg_score ?? -1))
    } else if (sortMode === 'errors') {
      copy.sort((a, b) => (b.consecutive_failures ?? 0) - (a.consecutive_failures ?? 0))
    }
    return copy
  }, [feeds, sortMode])

  const handleSaveEdit = async (feedId: number) => {
    const resp = await fetch(`/api/feeds/${feedId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: editName.trim(), category: editCategory.trim() }),
    })
    if (resp.ok) onFeedsChange()
    setEditingId(null)
  }

  const handleAdd = async () => {
    if (!addUrl.trim()) return
    setAdding(true)
    setAddError('')
    try {
      const res = await fetch('/api/feeds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: addUrl.trim(),
          name: addName.trim() || addUrl.trim(),
          category: addCategory.trim() || 'General',
        }),
      })
      if (res.status === 409) {
        setAddError('Cette source existe déjà.')
      } else if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setAddError(data.detail || 'URL invalide ou inaccessible.')
      } else {
        setAddUrl('')
        setAddName('')
        setAddCategory('')
        onFeedsChange()
      }
    } catch {
      setAddError('Erreur réseau.')
    } finally {
      setAdding(false)
    }
  }

  const handleDelete = useCallback((id: number) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id)
      const t = setTimeout(() => setConfirmDeleteId(prev => prev === id ? null : prev), 3000)
      confirmTimers.current.set(id, t)
    } else {
      const t = confirmTimers.current.get(id)
      if (t) clearTimeout(t)
      confirmTimers.current.delete(id)
      setConfirmDeleteId(null)
      setDeletingId(id)
      fetch(`/api/feeds/${id}`, { method: 'DELETE' })
        .then(() => onFeedsChange())
        .finally(() => setDeletingId(null))
    }
  }, [confirmDeleteId, onFeedsChange])

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImporting(true)
    setImportMsg('')
    const formData = new FormData()
    formData.append('file', file)
    try {
      const res = await fetch('/api/feeds/opml', { method: 'POST', body: formData })
      if (res.ok) {
        const data = await res.json()
        setImportMsg(`${data.added} ajoutés, ${data.skipped} déjà présents`)
        onFeedsChange()
      } else {
        setImportMsg('Erreur lors de l\'import.')
      }
    } catch {
      setImportMsg('Erreur réseau.')
    } finally {
      setImporting(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 z-40 backdrop-blur-sm transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        style={{ background: 'var(--color-overlay)' }}
        onClick={onClose}
      />

      {/* Panel */}
      <div
        className={`
          fixed right-0 top-0 z-50 flex h-[100dvh] w-full max-w-sm flex-col
          border-l border-border-default bg-bg-surface shadow-2xl
          pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)]
          transition-transform duration-300 ease-out
          ${open ? 'translate-x-0' : 'translate-x-full'}
        `}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-border-subtle flex-shrink-0">
          <div className="flex items-center gap-2">
            <Rss className="w-4 h-4 text-accent-blue" />
            <span className="text-sm font-semibold text-text-primary">Sources</span>
            <span className="text-xs text-text-muted bg-bg-elevated px-1.5 py-0.5 rounded-full">
              {feeds.length}
            </span>
          </div>
          <div className="flex items-center gap-1">
            {/* Import OPML */}
            <label
              className="flex cursor-pointer items-center gap-1 rounded-md p-2 text-text-muted transition-colors hover:bg-bg-hover hover:text-text-primary touch:p-3"
              title="Importer OPML"
            >
              {importing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept=".opml,.xml"
                className="hidden"
                onChange={handleImport}
              />
            </label>
            {/* Export OPML */}
            <button
              onClick={() => exportOPML(feeds)}
              className="rounded-md p-2 text-text-muted transition-colors hover:bg-bg-hover hover:text-text-primary touch:p-3"
              title="Exporter OPML"
              aria-label="Exporter les sources en OPML"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onClose}
              aria-label="Fermer"
              className="rounded-md p-2 text-text-muted transition-colors hover:bg-bg-hover hover:text-text-primary touch:p-3"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Import message */}
        {importMsg && (
          <div className="flex items-center gap-2 px-4 py-2 bg-accent-blue/10 border-b border-accent-blue/20">
            <CheckCircle2 className="w-3.5 h-3.5 text-accent-blue flex-shrink-0" />
            <span className="text-xs text-accent-blue">{importMsg}</span>
          </div>
        )}

        {/* Sort / ROI / Catalog bar */}
        <div className="flex items-center gap-1 border-b border-border-subtle bg-bg-base/60 px-3 py-2">
          {([
            ['category', 'Catégories'],
            ['roi', 'Signal'],
            ['errors', brokenCount > 0 ? `Erreurs (${brokenCount})` : 'Santé'],
            ['catalog', 'Catalogue'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSortMode(key)}
              className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                sortMode === key
                  ? 'bg-accent-blue/15 text-accent-blue'
                  : 'text-text-muted hover:bg-bg-hover hover:text-text-primary'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Feed list or Curated Catalog */}
        <div className="flex-1 overflow-y-auto">
          {sortMode === 'catalog' ? (
            <div className="divide-y divide-border-subtle">
              {packsLoading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-xs text-text-muted">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Chargement du catalogue…
                </div>
              ) : (
                starterPacks.map(pack => {
                  const followedCount = pack.feeds.filter(f => existingFeedUrls.has(f.url)).length
                  const missingCount = pack.feeds.length - followedCount
                  const isExpanded = expandedDomain === pack.domain
                  const isInstallingPack = installingKey === `pack:${pack.domain}`

                  return (
                    <div key={pack.domain} className="bg-bg-surface">
                      <div className="flex items-start justify-between gap-3 px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setExpandedDomain(isExpanded ? null : pack.domain)}
                          className="min-w-0 flex-1 text-left group"
                        >
                          <div className="flex items-center gap-1.5">
                            <ChevronDown
                              className={`h-3.5 w-3.5 flex-shrink-0 text-text-muted transition-transform duration-150 ${
                                isExpanded ? 'rotate-0' : '-rotate-90'
                              }`}
                            />
                            <span className="truncate text-xs font-semibold text-text-primary group-hover:text-accent-blue transition-colors">
                              {pack.label}
                            </span>
                            <span className="font-mono text-[10px] tabular-nums text-text-muted">
                              {followedCount}/{pack.feeds.length}
                            </span>
                          </div>
                          <p className="mt-1 pl-5 text-[11px] leading-relaxed text-text-secondary">
                            {pack.description}
                          </p>
                        </button>
                        <button
                          type="button"
                          disabled={missingCount === 0 || isInstallingPack}
                          onClick={() => handleInstallCatalog({ domains: [pack.domain] }, `pack:${pack.domain}`, pack.label)}
                          className={`flex-shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            missingCount === 0
                              ? 'text-text-muted cursor-default'
                              : 'bg-text-primary text-bg-base hover:opacity-90 disabled:opacity-50'
                          }`}
                        >
                          {isInstallingPack ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : missingCount === 0 ? (
                            'Suivi'
                          ) : (
                            `+${missingCount}`
                          )}
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-border-subtle bg-bg-base/40 divide-y divide-border-subtle">
                          {pack.feeds.map(item => {
                            const subscribed = existingFeedUrls.has(item.url)
                            const isInstallingItem = installingKey === `url:${item.url}`
                            return (
                              <div
                                key={item.url}
                                className="flex items-center justify-between gap-2.5 pl-9 pr-4 py-2"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-xs text-text-primary">
                                    {item.name}
                                  </div>
                                  {item.note && (
                                    <div className="truncate text-[10px] text-text-muted mt-0.5">
                                      {item.note}
                                    </div>
                                  )}
                                </div>
                                {subscribed ? (
                                  <span className="flex-shrink-0 text-[10px] font-mono text-text-muted">
                                    Suivie
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isInstallingItem}
                                    onClick={() => handleInstallCatalog({ feed_urls: [item.url] }, `url:${item.url}`, item.name)}
                                    className="flex-shrink-0 rounded-md border border-border-default px-2 py-1 text-[10px] font-medium text-text-secondary transition-colors hover:border-text-secondary hover:text-text-primary disabled:opacity-50"
                                    aria-label={`Ajouter ${item.name}`}
                                  >
                                    {isInstallingItem ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                      'Ajouter'
                                    )}
                                  </button>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          ) : (
            (sortMode === 'category'
              ? categories.map(category => ({ key: category, title: category, list: feeds.filter(f => f.category === category) }))
              : [{ key: sortMode, title: sortMode === 'roi' ? 'Trié par score moyen IA' : 'Trié par erreurs récentes', list: sortedFlatFeeds }]
            ).map(group => (
            <div key={group.key}>
              <div className="px-4 py-1.5 bg-bg-elevated border-b border-border-subtle">
                <span className="text-[10px] font-semibold text-text-muted tracking-wider uppercase">
                  {group.title}
                </span>
              </div>
              {group.list.map(feed => {
                const healthy = isHealthy(feed)
                const hasError = (feed.consecutive_failures ?? 0) > 0
                const isConfirming = confirmDeleteId === feed.id
                const isDeleting = deletingId === feed.id
                const isEditing = editingId === feed.id
                const signalRatio =
                  feed.article_count && feed.article_count > 0 && feed.high_signal_count != null
                    ? Math.round((feed.high_signal_count / feed.article_count) * 100)
                    : null

                return (
                  <div
                    key={feed.id}
                    className="flex items-center gap-2.5 px-4 py-2.5 border-b border-border-subtle hover:bg-bg-hover transition-colors group"
                  >
                    {/* Health dot */}
                    <div
                      className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${hasError ? 'bg-accent-red' : healthy ? 'bg-accent-green' : 'bg-accent-yellow/70'}`}
                      title={hasError ? (feed.last_error || 'Erreur de fetch') : healthy ? 'Actif' : 'Aucun fetch récent'}
                    />

                    {isEditing ? (
                      <div className="flex flex-1 flex-col gap-1.5">
                        <input
                          type="text"
                          value={editName}
                          onChange={e => setEditName(e.target.value)}
                          className="rounded border border-border-default bg-bg-elevated px-2 py-1 text-xs text-text-primary outline-none focus:border-accent-blue/50"
                        />
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={editCategory}
                            onChange={e => setEditCategory(e.target.value)}
                            className="min-w-0 flex-1 rounded border border-border-default bg-bg-elevated px-2 py-1 text-xs text-text-primary outline-none focus:border-accent-blue/50"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(feed.id)}
                            className="rounded bg-accent-blue px-2 py-1 text-xs font-medium text-on-accent"
                            title="Enregistrer"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded px-1.5 py-1 text-xs text-text-muted hover:bg-bg-elevated"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (onSelectFeed) {
                                onSelectFeed(feed.id)
                                onClose()
                              }
                            }}
                            className="truncate text-left text-xs font-medium text-text-primary transition-colors hover:text-accent-blue"
                            title="Filtrer les articles de cette source"
                          >
                            {feed.name}
                          </button>
                          {feed.avg_score != null && (
                            <span
                              className={`flex-shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                                feed.avg_score >= 7
                                  ? 'bg-accent-green/15 text-accent-green'
                                  : feed.avg_score >= 5.5
                                  ? 'bg-accent-yellow/15 text-accent-yellow'
                                  : 'bg-accent-red/12 text-accent-red'
                              }`}
                              title={signalRatio != null ? `${signalRatio}% des articles ≥ 7` : 'Score IA moyen'}
                            >
                              {feed.avg_score.toFixed(1)}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                          {feed.article_count !== undefined && (
                            <span className="text-[10px] text-text-muted">
                              {feed.article_count} art.{feed.unread_count ? ` (${feed.unread_count} non lus)` : ''}
                            </span>
                          )}
                          {signalRatio !== null && feed.article_count! >= 3 && (
                            <span className="text-[10px] text-text-muted">
                              · {signalRatio}% signal
                            </span>
                          )}
                          {feed.last_fetched && !hasError && (
                            <span className="text-[10px] text-text-muted">
                              · {formatDistanceToNow(new Date(feed.last_fetched), { addSuffix: true, locale: fr })}
                            </span>
                          )}
                          {hasError && (
                            <span className="flex items-center gap-0.5 text-[10px] text-accent-red" title={feed.last_error || ''}>
                              <AlertCircle className="w-2.5 h-2.5 flex-shrink-0" />
                              {feed.last_error?.slice(0, 36) || `Échec (${feed.consecutive_failures}×)`}
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Edit & Delete buttons */}
                    {!isEditing && (
                      <div className="flex items-center gap-0.5 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(feed.id)
                            setEditName(feed.name)
                            setEditCategory(feed.category)
                          }}
                          className="rounded-md p-1.5 text-text-muted transition-all hover:bg-bg-elevated hover:text-text-primary can-hover:opacity-0 group-hover:opacity-100"
                          title="Modifier"
                          aria-label={`Modifier ${feed.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(feed.id)}
                          disabled={isDeleting}
                          className={`
                            flex items-center gap-1 rounded-md transition-all duration-150 text-[11px] font-medium flex-shrink-0
                            ${isConfirming
                              ? 'bg-accent-red/12 px-2.5 py-1.5 text-accent-red ring-1 ring-accent-red/40 hover:bg-accent-red/20'
                              : 'p-1.5 text-text-muted hover:bg-bg-elevated hover:text-accent-red focus-visible:opacity-100 can-hover:opacity-0 group-hover:opacity-100'
                            }
                          `}
                          title={isConfirming ? 'Confirmer la suppression' : 'Supprimer'}
                          aria-label={isConfirming ? `Confirmer la suppression de ${feed.name}` : `Supprimer ${feed.name}`}
                        >
                          {isDeleting ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5 flex-shrink-0" />
                          )}
                          {isConfirming && <span>Supprimer ?</span>}
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          ))
          )}
        </div>

        {/* Add feed form */}
        <div className="flex-shrink-0 border-t border-border-default bg-bg-surface px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
          <p className="text-[10px] font-semibold text-text-muted uppercase tracking-wider mb-2.5">
            Ajouter une source (auto-détection RSS)
          </p>
          <div className="space-y-2">
            <input
              type="url"
              value={addUrl}
              onChange={e => setAddUrl(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleAdd()}
              placeholder="https://blog.exemple.com ou URL du flux…"
              className="w-full bg-bg-elevated border border-border-default rounded-lg px-3 py-2 text-xs text-text-primary placeholder-text-muted outline-none focus:border-accent-blue/50 focus:ring-1 focus:ring-accent-blue/20 transition-all"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={addName}
                onChange={e => setAddName(e.target.value)}
                placeholder="Nom (optionnel)"
                className="flex-1 bg-bg-elevated border border-border-default rounded-lg px-3 py-2 text-xs text-text-primary placeholder-text-muted outline-none focus:border-accent-blue/50 focus:ring-1 focus:ring-accent-blue/20 transition-all"
              />
              <select
                value={addCategory}
                onChange={e => setAddCategory(e.target.value)}
                className="flex-1 bg-bg-elevated border border-border-default rounded-lg px-2 py-2 text-xs text-text-primary outline-none focus:border-accent-blue/50 focus:ring-1 focus:ring-accent-blue/20 transition-all"
              >
                <option value="">Catégorie</option>
                {categories.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
                <option value="General">General</option>
              </select>
            </div>
            {addError && (
              <p className="text-[11px] text-accent-red flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                {addError}
              </p>
            )}
            <button
              onClick={handleAdd}
              disabled={adding || !addUrl.trim()}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-accent-blue text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {adding ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              Ajouter
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
