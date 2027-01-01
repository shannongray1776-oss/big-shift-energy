import type { ReactNode } from 'react'
import { PaPpdBadge } from './PaRatioBadge'
import { evaluatePaDay, evaluatePaPpd, type PaShiftCompliance } from '../lib/paRatios'
import { SHIFTS, formatHours, formatPpd, hoursForLength, activeAssignments } from '../lib/staffing'
import type { Assignment, DayMetrics, ExtraHoursEntry, ShiftId } from '../lib/types'

export function formatShortDay(date: string): string {
  if (!date) return 'Date'
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

export function DateSwitcher({
  dates,
  date,
  today,
  onChange,
}: {
  dates: string[]
  date: string
  today?: string
  onChange: (next: string) => void
}) {
  const index = Math.max(0, dates.indexOf(date))
  return (
    <div className="hp-date-switch" aria-label="Schedule date">
      <button
        type="button"
        aria-label="Previous day"
        disabled={!dates[index - 1]}
        onClick={() => dates[index - 1] && onChange(dates[index - 1])}
      >
        {'<'}
      </button>
      <strong className="tabular">{formatShortDay(date)}</strong>
      <button
        type="button"
        aria-label="Next day"
        disabled={!dates[index + 1]}
        onClick={() => dates[index + 1] && onChange(dates[index + 1])}
      >
        {'>'}
      </button>
      {today ? (
        <button
          type="button"
          className={`hp-today-pill${date === today ? ' on' : ''}`}
          onClick={() => onChange(today)}
        >
          Today
        </button>
      ) : null}
    </div>
  )
}

export function HealthBar({
  census,
  ppd,
  ratiosMet,
  onOpen,
  ppdLabel = 'Live PPD',
}: {
  census: number
  ppd: number
  ratiosMet: boolean
  onOpen: () => void
  ppdLabel?: string
}) {
  const short = ppd < 3.2 || !ratiosMet
  return (
    <button type="button" className={`hp-health${short ? ' short' : ' ok'}`} data-testid="health-bar" onClick={onOpen}>
      <span>
        Census <strong>{census}</strong>
      </span>
      <span>
        {ppdLabel} <strong>{formatPpd(ppd)}</strong>
      </span>
      <span>
        Ratios <strong>{ratiosMet ? 'Met' : 'Short'}</strong>
      </span>
    </button>
  )
}

function shiftHours(assignments: Assignment[], date: string, shift: ShiftId, extraHours: ExtraHoursEntry[]): number {
  const staffHours = activeAssignments(assignments, date, shift).reduce(
    (sum, person) => sum + hoursForLength(person.length),
    0,
  )
  if (shift !== '1') return staffHours
  return staffHours + extraHours.filter((item) => item.date === date).reduce((sum, item) => sum + item.hours, 0)
}

export function HealthSheet({
  date,
  census,
  metrics,
  assignments,
  extraHours,
  onClose,
}: {
  date: string
  census: number
  metrics: DayMetrics
  assignments: Assignment[]
  extraHours: ExtraHoursEntry[]
  onClose: () => void
}) {
  const paByShift = evaluatePaDay(assignments, date, census)
  const paPpd = evaluatePaPpd(metrics.ppd, census, metrics.totalHours)
  const ratiosMet = (['1', '2', '3'] as ShiftId[]).every((shift) => paByShift[shift].ok) && paPpd.ok

  return (
    <div className="hp-health-sheet" onClick={onClose}>
      <div className="hp-health-card" onClick={(event) => event.stopPropagation()}>
        <header>
          <div>
            <small>{date}</small>
            <h2>Shift PPD & Ratios</h2>
          </div>
          <button type="button" className="plain" onClick={onClose}>
            Close
          </button>
        </header>
        <div className="dash-kpis">
          <article className="dash-kpi">
            <span>Census</span>
            <strong>{census}</strong>
          </article>
          <article className={`dash-kpi ${metrics.ppd < 3.2 ? 'warn' : 'ok'}`}>
            <span>Live PPD</span>
            <strong>{formatPpd(metrics.ppd)}</strong>
          </article>
          <article className="dash-kpi">
            <span>Nursing Hours</span>
            <strong>{formatHours(metrics.totalHours)}</strong>
          </article>
        </div>
        <PaDayStatusCard paByShift={paByShift} paPpd={paPpd} ratiosMet={ratiosMet} ppd={metrics.ppd} />
        <div className="hours-rows">
          {SHIFTS.map((item) => (
            <div key={item.id} className="hours-row">
              <span>
                {item.id === '1' ? '1st' : item.id === '2' ? '2nd' : 'Night'} · {item.hours.toLowerCase()}
              </span>
              <strong>{formatHours(shiftHours(assignments, date, item.id, extraHours))}h</strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function PaDayStatusCard({
  paByShift,
  paPpd,
  ratiosMet,
  ppd,
}: {
  paByShift: Record<ShiftId, PaShiftCompliance>
  paPpd: ReturnType<typeof evaluatePaPpd>
  ratiosMet: boolean
  ppd: number
}) {
  return (
    <section className={`pa-day-card ${ratiosMet ? 'met' : 'short'}`} aria-label="PA State Ratio Status">
      <header>
        <div>
          <small>28 Pa. Code § 211.12</small>
          <h2>PA State Ratio Status</h2>
        </div>
        <PaPpdBadge compliance={paPpd} />
      </header>
      <div className="pa-day-grid">
        {SHIFTS.map((item) => {
          const shift = paByShift[item.id]
          return (
            <article key={item.id} className={shift.ok ? 'met' : 'short'}>
              <strong>{item.short}</strong>
              <p className="tabular">{shift.detail}</p>
            </article>
          )
        })}
        <article className={paPpd.ok ? 'met' : 'short'}>
          <strong>24h PPD (3.20 min)</strong>
          <p className="tabular">
            {formatPpd(ppd)} · {paPpd.ok ? 'Met' : 'Short'}
          </p>
        </article>
      </div>
    </section>
  )
}

export function PdfButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="hp-pdf-btn" data-testid="generate-pdf" onClick={onClick}>
      Generate PDF
    </button>
  )
}

export interface NavItem {
  id: string
  label: string
  fullLabel?: string
  badge?: string | number
  testId?: string
  railTestId?: string
}

export function BottomNav({
  items,
  active,
  onSelect,
}: {
  items: NavItem[]
  active: string
  onSelect: (id: string) => void
}) {
  return (
    <nav className="hp-bottom" aria-label="Primary">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={active === item.id ? 'active' : ''}
          data-testid={item.testId}
          onClick={() => onSelect(item.id)}
        >
          <span>{item.label}</span>
          {item.badge ? <span className="tab-unread">{item.badge}</span> : null}
        </button>
      ))}
    </nav>
  )
}

export function SideRail({
  items,
  active,
  onSelect,
}: {
  items: NavItem[]
  active: string
  onSelect: (id: string) => void
}) {
  return (
    <nav className="hp-rail" aria-label="Staffing views">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={active === item.id ? 'active' : ''}
          data-testid={item.railTestId || item.testId}
          onClick={() => onSelect(item.id)}
        >
          {item.fullLabel || item.label}
          {item.badge ? <span className="tab-unread">{item.badge}</span> : null}
        </button>
      ))}
    </nav>
  )
}

export function MoreSheet({
  items,
  onSelect,
  onClose,
  extra,
}: {
  items: NavItem[]
  onSelect: (id: string) => void
  onClose: () => void
  extra?: ReactNode
}) {
  return (
    <div className="hp-more-sheet" onClick={onClose}>
      <div className="hp-more-card" onClick={(event) => event.stopPropagation()}>
        <header>
          <h2>More</h2>
          <button type="button" className="plain" onClick={onClose}>
            Close
          </button>
        </header>
        <div className="hp-more-grid">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              className="hp-more-item"
              data-testid={item.testId}
              onClick={() => {
                onSelect(item.id)
                onClose()
              }}
            >
              {item.fullLabel || item.label}
              {item.badge ? <span className="tab-unread">{item.badge}</span> : null}
            </button>
          ))}
        </div>
        {extra}
      </div>
    </div>
  )
}
