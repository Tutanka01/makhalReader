import { ArrowLeft, CalendarDays, PanelLeftClose, PanelLeftOpen, RefreshCw, Sparkles } from 'lucide-react'
import { IconButton } from '../ui'

type Mode = 'live' | 'history'

interface Props {
  sidebarOpen?: boolean
  onToggleSidebar?: () => void
  onBack?: () => void
  onRegenerate: (hours?: number) => void
  regenerating: boolean
  /** Only a briefing that exists (or is being generated) can be regenerated. */
  showRegenerate: boolean
  windowHours?: number
  onWindowHoursChange?: (hours: number) => void
  mode: Mode
  onToggleMode: () => void
}

const WINDOWS = [
  { hours: 24, label: '24h' },
  { hours: 48, label: '48h' },
  { hours: 168, label: '7j' },
] as const

export function BriefingToolbar({
  sidebarOpen,
  onToggleSidebar,
  onBack,
  onRegenerate,
  regenerating,
  showRegenerate,
  windowHours = 24,
  onWindowHoursChange,
  mode,
  onToggleMode,
}: Props) {
  return (
    <div className="flex h-[52px] flex-shrink-0 items-center justify-between border-b border-border-subtle bg-bg-surface px-3">
      <div className="flex items-center gap-1">
        {onToggleSidebar && (
          <IconButton
            onClick={onToggleSidebar}
            icon={sidebarOpen ? PanelLeftClose : PanelLeftOpen}
            label={sidebarOpen ? 'Masquer la sidebar  [' : 'Afficher la sidebar  ['}
            className="hidden lg:inline-flex"
          />
        )}
        {onBack && (
          <IconButton
            onClick={onBack}
            icon={ArrowLeft}
            label="Retour aux articles"
          />
        )}
        <span className="ml-1 flex items-center gap-1.5 text-sm font-semibold text-text-primary">
          <Sparkles className="h-3.5 w-3.5 text-accent-blue" />
          {mode === 'history' ? 'Archive' : 'Briefing'}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        {mode === 'live' && onWindowHoursChange && (
          <div className="flex rounded-md bg-bg-elevated/80 p-0.5 text-[11px]">
            {WINDOWS.map(w => (
              <button
                key={w.hours}
                type="button"
                disabled={regenerating}
                onClick={() => onWindowHoursChange(w.hours)}
                className={`rounded px-2 py-1 font-medium transition-colors ${
                  windowHours === w.hours
                    ? 'bg-bg-surface text-text-primary shadow-sm'
                    : 'text-text-muted hover:text-text-primary'
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>
        )}

        <button
          onClick={onToggleMode}
          className={`flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors hover:bg-bg-hover hover:text-text-primary touch:h-10 ${
            mode === 'history' ? 'bg-accent-blue/10 text-accent-blue' : 'text-text-secondary'
          }`}
          title={mode === 'history' ? "Revenir au briefing du jour" : "Voir l'historique des briefings"}
        >
          <CalendarDays className="h-4 w-4" />
          <span className="hidden sm:inline">Archive</span>
        </button>

        {showRegenerate && (
          <button
            onClick={() => onRegenerate(windowHours)}
            disabled={regenerating}
            className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-text-secondary transition-colors hover:bg-bg-hover hover:text-text-primary disabled:opacity-50 touch:h-10"
            title="Régénérer le briefing"
          >
            <RefreshCw className={`h-4 w-4 ${regenerating ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{regenerating ? 'Synthèse…' : 'Régénérer'}</span>
          </button>
        )}
      </div>
    </div>
  )
}
