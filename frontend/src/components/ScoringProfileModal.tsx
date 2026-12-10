import { useEffect, useState } from 'react'
import { Check, Loader2, Plus, SlidersHorizontal, X } from 'lucide-react'
import type { ScoringProfile } from '../types'

interface ScoringProfileModalProps {
  open: boolean
  onClose: () => void
}

export function ScoringProfileModal({ open, onClose }: ScoringProfileModalProps) {
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [highText, setHighText] = useState('')
  const [lowText, setLowText] = useState('')
  const [boostKeywords, setBoostKeywords] = useState<string[]>([])
  const [muteKeywords, setMuteKeywords] = useState<string[]>([])
  const [boostInput, setBoostInput] = useState('')
  const [muteInput, setMuteInput] = useState('')
  const [instructions, setInstructions] = useState('')

  useEffect(() => {
    if (!open) return
    setLoading(true)
    setSaved(false)
    fetch('/api/settings/scoring-profile', { credentials: 'include' })
      .then(r => (r.ok ? r.json() : null))
      .then((p: ScoringProfile | null) => {
        if (!p) return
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
    if (!clean || list.includes(clean)) { clear(); return }
    setter([...list, clean])
    clear()
  }

  const handleSave = async () => {
    setSaving(true)
    const payload: ScoringProfile = {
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
        setSaved(true)
        setTimeout(() => setSaved(false), 2000)
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="animate-fade-in fixed inset-0 z-[70] flex items-center justify-center p-4 backdrop-blur-sm"
      style={{ background: 'var(--color-overlay)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Profil IA & Règles de scoring"
        className="animate-pop-in flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border-default bg-bg-surface shadow-elevated"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-4 w-4 text-accent-blue" />
            <div>
              <h2 className="text-sm font-semibold text-text-primary">Profil IA & Règles de scoring</h2>
              <p className="text-[11px] text-text-muted">Appliqué immédiatement aux prochains articles et re-scorings</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-md p-1.5 text-text-muted hover:bg-bg-hover hover:text-text-primary">
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-5 w-5 animate-spin text-text-muted" />
          </div>
        ) : (
          <div className="scroll-pane flex-1 space-y-5 p-5">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-text-primary">
                Sujets prioritaires (un par ligne)
              </label>
              <textarea
                rows={5}
                value={highText}
                onChange={e => setHighText(e.target.value)}
                className="w-full rounded-lg border border-border-default bg-bg-elevated px-3 py-2 text-xs leading-relaxed text-text-primary outline-none focus:border-accent-blue/50"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-text-primary">
                Sujets faible valeur / bruit (un par ligne)
              </label>
              <textarea
                rows={3}
                value={lowText}
                onChange={e => setLowText(e.target.value)}
                className="w-full rounded-lg border border-border-default bg-bg-elevated px-3 py-2 text-xs leading-relaxed text-text-primary outline-none focus:border-accent-blue/50"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {/* Boost keywords */}
              <div className="rounded-xl border border-border-subtle bg-bg-base/60 p-3.5">
                <p className="text-xs font-semibold text-accent-green">Mots-clés Boost (+1.2 pts)</p>
                <p className="mb-2 mt-0.5 text-[11px] text-text-muted">Augmente automatiquement le score si détecté</p>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={boostInput}
                    onChange={e => setBoostInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && addChip(boostInput, boostKeywords, setBoostKeywords, () => setBoostInput(''))}
                    placeholder="ex: cilium, cve, postmortem"
                    className="min-w-0 flex-1 rounded-md border border-border-default bg-bg-elevated px-2.5 py-1.5 text-xs text-text-primary outline-none focus:border-accent-green/50"
                  />
                  <button
                    type="button"
                    onClick={() => addChip(boostInput, boostKeywords, setBoostKeywords, () => setBoostInput(''))}
                    className="flex h-8 w-8 items-center justify-center rounded-md bg-accent-green/15 text-accent-green hover:bg-accent-green/25"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {boostKeywords.map(kw => (
                    <span key={kw} className="inline-flex items-center gap-1 rounded-full border border-accent-green/30 bg-accent-green/10 px-2 py-0.5 text-[11px] text-accent-green">
                      {kw}
                      <button type="button" onClick={() => setBoostKeywords(boostKeywords.filter(x => x !== kw))}>
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Mute keywords */}
              <div className="rounded-xl border border-border-subtle bg-bg-base/60 p-3.5">
                <p className="text-xs font-semibold text-accent-red">Mots-clés Mute (plafond 2.5)</p>
                <p className="mb-2 mt-0.5 text-[11px] text-text-muted">Plafonne le score si présent dans le titre ou tags</p>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={muteInput}
                    onChange={e => setMuteInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && addChip(muteInput, muteKeywords, setMuteKeywords, () => setMuteInput(''))}
                    placeholder="ex: webinar, sponsored, crypto"
                    className="min-w-0 flex-1 rounded-md border border-border-default bg-bg-elevated px-2.5 py-1.5 text-xs text-text-primary outline-none focus:border-accent-red/50"
                  />
                  <button
                    type="button"
                    onClick={() => addChip(muteInput, muteKeywords, setMuteKeywords, () => setMuteInput(''))}
                    className="flex h-8 w-8 items-center justify-center rounded-md bg-accent-red/15 text-accent-red hover:bg-accent-red/25"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {muteKeywords.map(kw => (
                    <span key={kw} className="inline-flex items-center gap-1 rounded-full border border-accent-red/30 bg-accent-red/10 px-2 py-0.5 text-[11px] text-accent-red">
                      {kw}
                      <button type="button" onClick={() => setMuteKeywords(muteKeywords.filter(x => x !== kw))}>
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-text-primary">
                Instructions libres (optionnel)
              </label>
              <textarea
                rows={2}
                value={instructions}
                onChange={e => setInstructions(e.target.value)}
                placeholder="Ex : En ce moment je travaille sur une migration Cilium BGP et l'observabilité vLLM."
                className="w-full rounded-lg border border-border-default bg-bg-elevated px-3 py-2 text-xs text-text-primary placeholder-text-muted outline-none focus:border-accent-blue/50"
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-border-subtle px-5 py-3">
          <span className="text-xs text-accent-green">
            {saved && (
              <span className="inline-flex items-center gap-1">
                <Check className="h-3.5 w-3.5" />
                Profil enregistré et cache scorer invalidé
              </span>
            )}
          </span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded-lg px-3.5 py-2 text-xs font-medium text-text-muted hover:bg-bg-hover">
              Fermer
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent-blue px-4 py-2 text-xs font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-50"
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
