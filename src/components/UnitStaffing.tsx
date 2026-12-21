import type { Assignment, NeedSlot, UnitRoleSheet, UnitSheet } from '../lib/types'
import { formatCount, formatNeedHours } from '../lib/staffing'

export interface StaffingActions {
  onFill: (slot: NeedSlot) => void
  onMove: (assignment: Assignment) => void
  onCallOff: (assignment: Assignment) => void
  onCancel: (assignment: Assignment) => void
  onRestore: (assignment: Assignment) => void
}

function coverageLabel(person: Assignment): string {
  if (person.tag) return person.tag
  return person.kind === 'agency' ? 'Agency' : 'Regular'
}

function needCopy(slot: NeedSlot, paired: boolean): string {
  const arrow = paired ? '↳ ' : ''
  return `${arrow}NEED ${slot.role} · ${slot.timeLabel} · ${formatNeedHours(slot.window)}`
}

export function RoleTable({
  roleSheet,
  actions,
}: {
  roleSheet: UnitRoleSheet
  actions: StaffingActions
}) {
  return (
    <div className="role-block">
      <div className="role-block-label">
        <span className={`pill pill-${roleSheet.role.toLowerCase()}`}>{roleSheet.role}</span>
      </div>
      <div className="unit-table-wrap">
        <table className="unit-table">
          <caption className="sr-only">{roleSheet.role} assignments</caption>
          <thead>
            <tr>
              <th>Assignment</th>
              <th className="col-time">Time</th>
              <th className="col-hours">Hours</th>
              <th>Type</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {roleSheet.rows.map((row) => {
              if (row.kind === 'need' && row.need) {
                const slot = row.need
                return (
                  <tr className={`need-row${row.paired ? ' paired' : ''}`} data-testid="need-row" key={row.key}>
                    <td>
                      <span className="need-copy">{needCopy(slot, row.paired)}</span>
                    </td>
                    <td className="col-time">
                      <span className="time-token">{slot.timeLabel}</span>
                    </td>
                    <td className="col-hours">{slot.hours.toFixed(1)}</td>
                    <td>
                      <span className="pill pill-shortage">Open</span>
                    </td>
                    <td>
                      <button
                        className="btn btn-fill btn-small no-print"
                        type="button"
                        data-testid="fill-shift"
                        onClick={() => actions.onFill(slot)}
                      >
                        + Fill
                      </button>
                    </td>
                  </tr>
                )
              }
              const person = row.assignment
              if (!person) return null
              const canceled = Boolean(person.canceled)
              return (
                <tr className={canceled ? 'is-canceled' : row.hours === 4 ? 'half' : undefined} key={row.key}>
                  <td>
                    <strong className="staff-name">{person.name}</strong>
                    {canceled ? <span className="pill badge-canceled">Canceled</span> : null}
                    <span className="row-meta">
                      {row.timeLabel} · {row.hours.toFixed(1)}h
                    </span>
                  </td>
                  <td className="col-time">
                    <span className="time-token">{row.timeLabel}</span>
                  </td>
                  <td className="col-hours">{row.hours.toFixed(1)}</td>
                  <td>
                    <span className={`pill ${person.kind === 'agency' ? 'pill-agency' : 'pill-regular'}`}>
                      {coverageLabel(person)}
                    </span>
                  </td>
                  <td>
                    <div className="unit-actions no-print">
                      {canceled ? (
                        <button
                          className="btn btn-primary btn-small"
                          type="button"
                          data-testid="restore-staff"
                          onClick={() => actions.onRestore(person)}
                        >
                          Restore
                        </button>
                      ) : (
                        <>
                          <button className="btn btn-ghost btn-small" type="button" onClick={() => actions.onMove(person)}>
                            Move
                          </button>
                          <button
                            className="btn btn-coral btn-small"
                            type="button"
                            onClick={() => actions.onCallOff(person)}
                          >
                            Call-Off
                          </button>
                          <button
                            className="btn btn-ghost btn-small"
                            type="button"
                            data-testid="cancel-staff"
                            onClick={() => actions.onCancel(person)}
                          >
                            Cancel
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function FloorStaffingBoard({
  sheet,
  shiftHours,
  actions,
  onAdd,
}: {
  sheet: UnitSheet
  shiftHours: string
  actions: StaffingActions
  onAdd: (floor: UnitSheet['floor']) => void
}) {
  return (
    <article className="floor-board">
      <div className="floor-head">
        <div>
          <h3>{sheet.floor}</h3>
          <p className="muted">
            Floor census {sheet.census} · {shiftHours}
          </p>
        </div>
        <button className="btn btn-primary btn-small" type="button" onClick={() => onAdd(sheet.floor)}>
          Add Staff
        </button>
      </div>
      <div className="count-row">
        {sheet.roles.map((roleSheet) => (
          <div className="count-pill" key={roleSheet.role}>
            <span className={`pill pill-${roleSheet.role.toLowerCase()}`}>{roleSheet.role}</span>
            <strong>
              {formatCount(roleSheet.scheduled)} / {formatCount(roleSheet.required)}
            </strong>
            {roleSheet.summaries.length > 0 ? (
              <div className="need-pill-stack">
                {roleSheet.summaries.map((summary) => (
                  <span className="pill pill-shortage" key={`${summary.role}-${summary.window}`}>
                    NEED {summary.count} {summary.role} · {summary.timeLabel}
                  </span>
                ))}
              </div>
            ) : (
              <span className="status-ok">Covered</span>
            )}
          </div>
        ))}
      </div>
      {sheet.roles.map((roleSheet) => (
        <RoleTable key={roleSheet.role} roleSheet={roleSheet} actions={actions} />
      ))}
    </article>
  )
}
