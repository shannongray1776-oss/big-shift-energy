import { useEffect, useRef, useState } from 'react'
import { PaShiftBadge } from './PaRatioBadge'
import { CANCELED_BADGE, canceledRowClass, restoreActionLabel } from '../lib/canceledStaff'
import { agencyPortalLabel } from '../lib/coverage'
import { isOffDuty, SHIFTS } from '../lib/staffing'
import type { PaShiftCompliance } from '../lib/paRatios'
import type { AgencyName, Assignment, BoardRow, NeedSlot, RoleBlock, ShiftBoard, ShiftId, ZoneBlock } from '../lib/types'

export interface StaffingActions {
  onFill: (slot: NeedSlot) => void
  onMove: (assignment: Assignment) => void
  onCallOff: (assignment: Assignment) => void
  onNcns: (assignment: Assignment) => void
  onCancel: (assignment: Assignment) => void
  onRestore: (assignment: Assignment) => void
  onEdit: (assignment: Assignment) => void
  onRemove?: (assignment: Assignment) => void
  onSwitchRole?: (assignment: Assignment) => void
  onUrgentNeed?: (slot: NeedSlot) => void
  onPostAgency?: (slot: NeedSlot, agencies: AgencyName[]) => void
  hidePto?: boolean
  readOnly?: boolean
}

function statusTag(person: Assignment, hidePto = false): string | null {
  if (person.canceled) return CANCELED_BADGE
  if (person.ncns) return 'NCNS'
  if (person.calledOff) return 'Call-Off'
  if (person.pto) return hidePto ? 'Off' : person.ptoKind === 'Unpaid Time Off' ? 'Unpaid' : 'PTO'
  if (person.kind === 'agency' || person.tag === 'Agency') return 'Agency'
  if (person.length === 0.5) return 'Half'
  return null
}

