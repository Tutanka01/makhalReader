import { useState } from 'react'
import { ArrowUpRight, Check, CheckCheck } from 'lucide-react'
import type { BriefingArticle, BriefingSection as Section } from '../../types'
import { topTags } from './format'
import { ScoreBadge } from '../ui'

interface Props {
  section: Section
  articles: Record<string, BriefingArticle>
  index: number
  onOpen: (id: number) => void
  onMarkSectionRead?: (ids: number[]) => void
}

export function BriefingSection({ section, articles, index, onOpen, onMarkSectionRead }: Props) {
  const [markedAll, setMarkedAll] = useState(false)
  const linked = section.article_ids.map((id) => articles[String(id)]).filter(Boolean)
  const unreadIds = linked.filter(a => !a.read_at).map(a => a.id)
  const tags = topTags(linked)

  return (
    <section
      className="briefing-rise rounded-lg border border-border-subtle bg-bg-surface"
      style={{ animationDelay: `${130 + index * 60}ms` }}
    >
      <div className="border-b border-border-subtle px-4 py-4 sm:px-5">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 font-mono text-xs tabular-nums text-text-muted">
            {String(index + 1).padStart(2, '0')}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <h2 className="font-serif text-xl font-medium leading-snug text-text-primary">
                {section.title}
              </h2>
              {linked.length > 0 && (
                <div className="flex flex-shrink-0 items-center gap-2">
                  <span className="text-xs tabular-nums text-text-muted">
                    {linked.length} source{linked.length > 1 ? 's' : ''}
                  </span>
                  {onMarkSectionRead && unreadIds.length > 0 && !markedAll && (
                    <button
                      type="button"
                      onClick={() => {
                        setMarkedAll(true)
                        onMarkSectionRead(unreadIds)
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-border-subtle px-2 py-0.5 text-[11px] text-text-muted transition-colors hover:border-border-default hover:text-text-primary"
                      title="Marquer tous les articles de ce thème comme lus"
                    >
                      <CheckCheck className="h-3 w-3" />
                      Tout lu
                    </button>
                  )}
                  {markedAll && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-accent-green">
                      <Check className="h-3 w-3" />
                      Lu
                    </span>
                  )}
                </div>
              )}
            </div>

            {tags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {tags.map((t) => (
                  <span
                    key={t}
                    className="rounded bg-bg-elevated px-1.5 py-0.5 text-[11px] text-text-muted"
                  >
                    {t}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="px-4 py-4 sm:px-5">
        <p className="reader-content text-[16px] leading-relaxed text-text-secondary">
          {section.synthesis}
        </p>

        {section.why_it_matters && (
          <div className="mt-4 border-l-2 border-border-default pl-3.5">
            <div className="text-[11px] font-medium uppercase tracking-[0.1em] text-text-muted">
              Pourquoi ça compte
            </div>
            <p className="mt-1 text-sm leading-relaxed text-text-secondary">{section.why_it_matters}</p>
          </div>
        )}

        {linked.length > 0 && (
          <div className="mt-4 border-t border-border-subtle pt-2">
            <ul className="divide-y divide-border-subtle">
              {linked.map((a) => (
                <li key={a.id}>
                  <button
                    onClick={() => onOpen(a.id)}
                    className={`group grid w-full grid-cols-[52px_minmax(0,1fr)_auto] items-start gap-3 rounded-md px-2 py-3 text-left transition-colors hover:bg-bg-hover ${
                      a.read_at ? 'opacity-55' : ''
                    }`}
                  >
                    <ScoreBadge score={a.score} compact className="mt-0.5" />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium leading-snug text-text-primary transition-colors group-hover:text-accent-blue">
                        {a.title}
                      </span>
                      <span className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-text-muted">
                        <span className="max-w-full truncate">{a.feed_name}</span>
                        {a.reading_time ? (
                          <>
                            <span className="text-border-default">·</span>
                            <span>{a.reading_time} min</span>
                          </>
                        ) : null}
                        {a.read_at && (
                          <>
                            <span className="text-border-default">·</span>
                            <span className="inline-flex items-center gap-1 text-score-high">
                              <Check className="h-3 w-3" />
                              lu
                            </span>
                          </>
                        )}
                      </span>
                    </span>
                    <ArrowUpRight className="mt-1 h-4 w-4 flex-shrink-0 text-text-muted opacity-0 transition-opacity group-hover:opacity-100" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}
