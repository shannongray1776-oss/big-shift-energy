import BrandMark from './BrandMark'
import {
  FACILITY_NAME,
  FLOORS,
  SHIFTS,
  buildShiftBoard,
  dayMetrics,
  formatHours,
  formatPpd,
  lastName,
} from '../lib/staffing'
import type { Assignment, BoardRow, ExtraHoursEntry, ShiftId, Zone } from '../lib/types'

function sheetName(row: BoardRow): string {
  if (row.kind === 'need' && row.need) return row.need.detail ?? `NEED ${row.need.role} ${row.need.timeLabel}`
  const person = row.assignment
  if (!person) return ''
  const bits = [lastName(person.name)]
  if (person.length === 0.5) bits.push(`(${row.timeLabel})`)
  if (person.kind === 'agency' || person.tag === 'Agency') bits.push('(AGENCY)')
  if (person.tag && person.tag !== 'Agency' && person.tag !== 'Regular') bits.push(`(${person.tag.toUpperCase()})`)
  return bits.join(' ')
}

function ZoneShiftColumn({
  assignments,
  date,
  shift,
  zone,
}: {
  assignments: Assignment[]
  date: string
  shift: ShiftId
  zone: Zone
}) {
  const board = buildShiftBoard(assignments, date, shift)
  const block = zone === 'House' ? board.house : board.floors.find((item) => item.zone === zone)
  const meta = SHIFTS.find((item) => item.id === shift) ?? SHIFTS[0]
  const needs = (block?.roles ?? []).flatMap((role) => role.rows.filter((row) => row.need).map((row) => row.need!))
  const short = needs.length > 0

  return (
    <section className={`zones-shift${short ? ' short' : ''}`}>
      <header>
        <strong>
          {meta.label} {meta.hours}
        </strong>
        {short ? <span className="zones-need-flag">NEED / SHORT</span> : null}
      </header>
      {(block?.roles ?? []).map((role) => (
        <div className="zones-role" key={role.role}>
          <p className="zones-role-label">{role.role === 'RN' ? 'RN / House Supervisor' : role.role === 'CNA' ? 'CNA / Aide' : 'LPN'}</p>
          {role.rows
            .filter((row) => !(row.assignment?.canceled))
            .map((row) => (
              <div
                key={row.key}
                className={`zones-line${row.kind === 'need' ? ' need' : ''}${row.assignment?.length === 0.5 ? ' half' : ''}${
                  row.assignment?.kind === 'agency' ? ' agency' : ''
                }`}
              >
                <span>{sheetName(row)}</span>
                <span>{row.timeLabel}</span>
              </div>
            ))}
        </div>
      ))}
    </section>
  )
}

export default function ZonesSheet({
  assignments,
  date,
  dateLabel,
  weekday,
  census,
  extraHours = [],
  facilityName = FACILITY_NAME,
  notes = [],
}: {
  assignments: Assignment[]
  date: string
  dateLabel: string
  weekday: string
  census: number
  extraHours?: ExtraHoursEntry[]
  facilityName?: string
  notes?: { id: string; body: string; shift?: string; urgent?: boolean }[]
}) {
  const metrics = dayMetrics(assignments, date, census, extraHours)
  const year = date.slice(0, 4)

  return (
    <div className="print-root zones-sheet">
      <article className="print-page" data-testid="print-page-zones">
      <header className="zones-head">
        <div className="zones-brand">
          <BrandMark size={52} />
          <div>
            <p className="zones-facility">{facilityName}</p>
            <h2>Daily Staffing Sheet</h2>
            <p>
              {weekday}, {dateLabel.replace(/^[A-Za-z]+ /, '')}, {year}
            </p>
          </div>
        </div>
      </header>
      <div className="zones-metrics">
        <div>
          <span>Census</span>
          <strong>{census}</strong>
        </div>
        <div>
          <span>Nursing Hours</span>
          <strong>{formatHours(metrics.totalHours)}</strong>
        </div>
        <div>
          <span>Agency Hours</span>
          <strong>{formatHours(metrics.agencyHours)}</strong>
        </div>
        <div>
          <span>Regular Hours</span>
          <strong>{formatHours(metrics.regularHours)}</strong>
        </div>
        <div>
          <span>Whole House PPD</span>
          <strong>{formatPpd(metrics.ppd)}</strong>
        </div>
      </div>

      <section className="zones-floor">
        <h3>HOUSE · WHOLE BUILDING</h3>
        <div className="zones-shift-grid">
          {SHIFTS.map((shift) => (
            <ZoneShiftColumn key={shift.id} assignments={assignments} date={date} shift={shift.id} zone="House" />
          ))}
        </div>
      </section>

      {FLOORS.map((floor) => (
        <section className="zones-floor" key={floor}>
          <h3>{floor.toUpperCase()}</h3>
          <div className="zones-shift-grid">
            {SHIFTS.map((shift) => (
              <ZoneShiftColumn key={shift.id} assignments={assignments} date={date} shift={shift.id} zone={floor} />
            ))}
          </div>
        </section>
      ))}

      <section className="zones-notes">
        <h3>Staffing Communication Notes</h3>
        {notes.length ? (
          <ul>
            {notes.map((note) => (
              <li key={note.id}>
                {note.urgent ? 'Urgent · ' : ''}
                {note.shift ? `${note.shift} · ` : ''}
                {note.body}
              </li>
            ))}
          </ul>
        ) : (
          <p>No staffing notes for this day.</p>
        )}
      </section>
      </article>

      <article className="print-page print-page-hours" data-testid="print-page-hours">
        <header className="zones-head">
          <div className="zones-brand">
            <BrandMark size={52} />
            <div>
              <p className="zones-facility">{facilityName}</p>
              <h2>Hours by Shift and Role</h2>
              <p>
                {weekday}, {dateLabel.replace(/^[A-Za-z]+ /, '')}, {year}
              </p>
            </div>
          </div>
        </header>
        <table className="hours-table">
          <thead>
            <tr>
              <th>Role</th>
              {SHIFTS.map((shift) => (
                <th key={shift.id}>{shift.label}</th>
              ))}
              <th>Day total</th>
            </tr>
          </thead>
          <tbody>
            {metrics.hoursTable.map((row) => (
              <tr key={row.role}>
                <td>{row.role}</td>
                {SHIFTS.map((shift) => (
                  <td key={shift.id}>
                    Regular {formatHours(row.byShift[shift.id].regular)} · Agency {formatHours(row.byShift[shift.id].agency)}
                  </td>
                ))}
                <td>
                  Regular {formatHours(row.total.regular)} · Agency {formatHours(row.total.agency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </article>
    </div>
  )
}