function StaffMenu({ person, actions }: { person: Assignment; actions: StaffingActions }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const inactive = isOffDuty(person)

  useEffect(() => {
    if (!open) return
    const onDoc = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  return (
    <div className="row-menu" ref={ref}>
      <button
        className="menu-btn"
        type="button"
        aria-label={`Actions for ${person.name}`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        Actions ▾
      </button>
      {open ? (
        <div className="menu-pop" role="menu">
          {inactive ? (
            <button
              type="button"
              role="menuitem"
              data-testid="restore-staff"
              onClick={() => {
                setOpen(false)
                actions.onRestore(person)
              }}
            >
              {restoreActionLabel(person)}
            </button>
          ) : (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  actions.onCallOff(person)
                }}
              >
                Call Off
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  actions.onNcns(person)
                }}
              >
                NCNS
              </button>
              <button
                type="button"
                role="menuitem"
                data-testid="cancel-staff"
                onClick={() => {
                  setOpen(false)
                  actions.onCancel(person)
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  actions.onMove(person)
                }}
              >
                Move Unit / Shift
              </button>
              {actions.onSwitchRole && person.kind !== 'agency' && person.tag !== 'Agency' ? (
                <button
                  type="button"
                  role="menuitem"
                  data-testid="switch-role"
                  onClick={() => {
                    setOpen(false)
                    actions.onSwitchRole?.(person)
                  }}
                >
                  Switch Role
                </button>
              ) : null}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  actions.onEdit(person)
                }}
              >
                Edit
              </button>
              {actions.onRemove ? (
                <button
                  type="button"
                  role="menuitem"
                  data-testid="remove-staff"
                  onClick={() => {
                    setOpen(false)
                    actions.onRemove?.(person)
                  }}
                >
                  Remove
                </button>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  )
}

function StaffTableRow({ row, actions }: { row: BoardRow; actions: StaffingActions }) {
  const person = row.assignment
  if (!person) return null
  const tag = statusTag(person, actions.hidePto)
  const inactive = isOffDuty(person)
  const canceled = Boolean(person.canceled)
  const tagClass = canceled ? 'tag-canceled' : `tag-${(tag ?? '').toLowerCase().replace(/[^a-z]/g, '')}`
  return (
    <tr
      className={`grid-row${person.length === 0.5 ? ' half' : ''}${inactive ? ' is-inactive' : ''}${canceledRowClass(person)}${person.kind === 'agency' ? ' agency' : ''}`}
      data-testid={canceled ? 'canceled-staff-row' : undefined}
      data-status={canceled ? 'canceled' : undefined}
    >
      <td className="col-name">
        <span className="staff-name">{person.name}</span>
        {tag ? <span className={`status-tag staff-inline-tag ${tagClass}`}>{tag}</span> : null}
        {person.agencyName ? <span className="status-tag">{person.agencyName}</span> : null}
        {person.customTag ? <span className="status-tag">{person.customTag}</span> : null}
      </td>
      <td className="col-role">
        <span className={`role-badge role-${person.role.toLowerCase()}`}>{person.role}</span>
      </td>
      <td className="col-hours tabular">{row.timeLabel}</td>
      <td className="col-tag">
        {tag ? <span className={`status-tag ${tagClass}`}>{tag}</span> : null}
      </td>
      <td className="col-actions">
        {actions.readOnly ? null : (
          <>
            {canceled ? (
              <button
                className="undo-cancel-btn"
                type="button"
                data-testid="undo-cancel"
                onClick={() => actions.onRestore(person)}
              >
                Undo Cancel
              </button>
            ) : null}
            <StaffMenu person={person} actions={actions} />
          </>
        )}
      </td>
    </tr>
  )
}

function NeedMenu({ slot, actions }: { slot: NeedSlot; actions: StaffingActions }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  if (actions.readOnly) {
    return null
  }

  if (!actions.onUrgentNeed && !actions.onPostAgency) {
    return (
      <button className="btn btn-fill btn-tiny" type="button" data-testid="fill-shift" onClick={() => actions.onFill(slot)}>
        + Fill
      </button>
    )
  }

  return (
    <div className="need-actions">
      <button className="btn btn-fill btn-tiny" type="button" data-testid="fill-shift" onClick={() => actions.onFill(slot)}>
        + Fill
      </button>
      <div className="row-menu" ref={ref}>
        <button
          className="menu-btn"
          type="button"
          aria-label={`Need actions for ${slot.role} ${slot.timeLabel}`}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          Actions ▾
        </button>
        {open ? (
          <div className="menu-pop" role="menu">
            {actions.onUrgentNeed ? (
              <button
                type="button"
                role="menuitem"
                data-testid="post-urgent-need"
                onClick={() => {
                  setOpen(false)
                  actions.onUrgentNeed?.(slot)
                }}
              >
                Post Urgent Need
              </button>
            ) : null}
            {actions.onPostAgency ? (
              <>
                <button
                  type="button"
                  role="menuitem"
                  data-testid="post-allshifts"
                  onClick={() => {
                    setOpen(false)
                    actions.onPostAgency?.(slot, ['AllShifts'])
                  }}
                >
                  Post to {agencyPortalLabel('AllShifts')}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  data-testid="post-eshyft"
                  onClick={() => {
                    setOpen(false)
                    actions.onPostAgency?.(slot, ['Eshyft'])
                  }}
                >
                  Post to {agencyPortalLabel('Eshyft')}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  data-testid="post-both-agencies"
                  onClick={() => {
                    setOpen(false)
                    actions.onPostAgency?.(slot, ['AllShifts', 'Eshyft'])
                  }}
                >
                  Post to both agencies
                </button>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}

function NeedTableRow({ slot, actions }: { slot: NeedSlot; actions: StaffingActions }) {
  return (
    <tr className="grid-row need-row" data-testid="need-row">
      <td className="col-name" colSpan={3}>
        <span className="need-copy">{slot.detail ?? `NEED ${slot.role} · ${slot.timeLabel}`}</span>
      </td>
      <td className="col-tag">
        <span className="status-tag tag-need">NEED</span>
      </td>
      <td className="col-actions">
        <NeedMenu slot={slot} actions={actions} />
      </td>
    </tr>
  )
}

function RoleRows({ block, actions }: { block: RoleBlock; actions: StaffingActions }) {
  return (
    <>
      {block.rows.map((row) =>
        row.kind === 'need' && row.need ? (
          <NeedTableRow key={row.key} slot={row.need} actions={actions} />
        ) : (
          <StaffTableRow key={row.key} row={row} actions={actions} />
        ),
      )}
    </>
  )
}

function ZoneTable({ block, actions }: { block: ZoneBlock; actions: StaffingActions }) {
  return (
    <section className="zone-block">
      <h4>{block.zone === 'House' ? 'HOUSE (WHOLE BUILDING)' : block.zone.toUpperCase()}</h4>
      <table className="enterprise-grid">
        <thead>
          <tr>
            <th>Staff</th>
            <th>Role</th>
            <th>Hours</th>
            <th>Tag</th>
            <th> </th>
          </tr>
        </thead>
        <tbody>
          {block.roles.map((role) => (
            <RoleRows key={`${block.zone}-${role.role}-${role.required}-${role.hours}`} block={role} actions={actions} />
          ))}
        </tbody>
      </table>
    </section>
  )
}

export default function ThreeShiftBoard({
  boards,
  mobileShift,
  onMobileShift,
  actions,
  compact = false,
  paByShift,
  focusShift = false,
}: {
  boards: ShiftBoard[]
  mobileShift: ShiftId
  onMobileShift: (shift: ShiftId) => void
  actions: StaffingActions
  compact?: boolean
  paByShift?: Record<ShiftId, PaShiftCompliance>
  focusShift?: boolean
}) {
  const visibleBoards = focusShift ? boards.filter((board) => board.shift === mobileShift) : boards
  return (
    <div className={`shift-board${compact ? ' is-compact' : ''}${focusShift ? ' is-focus' : ''}`} data-testid="daily-schedule">
      {compact ? null : (
        <div className={`shift-switch${focusShift ? ' shift-seg' : ''}`} role="tablist" aria-label="Shift">
          {SHIFTS.map((item) => {
            const board = boards.find((entry) => entry.shift === item.id)
            return (
              <button
                key={item.id}
                className={`${focusShift ? '' : 'text-tab'}${mobileShift === item.id ? ' active' : ''}`}
                type="button"
                onClick={() => onMobileShift(item.id)}
              >
                {focusShift ? <i className={`cov-dot${board?.header.short ? ' gap' : ''}`} /> : null}
                {focusShift ? `${item.id === '3' ? 'Night' : item.label} ${item.hours}` : item.short}
              </button>
            )
          })}
        </div>
      )}
      <div className="shift-columns">
        {visibleBoards.map((board) => {
          const meta = SHIFTS.find((item) => item.id === board.shift) ?? SHIFTS[0]
          const pa = paByShift?.[board.shift]
          return (
            <article
              key={board.shift}
              className={`shift-column${mobileShift === board.shift || focusShift ? ' is-mobile-active' : ''}`}
            >
              <header className="shift-column-head shift-summary-card">
                <div>
                  <h3>{meta.short}</h3>
                  <p className="tabular shift-summary-copy">{board.header.summary}</p>
                  {pa ? <PaShiftBadge compliance={pa} /> : null}
                </div>
                <span className={`status-dot${board.header.short ? ' short' : ' ok'}`} title={board.header.short ? 'Short' : 'Covered'} />
              </header>
              <ZoneTable block={board.house} actions={actions} />
              {board.floors.map((floor) => (
                <ZoneTable key={floor.zone} block={floor} actions={actions} />
              ))}
            </article>
          )
        })}
      </div>
    </div>
  )
}
