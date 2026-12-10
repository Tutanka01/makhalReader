import { useEffect } from 'react'
import { RefreshCw, X } from 'lucide-react'
import { useStatsStore } from '../store/stats'
import { IconButton } from './ui'

interface StatsViewProps {
  onClose: () => void
}

export function StatsView({ onClose }: StatsViewProps) {
  const { stats, loading, fetchStats } = useStatsStore()

  useEffect(() => {
    fetchStats()
  }, [])

  if (loading && !stats) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-bg-base">
        <RefreshCw className="h-4 w-4 animate-spin text-text-muted" />
      </div>
    )
  }

  const s = stats

  const last7 = (() => {
    const days: { label: string; count: number; date: string }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const iso = d.toISOString().slice(0, 10)
      const label = d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')
      const entry = s?.daily_counts.find((c) => c.date === iso)
      days.push({ label, count: entry?.count ?? 0, date: iso })
    }
    return days
  })()
  const maxCount = Math.max(...last7.map((d) => d.count), 1)
  const total7 = last7.reduce((sum, d) => sum + d.count, 0)

  const topTags = s?.top_tags.slice(0, 18) ?? []
  const catEntries = Object.entries(s?.articles_per_category ?? {}).sort((a, b) => b[1] - a[1])
  const maxCat = catEntries[0]?.[1] ?? 1

  const streak = s?.streak_days ?? 0
  const metrics = [
    {
      label: streak > 1 ? 'Jours consécutifs' : 'Série active',
      value: streak > 0 ? `${streak} j` : '0',
    },
    {
      label: 'Articles lus',
      value: String(s?.total_read ?? 0),
    },
    {
      label: 'Favoris',
      value: String(s?.total_bookmarked ?? 0),
    },
    {
      label: 'Score moyen',
      value: s?.avg_score_read != null ? s.avg_score_read.toFixed(1) : '—',
    },
  ]

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-bg-base">
      {/* Header */}
      <div className="sticky top-0 z-10 flex h-[52px] flex-shrink-0 items-center justify-between border-b border-border-subtle bg-bg-surface px-3">
        <h2 className="ml-1 text-sm font-semibold text-text-primary">Statistiques</h2>
        <div className="flex items-center gap-0.5">
          <IconButton
            onClick={fetchStats}
            icon={RefreshCw}
            label="Rafraîchir"
            className={loading ? '[&>svg]:animate-spin' : ''}
          />
          <IconButton onClick={onClose} icon={X} label="Revenir aux articles" />
        </div>
      </div>

      <div className="mx-auto w-full max-w-2xl space-y-8 px-5 py-7 sm:px-6">
        {!s ? (
          <div className="py-12 text-center text-sm text-text-muted">
            Aucune donnée disponible.
          </div>
        ) : (
          <>
            {/* Unified monochrome KPI bar */}
            <section aria-label="Vue d’ensemble">
              <div className="grid grid-cols-2 divide-y divide-border-subtle overflow-hidden rounded-lg border border-border-subtle bg-bg-surface sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                {metrics.map((m) => (
                  <div key={m.label} className="px-4 py-4">
                    <div className="font-mono text-2xl font-semibold tracking-tight tabular-nums text-text-primary">
                      {m.value}
                    </div>
                    <div className="mt-1 text-xs text-text-muted">{m.label}</div>
                  </div>
                ))}
              </div>
              {(s.total_highlights ?? 0) > 0 && (
                <p className="mt-2.5 text-xs tabular-nums text-text-muted">
                  {s.total_highlights} surlignage{s.total_highlights > 1 ? 's' : ''} enregistré{s.total_highlights > 1 ? 's' : ''}.
                </p>
              )}
            </section>

            {/* 7-day activity */}
            <section>
              <div className="mb-3 flex items-baseline justify-between">
                <h3 className="text-[11px] font-medium uppercase tracking-[0.12em] text-text-muted">
                  7 derniers jours
                </h3>
                <span className="font-mono text-[11px] tabular-nums text-text-muted">
                  {total7} lu{total7 > 1 ? 's' : ''}
                </span>
              </div>
              <div className="rounded-lg border border-border-subtle bg-bg-surface px-4 pb-3.5 pt-5">
                <div className="grid h-28 grid-cols-7 items-end gap-2.5">
                  {last7.map((day) => {
                    const heightPct = day.count > 0 ? Math.max(8, (day.count / maxCount) * 100) : 0
                    return (
                      <div key={day.date} className="flex h-full flex-col items-center justify-end gap-1.5">
                        <span className="font-mono text-[10px] tabular-nums text-text-muted">
                          {day.count > 0 ? day.count : ''}
                        </span>
                        <div className="flex w-full flex-1 items-end">
                          <div
                            className={`w-full rounded-[3px] transition-all duration-300 ${
                              day.count > 0 ? 'bg-text-primary/80' : 'h-[2px] bg-border-default'
                            }`}
                            style={day.count > 0 ? { height: `${heightPct}%` } : undefined}
                            title={`${day.count} article${day.count > 1 ? 's' : ''}`}
                          />
                        </div>
                        <span className="text-[11px] capitalize text-text-muted">{day.label}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </section>

            {/* Articles per category */}
            {catEntries.length > 0 && (
              <section>
                <h3 className="mb-3 text-[11px] font-medium uppercase tracking-[0.12em] text-text-muted">
                  Par catégorie
                </h3>
                <div className="space-y-3 rounded-lg border border-border-subtle bg-bg-surface p-4">
                  {catEntries.map(([cat, count]) => (
                    <div key={cat} className="flex items-center gap-3">
                      <span className="w-28 flex-shrink-0 truncate text-xs text-text-secondary">{cat}</span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-bg-elevated">
                        <div
                          className="h-full rounded-full bg-text-secondary transition-all duration-300"
                          style={{ width: `${(count / maxCat) * 100}%` }}
                        />
                      </div>
                      <span className="w-8 text-right font-mono text-xs tabular-nums text-text-muted">
                        {count}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Top tags — clean ranked monochrome chips with counts */}
            {topTags.length > 0 && (
              <section>
                <h3 className="mb-3 text-[11px] font-medium uppercase tracking-[0.12em] text-text-muted">
                  Thèmes les plus lus
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {topTags.map((t) => (
                    <span
                      key={t.tag}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border-subtle bg-bg-surface px-2.5 py-1 text-xs text-text-secondary"
                    >
                      <span>{t.tag}</span>
                      <span className="font-mono text-[11px] tabular-nums text-text-muted">
                        {t.count}
                      </span>
                    </span>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  )
}
