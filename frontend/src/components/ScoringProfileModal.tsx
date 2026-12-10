import { useEffect, useState } from 'react'
import { Check, Loader2, Plus, X } from 'lucide-react'
import type { ReadingDepth, ScoringProfile } from '../types'
import { INTEREST_DOMAINS, READING_DEPTH_OPTIONS } from '../profileCatalog'

interface ScoringProfileModalProps {
  open: boolean
  onClose: () => void
  onSaved?: (profile: ScoringProfile) => void
  onOpenWizard?: () => void
}

type ModalTab = 'profile' | 'topics' | 'filters'

const TABS: Array<{ id: ModalTab; label: string }> = [
  { id: 'profile', label: 'Profil' },
  { id: 'topics', label: 'Thèmes' },
  { id: 'filters', label: 'Filtres' },
]

export function ScoringProfileModal({
  open,
  onClose,
  onSaved,
  onOpenWizard,
}: ScoringProfileModalProps) {
  const [tab, setTab] = useState<ModalTab>('profile')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const [readerName, setReaderName] = useState('')
  const [readerRole, setReaderRole] = useState('')
  const [readingDepth, setReadingDepth] = useState<ReadingDepth>('balanced')
  const [preferredLanguage, setPreferredLanguage] = useState('français')
  const [selectedDomains, setSelectedDomains] = useState<string[]>([])
  const [highText, setHighText] = useState('')
  const [lowText, setLowText] = useState('')
  const [boostKeywords, setBoostKeywords] = useState<string[]>([])
  const [muteKeywords, setMuteKeywords] = useState<string[]>([])
  const [boostInput, setBoostInput] = useState('')
  const [muteInput, setMuteInput] = useState('')
  const [instructions, setInstructions] = useState('')

  useEffect(() => {
    if (!open) return
    setTab('profile')
    setLoading(true)
    setSaved(false)
    fetch('/api/settings/scoring-profile', { credentials: 'include' })
      .then(r => (r.ok ? r.json() : null))
      .then((p: ScoringProfile | null) => {
        if (!p) return
        setReaderName(p.reader_name || '')
        setReaderRole(p.reader_role || '')
        setReadingDepth(p.reading_depth || 'balanced')
        setPreferredLanguage(p.preferred_language || 'français')
        setSelectedDomains(p.selected_domains || [])
        setHighText((p.high_value_topics || []).join('\n'))
        setLowText((p.low_value_topics || []).join('\n'))
        setBoostKeywords(p.boost_keywords || [])
        setMuteKeywords(p.mute_keywords || [])
        setInstructions(p.custom_instructions || '')
      })
      .finally(() => setLoading(false))
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const addChip = (value: string, list: string[], setter: (v: string[]) => void, clear: () => void) => {
    const clean = value.trim().toLowerCase()
    if (!clean || list.includes(clean)) {
      clear()
      return
    }
    setter([...list, clean])
    clear()
  }

  const toggleDomain = (domainId: string) => {
    setSelectedDomains(prev =>
      prev.includes(domainId) ? prev.filter(id => id !== domainId) : [...prev, domainId],
    )
  }

  const handleSave = async () => {
    setSaving(true)
    const payload: ScoringProfile = {
      configured: true,
      reader_name: readerName.trim(),
      reader_role: readerRole.trim(),
      selected_domains: selectedDomains,
      reading_depth: readingDepth,
      preferred_language: preferredLanguage,
      high_value_topics: highText.split('\n').map(s => s.trim()).filter(Boolean),
      low_value_topics: lowText.split('\n').map(s => s.trim()).filter(Boolean),
      boost_keywords: boostKeywords,
      mute_keywords: muteKeywords,
      custom_instructions: instructions.trim(),
    }
    try {
      const resp = await fetch('/api/settings/scoring-profile', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (resp.ok) {
        const updated: ScoringProfile = await resp.json()
        onSaved?.(updated)
        setSaved(true)
        setTimeout(() => setSaved(false), 2200)
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="animate-fade-in fixed inset-0 z-[70] flex items-center justify-center p-4"
      style={{ background: 'var(--color-overlay)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Profil de lecture"
        className="animate-pop-in flex max-h-[86dvh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-border-default bg-bg-surface shadow-elevated"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 pb-3 pt-4">
          <div>
            <h2 className="text-sm font-semibold text-text-primary">Profil de lecture</h2>
            <p className="mt-0.5 text-xs text-text-muted">
              Appliqué aux prochains scores et briefings.
            </p>
          </div>
          <div className="flex items-center gap-1">
            {onOpenWizard && (
              <button
                type="button"
                onClick={() => {
                  onClose()
                  onOpenWizard()
                }}
                className="rounded-md px-2.5 py-1.5 text-xs text-text-muted transition-colors hover:bg-bg-hover hover:text-text-primary"
              >
                Assistant guidé
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="flex h-7 w-7 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-bg-hover hover:text-text-primary"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Minimal underline tab bar */}
        <div
          role="tablist"
          aria-label="Sections du profil"
          className="flex gap-5 border-b border-border-subtle px-5"
        >
          {TABS.map(t => {
            const active = tab === t.id
            return (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`relative pb-2.5 pt-1 text-xs font-medium transition-colors ${
                  active ? 'text-text-primary' : 'text-text-muted hover:text-text-secondary'
                }`}
              >
                {t.label}
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-[1.5px] bg-text-primary" />
                )}
              </button>
            )
          })}
        </div>

        {/* Body */}
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-4 w-4 animate-spin text-text-muted" />
          </div>
        ) : (
          <div className="scroll-pane flex-1 p-5">
            {tab === 'profile' && (
              <div className="space-y-5">
                <div className="grid gap-3.5 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <div>
                    <label htmlFor="sp-name" className="mb-1.5 block text-xs font-medium text-text-secondary">
                      Prénom
                    </label>
                    <input
                      id="sp-name"
                      type="text"
                      value={readerName}
                      onChange={e => setReaderName(e.target.value)}
                      placeholder="Alex"
                      className="h-9 w-full rounded-md border border-border-default bg-bg-base px-3 text-sm text-text-primary placeholder-text-muted outline-none focus:border-text-secondary"
                    />
                  </div>
                  <div>
                    <label htmlFor="sp-lang" className="mb-1.5 block text-xs font-medium text-text-secondary">
                      Langue
                    </label>
                    <select
                      id="sp-lang"
                      value={preferredLanguage}
                      onChange={e => setPreferredLanguage(e.target.value)}
                      className="h-9 w-full rounded-md border border-border-default bg-bg-base px-3 text-sm text-text-primary outline-none focus:border-text-secondary sm:w-32"
                    >
                      <option value="français">Français</option>
                      <option value="English">English</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="sp-role" className="mb-1.5 block text-xs font-medium text-text-secondary">
                    Rôle ou contexte
                  </label>
                  <input
                    id="sp-role"
                    type="text"
                    value={readerRole}
                    onChange={e => setReaderRole(e.target.value)}
                    placeholder="Ex : Product Designer, Staff Engineer…"
                    className="h-9 w-full rounded-md border border-border-default bg-bg-base px-3 text-sm text-text-primary placeholder-text-muted outline-none focus:border-text-secondary"
                  />
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-medium text-text-secondary">
                    Profondeur de lecture
                  </span>
                  <div className="overflow-hidden rounded-lg border border-border-subtle bg-bg-base divide-y divide-border-subtle">
                    {READING_DEPTH_OPTIONS.map(opt => {
                      const active = readingDepth === opt.value
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setReadingDepth(opt.value)}
                          className={`flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors ${
                            active ? 'bg-bg-elevated/70' : 'hover:bg-bg-hover/40'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-medium text-text-primary">{opt.label}</span>
                            <span className="ml-2 text-xs text-text-muted">{opt.tagline}</span>
                          </div>
                          <Check
                            className={`h-3.5 w-3.5 flex-shrink-0 transition-opacity ${
                              active ? 'text-text-primary opacity-100' : 'opacity-0'
                            }`}
                            strokeWidth={2.5}
                          />
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}

            {tab === 'topics' && (
              <div className="space-y-5">
                <div>
                  <span className="mb-2 block text-xs font-medium text-text-secondary">
                    Thèmes actifs
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {INTEREST_DOMAINS.map(d => {
                      const active = selectedDomains.includes(d.id)
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => toggleDomain(d.id)}
                          className={`rounded-md px-2.5 py-1 text-xs transition-colors ${
                            active
                              ? 'bg-text-primary text-bg-base'
                              : 'bg-bg-base text-text-muted hover:bg-bg-elevated hover:text-text-primary'
                          }`}
                        >
                          {d.shortLabel}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div>
                  <label htmlFor="sp-high" className="mb-1.5 block text-xs font-medium text-text-secondary">
                    Sujets prioritaires <span className="font-normal text-text-muted">(un par ligne)</span>
                  </label>
                  <textarea
                    id="sp-high"
                    rows={5}
                    value={highText}
                    onChange={e => setHighText(e.target.value)}
                    placeholder="Architecture logicielle, design produit, IA appliquée…"
                    className="w-full rounded-md border border-border-default bg-bg-base px-3 py-2 text-xs leading-relaxed text-text-primary placeholder-text-muted outline-none focus:border-text-secondary"
                  />
                </div>

                <div>
                  <label htmlFor="sp-instructions" className="mb-1.5 block text-xs font-medium text-text-secondary">
                    Note libre pour l’IA
                  </label>
                  <textarea
                    id="sp-instructions"
                    rows={2}
                    value={instructions}
                    onChange={e => setInstructions(e.target.value)}
                    placeholder="Ex : Privilégie les études de cas chiffrées et les analyses longues."
                    className="w-full rounded-md border border-border-default bg-bg-base px-3 py-2 text-xs leading-relaxed text-text-primary placeholder-text-muted outline-none focus:border-text-secondary"
                  />
                </div>
              </div>
            )}

            {tab === 'filters' && (
              <div className="space-y-5">
                <div>
                  <label htmlFor="sp-low" className="mb-1.5 block text-xs font-medium text-text-secondary">
                    Sujets à écarter <span className="font-normal text-text-muted">(un par ligne)</span>
                  </label>
                  <textarea
                    id="sp-low"
                    rows={3}
                    value={lowText}
                    onChange={e => setLowText(e.target.value)}
                    placeholder="Communiqués marketing, listicles superficiels, clickbait…"
                    className="w-full rounded-md border border-border-default bg-bg-base px-3 py-2 text-xs leading-relaxed text-text-primary placeholder-text-muted outline-none focus:border-text-secondary"
                  />
                </div>

                {/* Boost keywords */}
                <div>
                  <div className="mb-1.5 flex items-baseline justify-between">
                    <label htmlFor="sp-boost" className="text-xs font-medium text-text-secondary">
                      Mots-clés prioritaires
                    </label>
                    <span className="font-mono text-[11px] text-accent-green">+1.2 pts</span>
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      id="sp-boost"
                      type="text"
                      value={boostInput}
                      onChange={e => setBoostInput(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && addChip(boostInput, boostKeywords, setBoostKeywords, () => setBoostInput(''))}
                      placeholder="rust, design-systems, evals…"
                      className="h-9 min-w-0 flex-1 rounded-md border border-border-default bg-bg-base px-3 text-xs text-text-primary placeholder-text-muted outline-none focus:border-text-secondary"
                    />
                    <button
                      type="button"
                      onClick={() => addChip(boostInput, boostKeywords, setBoostKeywords, () => setBoostInput(''))}
                      disabled={!boostInput.trim()}
                      aria-label="Ajouter mot-clé boost"
                      className="flex h-9 w-9 items-center justify-center rounded-md border border-border-default bg-bg-base text-text-secondary hover:bg-bg-elevated hover:text-text-primary disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {boostKeywords.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {boostKeywords.map(kw => (
                        <span
                          key={kw}
                          className="inline-flex items-center gap-1 rounded-md border border-accent-green/30 bg-accent-green/10 px-2 py-0.5 font-mono text-[11px] text-accent-green"
                        >
                          +{kw}
                          <button type="button" onClick={() => setBoostKeywords(boostKeywords.filter(x => x !== kw))}>
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Mute keywords */}
                <div>
                  <div className="mb-1.5 flex items-baseline justify-between">
                    <label htmlFor="sp-mute" className="text-xs font-medium text-text-secondary">
                      Mots-clés à masquer
                    </label>
                    <span className="font-mono text-[11px] text-accent-red">max 2.5</span>
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      id="sp-mute"
                      type="text"
                      value={muteInput}
                      onChange={e => setMuteInput(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && addChip(muteInput, muteKeywords, setMuteKeywords, () => setMuteInput(''))}
                      placeholder="webinar, sponsored, clickbait…"
                      className="h-9 min-w-0 flex-1 rounded-md border border-border-default bg-bg-base px-3 text-xs text-text-primary placeholder-text-muted outline-none focus:border-text-secondary"
                    />
                    <button
                      type="button"
                      onClick={() => addChip(muteInput, muteKeywords, setMuteKeywords, () => setMuteInput(''))}
                      disabled={!muteInput.trim()}
                      aria-label="Ajouter mot-clé mute"
                      className="flex h-9 w-9 items-center justify-center rounded-md border border-border-default bg-bg-base text-text-secondary hover:bg-bg-elevated hover:text-text-primary disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {muteKeywords.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {muteKeywords.map(kw => (
                        <span
                          key={kw}
                          className="inline-flex items-center gap-1 rounded-md border border-accent-red/30 bg-accent-red/10 px-2 py-0.5 font-mono text-[11px] text-accent-red"
                        >
                          −{kw}
                          <button type="button" onClick={() => setMuteKeywords(muteKeywords.filter(x => x !== kw))}>
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-border-subtle px-5 py-3">
          <span className="text-xs text-accent-green">
            {saved && (
              <span className="inline-flex items-center gap-1">
                <Check className="h-3.5 w-3.5" />
                Profil enregistré
              </span>
            )}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-3 py-1.5 text-xs text-text-muted transition-colors hover:bg-bg-hover hover:text-text-primary"
            >
              Fermer
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || loading}
              className="inline-flex items-center gap-1.5 rounded-md bg-text-primary px-3.5 py-1.5 text-xs font-medium text-bg-base transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Enregistrer
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
