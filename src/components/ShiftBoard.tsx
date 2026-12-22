import { useEffect, useRef, useState } from 'react'
import { formatCount, SHIFTS } from '../lib/staffing'
import type { Assignment, BoardRow, NeedSlot, RoleBlock, ShiftBoard, ShiftId, ZoneBlock } from '../lib/types'

export interface StaffingActions {
  onFill: (slot: NeedSlot) => void
  onMove: (assignment: Assignment) => void
  onCallOff: (assignment: Assignment) => void
  onCancel: (assignment: Assignment) => void
  onRestore: (assignment: Assignment) => void
}

function NeedCard({ slot, onFill }: { slot: NeedSlot; onFill: (slot: NeedSlot) => void }) {
  return (
    <article className="need-card" data-testid="need-row">
      <div>
        <strong>{slot.detail ?? `NEED · ${slot.role}`}</strong>
        <p>
          {slot.zone} · {slot.timeLabel} · {slot.hours.toFixed(1)}h
        </p>
      </div>
      <button className="btn btn-fill btn-small" type="button" data-testid="fill-shift" onClick={() => onFill(slot)}>
        + Fill
      </button>
    </article>
  )
}

function StaffMenu({
  person,
  actions,
}: {
  person: Assignment
  actions: StaffingActions
}) {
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

  if (person.canceled) {
    return (
      <button className="btn btn-primary btn-small" type="button" data-testid="restore-staff" onClick={() => actions.onRestore(person)}>
        Restore
      </button>
    )
  }

  return (
    <div className="row-menu" ref={ref}>
      <button
        className="menu-btn"
        type="button"
        aria-label={`Actions for ${person.name}`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        •••
      </button>
      {open ? (
        <div className="menu-pop" role="menu">
          {person.role !== 'RN' ? (
            <button type="button" role="menuitem" onClick={() => { setOpen(false); actions.onMove(person) }}>
              Move
            </button>
          ) : null}
          <button type="button" role="menuitem" onClick={() => { setOpen(false); actions.onCallOff(person) }}>
            Call Off
          </button>
          <button type="button" role="menuitem" data-testid="cancel-staff" onClick={() => { setOpen(false); actions.onCancel(person) }}>
            Cancel
          </button>
        </div>
      ) : null}
    </div>
  )
}

function StaffCard({ row, actions }: { row: BoardRow; actions: StaffingActions }) {
  const person = row.assignment
  if (!person) return null
  const half = person.length === 0.5
  const agency = person.kind === 'agency' || person.tag === 'Agency'
  return (
    <article className={`staff-row${half ? ' half' : ''}${person.canceled ? ' is-canceled' : ''}${agency ? ' agency' : ''}`}>
      <div className="staff-row-main">
        <strong className="staff-name">{person.name}</strong>
        <div className="staff-row-meta">
          <span className={`pill pill-${person.role.toLowerCase()}`}>{person.role}</span>
          <span className="time-token">{row.timeLabel}</span>
          {agency ? <span className="pill pill-agency">Agency</span> : null}
          {person.canceled ? <span className="pill badge-canceled">Canceled</span> : null}
        </div>
      </div>
      <StaffMenu person={person} actions={actions} />
    </article>
  )
}

function RoleSection({ block, actions }: { block: RoleBlock; actions: StaffingActions }) {
  const groups: BoardRow[][] = []
  for (const row of block.rows) {
    const last = groups[groups.length - 1]
    if (row.groupId && last?.[0]?.groupId === row.groupId) last.push(row)
    else groups.push([row])
  }

  return (
    <div className="role-section">
      <div className="role-section-head">
        <span className={`pill pill-${block.role.toLowerCase()}`}>{block.role === 'CNA' ? 'CNA / Aide' : block.role}</span>
        {block.required > 0 ? (
          <span className={block.scheduled + 1e-9 >= block.required ? 'status-ok' : 'status-short'}>
            {formatCount(block.scheduled)} / {formatCount(block.required)}
          </span>
        ) : (
          <span className="status-short">{formatCount(block.hours)}h</span>
        )}
      </div>
      <div className="staff-stack">
        {groups.map((group) => (
          <div className={group.length > 1 || group[0]?.paired ? 'half-group' : undefined} key={group.map((row) => row.key).join('-')}>
            {group.map((row) =>
              row.kind === 'need' && row.need ? (
                <NeedCard key={row.key} slot={row.need} onFill={actions.onFill} />
              ) : (
                <StaffCard key={row.key} row={row} actions={actions} />
              ),
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

function ZoneSection({ block, actions }: { block: ZoneBlock; actions: StaffingActions }) {
  return (
    <section className="zone-section">
      <h4>{block.zone === 'House' ? 'House (Whole Building)' : block.zone}</h4>
      {block.roles.map((role) => (
        <RoleSection key={`${block.zone}-${role.role}-${role.required}`} block={role} actions={actions} />
      ))}
    </section>
  )
}

export default function ThreeShiftBoard({
  boards,
  mobileShift,
  onMobileShift,
  actions,
}: {
  boards: ShiftBoard[]
  mobileShift: ShiftId
  onMobileShift: (shift: ShiftId) => void
  actions: StaffingActions
}) {
  return (
    <div className="shift-board">
      <div className="shift-switch" role="tablist" aria-label="Shift">
        {SHIFTS.map((item) => (
          <button
            key={item.id}
            className={`chip${mobileShift === item.id ? ' active' : ''}`}
            type="button"
            onClick={() => onMobileShift(item.id)}
          >
            {item.short}
          </button>
        ))}
      </div>
      <div className="shift-columns">
        {boards.map((board) => {
          const meta = SHIFTS.find((item) => item.id === board.shift) ?? SHIFTS[0]
          return (
            <article
              key={board.shift}
              className={`shift-column${mobileShift === board.shift ? ' is-mobile-active' : ''}`}
            >
              <header className="shift-column-head">
                <div>
                  <h3>{meta.short}</h3>
                  <p>{board.header.summary}</p>
                </div>
                <span className={`status-dot${board.header.short ? ' short' : ' ok'}`} title={board.header.short ? 'Short' : 'Covered'} />
              </header>
              <ZoneSection block={board.house} actions={actions} />
              {board.floors.map((floor) => (
                <ZoneSection key={floor.zone} block={floor} actions={actions} />
              ))}
            </article>
          )
        })}
      </div>
    </div>
  )
}
