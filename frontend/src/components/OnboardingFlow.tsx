import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Loader2,
  Moon,
  Plus,
  Sun,
  X,
} from 'lucide-react'
import type {
  OnboardingCompletePayload,
  OnboardingCompleteResult,
  ReadingDepth,
  ScoringProfile,
  StarterFeedPack,
} from '../types'
import type { Theme } from '../theme'
import {
  DOMAIN_BY_ID,
  INTEREST_DOMAINS,
  NOISE_PRESETS,
  READING_DEPTH_OPTIONS,
  ROLE_PRESETS,
} from '../profileCatalog'

interface OnboardingFlowProps {
  initialProfile?: ScoringProfile | null
  mode?: 'first-run' | 'recalibrate'
  existingFeedsCount?: number
  theme: Theme
  onToggleTheme: () => void
  onComplete: (result: OnboardingCompleteResult) => void
  onCancel?: () => void
}

const STEP_LABELS = ['Profil', 'Thèmes', 'Filtres', 'Sources'] as const

const DEFAULT_NOISE_VALUES = [
  NOISE_PRESETS[1].value,
  NOISE_PRESETS[3].value,
]

const ALL_DOMAIN_DEFAULT_TOPICS = new Set(
  INTEREST_DOMAINS.flatMap(d => d.topics),
)

