import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import type { BriefingContent } from '../../types'
import { totalMinutes } from './format'

interface Props {
  content: BriefingContent
  generatedAt: string
  articleCount: number
}

export function BriefingHero({ content, generatedAt, articleCount }: Props) {
  const date = new Date(generatedAt)
  const dateline = format(date, 'EEEE d MMMM yyyy', { locale: fr })
  const stamp = format(date, 'HH:mm', { locale: fr })

  const picks = content.top_picks
    .map((id) => content.articles[String(id)])
    .filter(Boolean)
  const minutes = totalMinutes(picks)

  const stats: string[] = [
    `${articleCount} article${articleCount > 1 ? 's' : ''}`,
    `${content.sections.length} thème${content.sections.length > 1 ? 's' : ''}`,
  ]
  if (content.top_picks.length > 0) {
    stats.push(`${content.top_picks.length} priorité${content.top_picks.length > 1 ? 's' : ''}`)
  }
  if (minutes) {
    stats.push(`${minutes} min`)
  }

  return (
    <header className="briefing-rise border-b border-border-subtle pb-7 pt-1">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
        <span className="capitalize">{dateline}</span>
        <span aria-hidden className="text-border-default">·</span>
        <span className="tabular-nums">{stamp}</span>
      </div>

      <h1 className="mt-2.5 font-serif text-3xl font-medium leading-[1.15] tracking-[-0.015em] text-text-primary text-balance sm:text-[38px]">
        Le Briefing du jour
      </h1>

      <p className="mt-2.5 font-mono text-[11px] tabular-nums text-text-muted">
        {stats.join('  ·  ')}
      </p>

      {content.intro && (
        <p className="reader-content mt-5 max-w-2xl text-[17px] leading-relaxed text-text-secondary sm:text-[18px]">
          {content.intro}
        </p>
      )}
    </header>
  )
}
