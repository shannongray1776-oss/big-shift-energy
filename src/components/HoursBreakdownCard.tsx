import { useMemo, useState } from 'react'
import { SHIFTS, activeAssignments, formatHours, hoursForLength } from '../lib/staffing'
import type { Assignment, ExtraHoursEntry, Role, ShiftId } from '../lib/types'

const POSITIONS: { key: Role; label: string; hint: string }[] = [
  { key: 'RN', label: 'RN', hint: 'Registered Nurse' },
  { key: 'LPN', label: 'LPN', hint: 'Licensed Practical Nurse' },
  { key: 'CNA', label: 'CNA', hint: 'Certified Nursing Assistant' },
]

interface AgencyHours {
  name: string
  hours: number
}

interface PositionHours {
  total: number
  inHouse: number
  agency: number
  agencies: AgencyHours[]
}

function emptyPosition(): PositionHours {
  return { total: 0, inHouse: 0, agency: 0, agencies: [] }
}

function addAgency(list: AgencyHours[], name: string, hours: number) {
  const existing = list.find((item) => item.name === name)
  if (existing) existing.hours += hours
  else list.push({ name, hours })
}

function positionHours(assignments: Assignment[], date: string, role: Role, shift?: ShiftId): PositionHours {
  const totals = emptyPosition()
  for (const person of activeAssignments(assignments, date, shift)) {
    if (person.role !== role) continue
    const hours = hoursForLength(person.length)
    totals.total += hours
    if (person.kind === 'agency' || person.tag === 'Agency') {
      totals.agency += hours
      addAgency(totals.agencies, person.tag === 'Agency' ? 'Agency' : 'Agency', hours)
    } else {
      totals.inHouse += hours
    }
  }
  totals.agencies.sort((a, b) => b.hours - a.hours || a.name.localeCompare(b.name))
  return totals
}

export default function HoursBreakdownCard({
  assignments,
  date,
  extraHours = [],
}: {
  assignments: Assignment[]
  date: string
  extraHours?: ExtraHoursEntry[]
}) {
  const [expanded, setExpanded] = useState<Set<Role>>(new Set())
  const extras = extraHours.filter((item) => item.date === date)
  const extraInHouse = extras.filter((item) => item.kind !== 'agency').reduce((sum, item) => sum + item.hours, 0)
  const extraAgency = extras.filter((item) => item.kind === 'agency').reduce((sum, item) => sum + item.hours, 0)

  const daily = useMemo(() => {
    const byRole = Object.fromEntries(POSITIONS.map((item) => [item.key, positionHours(assignments, date, item.key)])) as Record<
      Role,
      PositionHours
    >
    const inHouse = POSITIONS.reduce((sum, item) => sum + byRole[item.key].inHouse, 0) + extraInHouse
    const agency = POSITIONS.reduce((sum, item) => sum + byRole[item.key].agency, 0) + extraAgency
    const total = inHouse + agency
    return { byRole, inHouse, agency, total, agencyPct: total ? (agency / total) * 100 : 0 }
  }, [assignments, date, extraAgency, extraInHouse])

  const allOpen = POSITIONS.every((item) => expanded.has(item.key))

  function togglePosition(role: Role) {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(role)) next.delete(role)
      else next.add(role)
      return next
    })
  }

  return (
    <section className="hours-card-v2" data-testid="hours-breakdown" aria-label="Hours breakdown">
      <header className="hours-breakdown-toolbar">
        <div>
          <p className="dash-section-kicker">Live hours</p>
          <h2>Hours Breakdown</h2>
          <p>Worked hours only. Call-offs, NCNS, and NEED rows count as 0.0h.</p>
        </div>
        <button
          type="button"
          className="hours-expand-all"
          data-testid="hours-expand-all"
          onClick={() => setExpanded(allOpen ? new Set() : new Set(POSITIONS.map((item) => item.key)))}
        >
          {allOpen ? 'Collapse all' : 'Expand all'}
        </button>
      </header>

      <div className="hours-daily-summary" data-testid="hours-daily-summary">
        <article>
          <span>Total Daily Hours</span>
          <strong>{formatHours(daily.total)}h</strong>
        </article>
        <article>
          <span>In-House Total</span>
          <strong>{formatHours(daily.inHouse)}h</strong>
        </article>
        <article className="agency">
          <span>Agency Total</span>
          <strong>{formatHours(daily.agency)}h</strong>
          <em>{daily.agencyPct.toFixed(daily.agencyPct % 1 ? 1 : 0)}% agency</em>
        </article>
      </div>

      <div className="hours-position-list">
        {POSITIONS.map((position) => {
          const totals = daily.byRole[position.key]
          const open = expanded.has(position.key)
          return (
            <article
              key={position.key}
              className={`hours-position hours-position-${position.key.toLowerCase()}${open ? ' open' : ''}`}
              data-testid={`hours-position-${position.key.toLowerCase()}`}
            >
              <button
                type="button"
                className="hours-position-toggle"
                aria-expanded={open}
                onClick={() => togglePosition(position.key)}
              >
                <span className="hours-position-accent" aria-hidden="true" />
                <span className="hours-position-copy">
                  <span className="hours-position-title">
                    <strong>{position.label}</strong>
                    <small>{position.hint}</small>
                  </span>
                  <span className="hours-position-total">{formatHours(totals.total)}h</span>
                  <span className="hours-position-split">
                    <span>{formatHours(totals.inHouse)}h In-House</span>
                    <span className="hours-agency-badge">{formatHours(totals.agency)}h Agency</span>
                  </span>
                </span>
                <span className="hours-position-affordance">
                  <span>{open ? 'Hide' : 'Details'}</span>
                  <span aria-hidden="true">{open ? '▾' : '▸'}</span>
                </span>
              </button>
              {open ? (
                <div className="hours-position-details" data-testid={`hours-position-${position.key.toLowerCase()}-details`}>
                  {SHIFTS.map((shift) => {
                    const shiftHours = positionHours(assignments, date, position.key, shift.id)
                    return (
                      <section key={shift.id} className="hours-shift-block">
                        <header>
                          <strong>{shift.label}</strong>
                          <span>{shift.hours}</span>
                          <em>{formatHours(shiftHours.total)}h</em>
                        </header>
                        <p className="hours-shift-split">
                          <span>{formatHours(shiftHours.inHouse)}h In-House</span>
                          <span className="hours-agency-badge">{formatHours(shiftHours.agency)}h Agency</span>
                        </p>
                        {shiftHours.agencies.length ? (
                          <ul className="hours-agency-list">
                            {shiftHours.agencies.map((agency) => (
                              <li key={`${shift.id}-${agency.name}`}>
                                <span>{agency.name}</span>
                                <strong>{formatHours(agency.hours)}h</strong>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="hours-agency-empty">No agency hours this shift</p>
                        )}
                      </section>
                    )
                  })}
                </div>
              ) : null}
            </article>
          )
        })}
      </div>
    </section>
  )
}