export function OnboardingFlow({
  initialProfile,
  mode = 'first-run',
  existingFeedsCount = 0,
  theme,
  onToggleTheme,
  onComplete,
  onCancel,
}: OnboardingFlowProps) {
  const isFirstRun = mode === 'first-run'
  const nameInputRef = useRef<HTMLInputElement>(null)

  const [step, setStep] = useState(0)
  const [readerName, setReaderName] = useState(initialProfile?.reader_name ?? '')
  const [readerRole, setReaderRole] = useState(initialProfile?.reader_role ?? '')
  const [readingDepth, setReadingDepth] = useState<ReadingDepth>(initialProfile?.reading_depth ?? 'balanced')
  const [preferredLanguage, setPreferredLanguage] = useState(initialProfile?.preferred_language ?? 'français')

  const [selectedDomains, setSelectedDomains] = useState<string[]>(initialProfile?.selected_domains ?? [])
  const [highTopics, setHighTopics] = useState<string[]>(initialProfile?.high_value_topics ?? [])
  const [customTopicInput, setCustomTopicInput] = useState('')
  const [showDerivedTopics, setShowDerivedTopics] = useState(false)

  const [lowTopics, setLowTopics] = useState<string[]>(() => {
    if (initialProfile?.configured && initialProfile.low_value_topics.length > 0) {
      return initialProfile.low_value_topics
    }
    return isFirstRun ? [...DEFAULT_NOISE_VALUES] : (initialProfile?.low_value_topics ?? [])
  })
  const [customNoiseInput, setCustomNoiseInput] = useState('')
  const [boostKeywords, setBoostKeywords] = useState<string[]>(initialProfile?.boost_keywords ?? [])
  const [muteKeywords, setMuteKeywords] = useState<string[]>(initialProfile?.mute_keywords ?? [])
  const [boostInput, setBoostInput] = useState('')
  const [muteInput, setMuteInput] = useState('')
  const [customInstructions, setCustomInstructions] = useState(initialProfile?.custom_instructions ?? '')
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(() =>
    Boolean(
      (initialProfile?.boost_keywords?.length ?? 0) > 0 ||
      (initialProfile?.mute_keywords?.length ?? 0) > 0 ||
      initialProfile?.custom_instructions?.trim(),
    ),
  )

  const [starterPacks, setStarterPacks] = useState<StarterFeedPack[]>([])
  const [packsLoading, setPacksLoading] = useState(true)
  const [selectedFeedDomains, setSelectedFeedDomains] = useState<string[]>(initialProfile?.selected_domains ?? [])
  const [feedSelectionTouched, setFeedSelectionTouched] = useState(false)
  const [replaceExistingFeeds, setReplaceExistingFeeds] = useState(false)
  const [rescoreRecent, setRescoreRecent] = useState(!isFirstRun)

  const [submitting, setSubmitting] = useState(false)
  const [skipping, setSkipping] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [completedResult, setCompletedResult] = useState<OnboardingCompleteResult | null>(null)

  useEffect(() => {
    if (step === 0 && isFirstRun) {
      nameInputRef.current?.focus()
    }
  }, [step, isFirstRun])

  useEffect(() => {
    if (isFirstRun || !onCancel) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isFirstRun, onCancel])

  useEffect(() => {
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
  }, [])

  // Keep Step 4 feed packs synced with Step 2 domains until customized manually
  useEffect(() => {
    if (!feedSelectionTouched) {
      setSelectedFeedDomains(selectedDomains)
    }
  }, [selectedDomains, feedSelectionTouched])

  const toggleDomain = (domainId: string) => {
    const domain = DOMAIN_BY_ID[domainId]
    if (!domain) return
    const exists = selectedDomains.includes(domainId)
    if (exists) {
      setSelectedDomains(prev => prev.filter(id => id !== domainId))
      setHighTopics(prev => prev.filter(t => !domain.topics.includes(t)))
    } else {
      setSelectedDomains(prev => [...prev, domainId])
      setHighTopics(prev => {
        const next = [...prev]
        for (const t of domain.topics) {
          if (!next.includes(t)) next.push(t)
        }
        return next
      })
    }
  }

  const removeTopic = (topic: string) => {
    setHighTopics(prev => prev.filter(t => t !== topic))
  }

  const addCustomTopic = () => {
    const clean = customTopicInput.trim()
    if (!clean) return
    if (!highTopics.includes(clean)) {
      setHighTopics(prev => [...prev, clean])
    }
    setCustomTopicInput('')
  }

  const toggleNoisePreset = (value: string) => {
    setLowTopics(prev => (prev.includes(value) ? prev.filter(v => v !== value) : [...prev, value]))
  }

  const addCustomNoise = () => {
    const clean = customNoiseInput.trim()
    if (!clean) return
    if (!lowTopics.includes(clean)) {
      setLowTopics(prev => [...prev, clean])
    }
    setCustomNoiseInput('')
  }

  const addKeyword = (
    raw: string,
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    clear?: () => void,
  ) => {
    const pieces = raw
      .split(',')
      .map(s => s.trim().toLowerCase())
      .filter(Boolean)
    if (pieces.length === 0) {
      clear?.()
      return
    }
    const next = [...list]
    for (const kw of pieces) {
      if (!next.includes(kw) && next.length < 40) next.push(kw)
    }
    setter(next)
    clear?.()
  }

  const toggleFeedDomain = (domainId: string) => {
    setFeedSelectionTouched(true)
    setSelectedFeedDomains(prev =>
      prev.includes(domainId) ? prev.filter(id => id !== domainId) : [...prev, domainId],
    )
  }

  const customTopics = useMemo(
    () => highTopics.filter(t => !ALL_DOMAIN_DEFAULT_TOPICS.has(t)),
    [highTopics],
  )
  const derivedTopics = useMemo(
    () => highTopics.filter(t => ALL_DOMAIN_DEFAULT_TOPICS.has(t)),
    [highTopics],
  )

  const customNoiseItems = useMemo(
    () => lowTopics.filter(t => !NOISE_PRESETS.some(p => p.value === t)),
    [lowTopics],
  )

  const suggestedBoosts = useMemo(() => {
    const out: string[] = []
    const domains = selectedDomains.length > 0
      ? selectedDomains.map(id => DOMAIN_BY_ID[id]).filter(Boolean)
      : INTEREST_DOMAINS.slice(0, 2)
    for (const d of domains) {
      for (const kw of d.suggestedBoosts) {
        if (!out.includes(kw) && !boostKeywords.includes(kw)) out.push(kw)
      }
    }
    return out.slice(0, 5)
  }, [selectedDomains, boostKeywords])

  const suggestedMutes = useMemo(() => {
    const out: string[] = []
    for (const preset of NOISE_PRESETS) {
      for (const kw of preset.suggestedMutes) {
        if (!out.includes(kw) && !muteKeywords.includes(kw)) out.push(kw)
      }
    }
    return out.slice(0, 5)
  }, [muteKeywords])

  const selectedFeedsTotal = useMemo(() => {
    const urls = new Set<string>()
    for (const pack of starterPacks) {
      if (selectedFeedDomains.includes(pack.domain)) {
        for (const f of pack.feeds) urls.add(f.url)
      }
    }
    return urls.size
  }, [starterPacks, selectedFeedDomains])

  const advancedRulesCount =
    boostKeywords.length +
    muteKeywords.length +
    customNoiseItems.length +
    (customInstructions.trim() ? 1 : 0)

  const submitOnboarding = async (skipMode = false) => {
    setError(null)
    if (skipMode) setSkipping(true)
    else setSubmitting(true)

    const payload: OnboardingCompletePayload = {
      configured: true,
      reader_name: readerName.trim(),
      reader_role: readerRole.trim(),
      selected_domains: selectedDomains,
      reading_depth: readingDepth,
      preferred_language: preferredLanguage,
      high_value_topics: highTopics,
      low_value_topics: lowTopics,
      boost_keywords: boostKeywords,
      mute_keywords: muteKeywords,
      custom_instructions: customInstructions.trim(),
      starter_feed_domains: selectedFeedDomains,
      replace_existing_feeds: skipMode ? false : replaceExistingFeeds,
      rescore_recent: skipMode ? false : rescoreRecent,
    }

    try {
      const resp = await fetch('/api/settings/onboarding/complete', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!resp.ok) {
        const body = await resp.json().catch(() => ({}))
        throw new Error(body.detail || 'Impossible d’enregistrer ton profil.')
      }
      const result: OnboardingCompleteResult = await resp.json()
      if (skipMode) {
        onComplete(result)
      } else {
        setCompletedResult(result)
        setTimeout(() => onComplete(result), 700)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur réseau inattendue.')
    } finally {
      setSubmitting(false)
      setSkipping(false)
    }
  }

  // Quiet completion transition
  if (completedResult) {
    const displayName = completedResult.profile.reader_name.trim()
    const details: string[] = []
    if (completedResult.feeds_added > 0) {
      details.push(`${completedResult.feeds_added} sources ajoutées`)
    }
    if (completedResult.articles_requeued > 0) {
      details.push(`${completedResult.articles_requeued} articles en cours de re-scoring`)
    }
    return (
      <div className="flex min-h-[100dvh] w-full items-center justify-center bg-bg-base px-6">
        <div className="onboarding-step-enter flex max-w-sm flex-col items-center text-center">
          <div className="mb-5 flex h-10 w-10 items-center justify-center rounded-full border border-border-default bg-bg-surface text-text-primary">
            <Check className="h-4 w-4" strokeWidth={2.25} />
          </div>
          <h1 className="font-serif text-2xl font-medium tracking-tight text-text-primary">
            {displayName ? `C’est prêt, ${displayName}.` : 'Ton espace est prêt.'}
          </h1>
          <p className="mt-2 text-sm text-text-muted">
            {details.length > 0
              ? details.join(' · ')
              : 'Tes préférences de lecture sont actives.'}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-[100dvh] w-full flex-col bg-bg-base text-text-primary pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
      {/* Quiet top bar aligned with the centered column */}
      <header className="mx-auto flex h-14 w-full max-w-[560px] flex-shrink-0 items-center justify-between px-5 sm:px-6">
        <div className="flex items-center gap-2 text-[13px] text-text-muted">
          <span className="font-medium text-text-secondary">MakhalReader</span>
          <span aria-hidden className="text-border-default">·</span>
          <span className="font-mono text-xs tabular-nums">
            {step + 1} / {STEP_LABELS.length}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleTheme}
            title={theme === 'light' ? 'Mode sombre' : 'Mode clair'}
            aria-label={theme === 'light' ? 'Passer en mode sombre' : 'Passer en mode clair'}
            className="flex h-8 w-8 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-bg-hover hover:text-text-primary"
          >
            {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          </button>

          {isFirstRun ? (
            <button
              type="button"
              onClick={() => submitOnboarding(true)}
              disabled={skipping || submitting}
              className="rounded-md px-2.5 py-1.5 text-xs text-text-muted transition-colors hover:bg-bg-hover hover:text-text-primary disabled:opacity-50"
            >
              {skipping ? 'Ouverture…' : 'Passer'}
            </button>
          ) : (
            onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="rounded-md px-2.5 py-1.5 text-xs text-text-muted transition-colors hover:bg-bg-hover hover:text-text-primary"
              >
                Fermer
              </button>
            )
          )}
        </div>
      </header>

      {/* Single centered focus column */}
      <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col px-5 pb-12 pt-4 sm:px-6 sm:pt-8">
        {/* Hairline 4-segment progress indicator */}
        <nav aria-label="Étapes" className="mb-8 grid grid-cols-4 gap-2">
          {STEP_LABELS.map((label, idx) => {
            const reached = idx <= step
            const active = idx === step
            return (
              <button
                key={label}
                type="button"
                onClick={() => setStep(idx)}
                aria-current={active ? 'step' : undefined}
                aria-label={`Étape ${idx + 1} : ${label}`}
                className="group flex flex-col gap-1.5 py-1 text-left"
              >
                <span
                  className={`h-[2px] w-full rounded-full transition-colors duration-200 ${
                    reached ? 'bg-text-primary' : 'bg-border-default group-hover:bg-text-muted'
                  }`}
                />
                <span
                  className={`text-[11px] transition-colors ${
                    active ? 'text-text-primary' : 'text-text-muted group-hover:text-text-secondary'
                  }`}
                >
                  {label}
                </span>
              </button>
            )
          })}
        </nav>

        {/* Active step content */}
        <section key={step} className="onboarding-step-enter flex-1">
          {step === 0 && (
            <div className="space-y-7">
              <div>
                <h1 className="font-serif text-[26px] font-medium leading-[1.2] tracking-[-0.015em] text-text-primary text-balance sm:text-[30px]">
                  {isFirstRun ? 'Bienvenue dans MakhalReader.' : 'Ajuster ton profil de lecture.'}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-text-muted">
                  Quelques repères suffisent pour classer tes lectures selon tes goûts.
                </p>
              </div>

              {/* Name + Language */}
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
                <div>
                  <label htmlFor="onb-name" className="mb-1.5 block text-xs font-medium text-text-secondary">
                    Prénom <span className="font-normal text-text-muted">(optionnel)</span>
                  </label>
                  <input
                    ref={nameInputRef}
                    id="onb-name"
                    type="text"
                    value={readerName}
                    onChange={e => setReaderName(e.target.value)}
                    placeholder="Alex, Sarah…"
                    maxLength={80}
                    className="h-9 w-full rounded-md border border-border-default bg-bg-surface px-3 text-sm text-text-primary placeholder-text-muted outline-none transition-colors focus:border-text-secondary"
                  />
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-medium text-text-secondary">
                    Langue
                  </span>
                  <div
                    role="group"
                    aria-label="Langue des synthèses"
                    className="inline-flex h-9 w-full rounded-md border border-border-subtle bg-bg-surface p-0.5 sm:w-auto"
                  >
                    {[
                      { value: 'français', label: 'Français' },
                      { value: 'English', label: 'English' },
                    ].map(lang => {
                      const active = preferredLanguage.toLowerCase() === lang.value.toLowerCase()
                      return (
                        <button
                          key={lang.value}
                          type="button"
                          onClick={() => setPreferredLanguage(lang.value)}
                          className={`flex-1 rounded px-3 text-xs font-medium transition-colors sm:flex-initial ${
                            active
                              ? 'bg-bg-elevated text-text-primary'
                              : 'text-text-muted hover:text-text-secondary'
                          }`}
                        >
                          {lang.label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Role */}
              <div>
                <label htmlFor="onb-role" className="mb-1.5 block text-xs font-medium text-text-secondary">
                  Contexte ou rôle <span className="font-normal text-text-muted">(optionnel)</span>
                </label>
                <input
                  id="onb-role"
                  type="text"
                  value={readerRole}
                  onChange={e => setReaderRole(e.target.value)}
                  placeholder="Ex : Product Designer, Staff Engineer, Fondateur…"
                  maxLength={140}
                  className="h-9 w-full rounded-md border border-border-default bg-bg-surface px-3 text-sm text-text-primary placeholder-text-muted outline-none transition-colors focus:border-text-secondary"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ROLE_PRESETS.map(role => {
                    const active = readerRole.trim().toLowerCase() === role.toLowerCase()
                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => setReaderRole(active ? '' : role)}
                        className={`rounded-md px-2.5 py-1 text-xs transition-colors ${
                          active
                            ? 'bg-text-primary text-bg-base'
                            : 'bg-bg-surface text-text-muted hover:bg-bg-elevated hover:text-text-primary'
                        }`}
                      >
                        {role}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Reading depth — single unified hairline list */}
              <div>
                <span className="mb-2 block text-xs font-medium text-text-secondary">
                  Profondeur de lecture
                </span>
                <div className="overflow-hidden rounded-lg border border-border-subtle bg-bg-surface divide-y divide-border-subtle">
                  {READING_DEPTH_OPTIONS.map(opt => {
                    const active = readingDepth === opt.value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setReadingDepth(opt.value)}
                        className={`flex w-full items-center justify-between gap-4 px-3.5 py-3 text-left transition-colors ${
                          active ? 'bg-bg-elevated/70' : 'hover:bg-bg-hover/40'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-baseline gap-2">
                            <span className="text-[13px] font-medium text-text-primary">{opt.label}</span>
                            <span className="text-xs text-text-muted">{opt.tagline}</span>
                          </div>
                          <p className="mt-0.5 text-xs text-text-muted">{opt.detail}</p>
                        </div>
                        <span
                          className={`flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full border transition-colors ${
                            active
                              ? 'border-text-primary bg-text-primary text-bg-base'
                              : 'border-border-default'
                          }`}
                        >
                          {active && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h1 className="font-serif text-[26px] font-medium leading-[1.2] tracking-[-0.015em] text-text-primary text-balance sm:text-[30px]">
                  Qu’est-ce qui t’intéresse ?
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-text-muted">
                  Sélectionne un ou plusieurs thèmes, ou ajoute directement tes sujets précis.
                </p>
              </div>

              {/* Compact 2-column matte selector — no icon tile spam */}
              <div className="grid gap-1.5 sm:grid-cols-2">
                {INTEREST_DOMAINS.map(domain => {
                  const active = selectedDomains.includes(domain.id)
                  return (
                    <button
                      key={domain.id}
                      type="button"
                      onClick={() => toggleDomain(domain.id)}
                      className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                        active
                          ? 'border-text-primary/35 bg-bg-elevated text-text-primary'
                          : 'border-border-subtle bg-bg-surface text-text-secondary hover:border-border-default hover:text-text-primary'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="block truncate text-[13px] font-medium text-text-primary">
                          {domain.label}
                        </span>
                        <span className="block truncate text-[11px] text-text-muted">
                          {domain.tagline}
                        </span>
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

              {/* Custom topic inline adder */}
              <div className="space-y-3 border-t border-border-subtle pt-5">
                <label htmlFor="onb-custom-topic" className="block text-xs font-medium text-text-secondary">
                  Sujet précis ou hors-liste <span className="font-normal text-text-muted">(optionnel)</span>
                </label>
                <div className="flex gap-2">
                  <input
                    id="onb-custom-topic"
                    type="text"
                    value={customTopicInput}
                    onChange={e => setCustomTopicInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        addCustomTopic()
                      }
                    }}
                    placeholder="Ex : Fintech, Rust embarqué, Photographie…"
                    className="h-9 min-w-0 flex-1 rounded-md border border-border-default bg-bg-surface px-3 text-sm text-text-primary placeholder-text-muted outline-none transition-colors focus:border-text-secondary"
                  />
                  <button
                    type="button"
                    onClick={addCustomTopic}
                    disabled={!customTopicInput.trim()}
                    className="inline-flex h-9 items-center gap-1 rounded-md border border-border-default bg-bg-surface px-3 text-xs font-medium text-text-primary transition-colors hover:bg-bg-elevated disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Ajouter
                  </button>
                </div>

                {customTopics.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {customTopics.map(topic => (
                      <span
                        key={topic}
                        className="inline-flex items-center gap-1.5 rounded-md border border-border-default bg-bg-surface px-2.5 py-1 text-xs text-text-primary"
                      >
                        <span>{topic}</span>
                        <button
                          type="button"
                          aria-label={`Retirer ${topic}`}
                          onClick={() => removeTopic(topic)}
                          className="text-text-muted transition-colors hover:text-text-primary"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {derivedTopics.length > 0 && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowDerivedTopics(v => !v)}
                      className="inline-flex items-center gap-1 text-xs text-text-muted transition-colors hover:text-text-primary"
                    >
                      <span>{derivedTopics.length} sous-sujets activés automatiquement</span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform duration-150 ${
                          showDerivedTopics ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {showDerivedTopics && (
                      <div className="mt-2.5 divide-y divide-border-subtle overflow-hidden rounded-lg border border-border-subtle bg-bg-surface">
                        {derivedTopics.map(topic => (
                          <div key={topic} className="flex items-center justify-between gap-3 px-3 py-2 text-xs text-text-secondary">
                            <span className="leading-snug">{topic}</span>
                            <button
                              type="button"
                              aria-label={`Retirer ${topic}`}
                              onClick={() => removeTopic(topic)}
                              className="flex-shrink-0 text-text-muted hover:text-text-primary"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h1 className="font-serif text-[26px] font-medium leading-[1.2] tracking-[-0.015em] text-text-primary text-balance sm:text-[30px]">
                  Ce que tu veux écarter.
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-text-muted">
                  Les contenus cochés seront automatiquement relégués en bas de liste.
                </p>
              </div>

              {/* Clean checklist for noise presets */}
              <div className="overflow-hidden rounded-lg border border-border-subtle bg-bg-surface divide-y divide-border-subtle">
                {NOISE_PRESETS.map(preset => {
                  const active = lowTopics.includes(preset.value)
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => toggleNoisePreset(preset.value)}
                      className={`flex w-full items-center justify-between gap-4 px-3.5 py-3 text-left transition-colors ${
                        active ? 'bg-bg-elevated/60 text-text-primary' : 'text-text-secondary hover:bg-bg-hover/40 hover:text-text-primary'
                      }`}
                    >
                      <span className="text-[13px]">{preset.label}</span>
                      <span
                        className={`flex h-4 w-4 flex-shrink-0 items-center justify-center rounded border transition-colors ${
                          active
                            ? 'border-text-primary bg-text-primary text-bg-base'
                            : 'border-border-default'
                        }`}
                      >
                        {active && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                      </span>
                    </button>
                  )
                })}
              </div>

              {/* Progressive disclosure for power-user rules */}
              <div className="border-t border-border-subtle pt-4">
                <button
                  type="button"
                  onClick={() => setShowAdvancedFilters(v => !v)}
                  aria-expanded={showAdvancedFilters}
                  className="flex w-full items-center justify-between py-1 text-left text-xs font-medium text-text-secondary transition-colors hover:text-text-primary"
                >
                  <span>
                    Règles avancées
                    <span className="ml-1.5 font-normal text-text-muted">
                      (mots-clés boost, mute & note libre)
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-text-muted">
                    {advancedRulesCount > 0 && (
                      <span className="font-mono text-[11px] tabular-nums">{advancedRulesCount}</span>
                    )}
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-150 ${
                        showAdvancedFilters ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </button>

                {showAdvancedFilters && (
                  <div className="mt-4 space-y-5">
                    {/* Boost keywords */}
                    <div>
                      <div className="mb-1.5 flex items-baseline justify-between">
                        <label htmlFor="onb-boost" className="text-xs font-medium text-text-secondary">
                          Mots-clés prioritaires
                        </label>
                        <span className="font-mono text-[11px] text-accent-green">+1.2 pts</span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          id="onb-boost"
                          type="text"
                          value={boostInput}
                          onChange={e => setBoostInput(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter' || e.key === ',') {
                              e.preventDefault()
                              addKeyword(boostInput, boostKeywords, setBoostKeywords, () => setBoostInput(''))
                            }
                          }}
                          placeholder="rust, evals, postmortem…"
                          className="h-9 min-w-0 flex-1 rounded-md border border-border-default bg-bg-surface px-3 text-xs text-text-primary placeholder-text-muted outline-none focus:border-text-secondary"
                        />
                        <button
                          type="button"
                          onClick={() => addKeyword(boostInput, boostKeywords, setBoostKeywords, () => setBoostInput(''))}
                          disabled={!boostInput.trim()}
                          aria-label="Ajouter un mot-clé boost"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border-default bg-bg-surface text-text-secondary hover:bg-bg-elevated hover:text-text-primary disabled:opacity-40"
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
                              <button
                                type="button"
                                aria-label={`Retirer boost ${kw}`}
                                onClick={() => setBoostKeywords(prev => prev.filter(x => x !== kw))}
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}

                      {suggestedBoosts.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {suggestedBoosts.map(kw => (
                            <button
                              key={kw}
                              type="button"
                              onClick={() => addKeyword(kw, boostKeywords, setBoostKeywords)}
                              className="rounded px-1.5 py-0.5 font-mono text-[11px] text-text-muted transition-colors hover:bg-bg-elevated hover:text-text-primary"
                            >
                              + {kw}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Mute keywords */}
                    <div>
                      <div className="mb-1.5 flex items-baseline justify-between">
                        <label htmlFor="onb-mute" className="text-xs font-medium text-text-secondary">
                          Mots-clés à masquer
                        </label>
                        <span className="font-mono text-[11px] text-accent-red">max 2.5</span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          id="onb-mute"
                          type="text"
                          value={muteInput}
                          onChange={e => setMuteInput(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter' || e.key === ',') {
                              e.preventDefault()
                              addKeyword(muteInput, muteKeywords, setMuteKeywords, () => setMuteInput(''))
                            }
                          }}
                          placeholder="webinar, sponsored, crypto…"
                          className="h-9 min-w-0 flex-1 rounded-md border border-border-default bg-bg-surface px-3 text-xs text-text-primary placeholder-text-muted outline-none focus:border-text-secondary"
                        />
                        <button
                          type="button"
                          onClick={() => addKeyword(muteInput, muteKeywords, setMuteKeywords, () => setMuteInput(''))}
                          disabled={!muteInput.trim()}
                          aria-label="Ajouter un mot-clé mute"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border-default bg-bg-surface text-text-secondary hover:bg-bg-elevated hover:text-text-primary disabled:opacity-40"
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
                              <button
                                type="button"
                                aria-label={`Retirer mute ${kw}`}
                                onClick={() => setMuteKeywords(prev => prev.filter(x => x !== kw))}
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}

                      {suggestedMutes.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {suggestedMutes.map(kw => (
                            <button
                              key={kw}
                              type="button"
                              onClick={() => addKeyword(kw, muteKeywords, setMuteKeywords)}
                              className="rounded px-1.5 py-0.5 font-mono text-[11px] text-text-muted transition-colors hover:bg-bg-elevated hover:text-text-primary"
                            >
                              + {kw}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Custom noise topic */}
                    <div>
                      <label htmlFor="onb-custom-noise" className="mb-1.5 block text-xs font-medium text-text-secondary">
                        Autre thème à éviter
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="onb-custom-noise"
                          type="text"
                          value={customNoiseInput}
                          onChange={e => setCustomNoiseInput(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              addCustomNoise()
                            }
                          }}
                          placeholder="Ex : actu people, spéculation crypto…"
                          className="h-9 min-w-0 flex-1 rounded-md border border-border-default bg-bg-surface px-3 text-xs text-text-primary placeholder-text-muted outline-none focus:border-text-secondary"
                        />
                        <button
                          type="button"
                          onClick={addCustomNoise}
                          disabled={!customNoiseInput.trim()}
                          className="inline-flex h-9 items-center gap-1 rounded-md border border-border-default bg-bg-surface px-3 text-xs text-text-secondary hover:bg-bg-elevated hover:text-text-primary disabled:opacity-40"
                        >
                          Ajouter
                        </button>
                      </div>
                      {customNoiseItems.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {customNoiseItems.map(item => (
                            <span
                              key={item}
                              className="inline-flex items-center gap-1 rounded-md border border-border-default bg-bg-surface px-2 py-0.5 text-xs text-text-secondary"
                            >
                              {item}
                              <button
                                type="button"
                                aria-label={`Retirer ${item}`}
                                onClick={() => toggleNoisePreset(item)}
                                className="text-text-muted hover:text-text-primary"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Freeform instructions */}
                    <div>
                      <label htmlFor="onb-instructions" className="mb-1.5 block text-xs font-medium text-text-secondary">
                        Note libre pour l’IA
                      </label>
                      <textarea
                        id="onb-instructions"
                        rows={2}
                        value={customInstructions}
                        onChange={e => setCustomInstructions(e.target.value)}
                        placeholder="Ex : Privilégie les études de cas chiffrées et les analyses de fond."
                        className="w-full rounded-md border border-border-default bg-bg-surface px-3 py-2 text-xs leading-relaxed text-text-primary placeholder-text-muted outline-none focus:border-text-secondary"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h1 className="font-serif text-[26px] font-medium leading-[1.2] tracking-[-0.015em] text-text-primary text-balance sm:text-[30px]">
                  Tes sources de départ.
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-text-muted">
                  Pré-sélectionnées selon tes thèmes. Tu pourras importer un OPML ou éditer tes flux ensuite.
                </p>
              </div>

              {packsLoading ? (
                <div className="flex items-center justify-center rounded-lg border border-border-subtle bg-bg-surface py-12 text-xs text-text-muted">
                  <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                  Chargement des sources…
                </div>
              ) : (
                <div className="overflow-hidden rounded-lg border border-border-subtle bg-bg-surface divide-y divide-border-subtle">
                  {starterPacks.map(pack => {
                    const active = selectedFeedDomains.includes(pack.domain)
                    return (
                      <button
                        key={pack.domain}
                        type="button"
                        onClick={() => toggleFeedDomain(pack.domain)}
                        className={`flex w-full items-center justify-between gap-4 px-3.5 py-2.5 text-left transition-colors ${
                          active ? 'bg-bg-elevated/60' : 'hover:bg-bg-hover/40'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium text-text-primary">
                            {pack.label}
                          </span>
                          <span className="block truncate text-xs text-text-muted">
                            {pack.feeds.slice(0, 4).map(f => f.name).join(' · ')}
                            {pack.feeds.length > 4 ? ` +${pack.feeds.length - 4}` : ''}
                          </span>
                        </div>
                        <div className="flex flex-shrink-0 items-center gap-3">
                          <span className="font-mono text-[11px] tabular-nums text-text-muted">
                            {pack.feeds.length}
                          </span>
                          <span
                            className={`flex h-4 w-4 items-center justify-center rounded border transition-colors ${
                              active
                                ? 'border-text-primary bg-text-primary text-bg-base'
                                : 'border-border-default'
                            }`}
                          >
                            {active && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}

              <div className="space-y-3">
                <p className="text-xs text-text-muted">
                  {selectedFeedsTotal > 0
                    ? `${selectedFeedsTotal} sources sélectionnées.`
                    : 'Aucune sélection : une liste généraliste équilibrée sera utilisée si ta base est vide.'}
                </p>

                {existingFeedsCount > 0 && (
                  <div className="space-y-2 border-t border-border-subtle pt-3">
                    <label className="flex cursor-pointer items-start gap-2.5 text-xs text-text-secondary">
                      <input
                        type="checkbox"
                        checked={replaceExistingFeeds}
                        onChange={e => setReplaceExistingFeeds(e.target.checked)}
                        className="mt-0.5 h-3.5 w-3.5 rounded accent-[var(--color-text-primary)]"
                      />
                      <span>
                        Remplacer mes {existingFeedsCount} sources actives par cette sélection
                      </span>
                    </label>

                    <label className="flex cursor-pointer items-start gap-2.5 text-xs text-text-secondary">
                      <input
                        type="checkbox"
                        checked={rescoreRecent}
                        onChange={e => setRescoreRecent(e.target.checked)}
                        className="mt-0.5 h-3.5 w-3.5 rounded accent-[var(--color-text-primary)]"
                      />
                      <span>
                        Re-scorer les articles récents avec ce profil
                      </span>
                    </label>
                  </div>
                )}
              </div>

              {error && (
                <p role="alert" className="text-xs text-accent-red">
                  {error}
                </p>
              )}
            </div>
          )}
        </section>

        {/* Quiet bottom navigation */}
        <footer className="mt-10 flex items-center justify-between border-t border-border-subtle pt-5">
          <button
            type="button"
            onClick={() => setStep(s => Math.max(0, s - 1))}
            disabled={step === 0}
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-[13px] text-text-muted transition-colors hover:bg-bg-hover hover:text-text-primary disabled:pointer-events-none disabled:invisible"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Retour
          </button>

          {step < STEP_LABELS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep(s => Math.min(STEP_LABELS.length - 1, s + 1))}
              className="inline-flex items-center gap-1.5 rounded-md bg-text-primary px-4 py-2 text-[13px] font-medium text-bg-base transition-opacity hover:opacity-90"
            >
              Continuer
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => submitOnboarding(false)}
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-md bg-text-primary px-4 py-2 text-[13px] font-medium text-bg-base transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Enregistrement…
                </>
              ) : (
                isFirstRun ? 'Commencer' : 'Enregistrer'
              )}
            </button>
          )}
        </footer>
      </main>
    </div>
  )
}
