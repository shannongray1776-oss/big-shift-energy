import { datesInMonth, isoToUtc } from '../lib/masterSchedule'
import { describeDate } from '../data/sample'

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

export default function MonthCalendar({
  month,
  selected,
  needByDate,
  onSelect,
}: {
  month: string
  selected: string
  needByDate: Record<string, number>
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
        <span className="muted">Open NEED shifts</span>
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
          const day = Number(iso.slice(-2))
          return (
            <button
              key={iso}
              className={`month-day${selected === iso ? ' active' : ''}${needs > 0 ? ' short' : ''}`}
              type="button"
              onClick={() => onSelect(iso)}
              aria-pressed={selected === iso}
              aria-label={`${describeDate(iso).label}, ${needs} open need shifts`}
            >
              <span>{day}</span>
              <small>{needs > 0 ? `${needs} open` : 'Covered'}</small>
            </button>
          )
        })}
      </div>
    </div>
  )
}
