import { datesInMonth, isoToUtc } from '../lib/masterSchedule'
import { describeDate } from '../data/sample'
import type { Role } from '../lib/types'

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

function roleBits(roles: Record<Role, number> | undefined): string {
  if (!roles) return ''
  const bits = (['RN', 'LPN', 'CNA'] as Role[])
    .filter((role) => roles[role] > 0)
    .map((role) => `${role} ${roles[role]}`)
  return bits.join(' · ')
}

export default function MonthCalendar({
  month,
  selected,
  needByDate,
  needByDateRole,
  statusByDate,
  onSelect,
}: {
  month: string
  selected: string
  needByDate: Record<string, number>
  needByDateRole: Record<string, Record<Role, number>>
  statusByDate?: Record<string, { ppdOk: boolean; ratiosOk: boolean }>
  onSelect: (iso: string) => void
}) {
  const dates = datesInMonth(month)
  const lead = new Date(isoToUtc(dates[0] ?? `${month}-01`)).getUTCDay()
  const [year, monthNumber] = month.split('-').map(Number)
  const title = new Date(Date.UTC(year, monthNumber - 1, 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

  return (
    <div className="month-calendar">
      <div className="month-calendar-head">
        <strong>{title}</strong>
        <span className="muted">Live open shifts by day</span>
      </div>
      <div className="month-grid" role="grid" aria-label={title}>
        {WEEKDAYS.map((label, index) => (
          <span className="month-dow" key={`${label}-${index}`}>
            {label}
          </span>
        ))}
        {Array.from({ length: lead }, (_, index) => (
          <span key={`pad-${index}`} />
        ))}
        {dates.map((iso) => {
          const needs = needByDate[iso] ?? 0
          const roles = needByDateRole[iso]
          const day = Number(iso.slice(-2))
          const breakdown = roleBits(roles)
          const status = statusByDate?.[iso]
          const tone = !status ? (needs > 0 ? ' short' : '') : !status.ppdOk ? ' ppd-short' : !status.ratiosOk || needs > 0 ? ' short' : ' covered'
          return (
            <button
              key={iso}
              className={`month-day${selected === iso ? ' active' : ''}${tone}`}
              type="button"
              onClick={() => onSelect(iso)}
              aria-pressed={selected === iso}
              aria-label={`${describeDate(iso).label}, ${needs} open shifts${breakdown ? `, ${breakdown}` : ''}`}
            >
              <span>{day}</span>
              <small>{needs > 0 ? `${needs} open` : 'Covered'}</small>
              {status ? <em className="month-ratio-flag">{status.ppdOk ? 'PPD met' : 'PPD short'} · {status.ratiosOk ? 'Ratios met' : 'Ratios short'}</em> : null}
              {needs > 0 && breakdown ? <em className="month-role-bits">{breakdown}</em> : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}
