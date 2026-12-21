import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import BrandMark from '../components/BrandMark'
import FillShiftModal from '../components/FillShiftModal'
import MasterScheduleModal, { type LoadedSchedule } from '../components/MasterScheduleModal'
import Modal from '../components/Modal'
import MonthCalendar from '../components/MonthCalendar'
import FloorStaffingBoard, { RoleTable } from '../components/UnitStaffing'
import WalkthroughModal from '../components/WalkthroughModal'
import { DEFAULT_LEAD_INTEREST } from '../lib/leads'
import {
  SAMPLE_DATES,
  clearDemoState,
  createSeedState,
  describeDate,
  loadDemoState,
  saveDemoState,
} from '../data/sample'
import { DEMO_MONTH, countMonthNeeds, datesInMonth } from '../lib/masterSchedule'
import {
  FACILITY_BEDS,
  FACILITY_NAME,
  FLOORS,
  PA_PPD_MINIMUM,
  ROLES,
  SHIFTS,
  STARTING_CENSUS,
  activeAssignments,
  buildUnitSheets,
  dayMetrics,
  downloadTextFile,
  formatHours,
  formatPpd,
  groupCallOffs,
  hoursForLength,
  kindForTag,
  nextSampleDate,
  ppdGaugeTone,
  shiftLabel,
  windowLabel,
  zoneSheetCsv,
} from '../lib/staffing'
import type {
  Assignment,
  CallOffRecord,
  CensusScope,
  CoverageTag,
  DemoState,
  DemoTab,
  Floor,
  NeedSlot,
  Role,
  ShiftId,
  ShiftLength,
  ShiftWindow,
  StaffKind,
  ViewerRole,
} from '../lib/types'

type ModalKind = 'add' | 'move' | 'calloff' | 'census' | 'zone' | 'schedule' | null

const DATE_IDS = SAMPLE_DATES.map((item) => item.iso)

export default function DemoPage() {
  const [state, setState] = useState<DemoState>(() => loadDemoState())
  const [viewer, setViewer] = useState<ViewerRole>('admin')
  const [date, setDate] = useState(SAMPLE_DATES[0].iso)
  const [shift, setShift] = useState<ShiftId>('2')
  const [tab, setTab] = useState<DemoTab>('board')
  const [modal, setModal] = useState<ModalKind>(null)
  const [selected, setSelected] = useState<Assignment | null>(null)
  const [fillSlot, setFillSlot] = useState<NeedSlot | null>(null)
  const [addFloor, setAddFloor] = useState<Floor>('2nd Floor')
  const [toast, setToast] = useState('')
  const [walkthroughOpen, setWalkthroughOpen] = useState(false)

  const census = state.censusByDate[date] ?? 84
  const metrics = useMemo(
    () => dayMetrics(state.assignments, date, census, shift),
    [state.assignments, date, census, shift],
  )
  const groupedCallOffs = useMemo(() => groupCallOffs(state.callOffs), [state.callOffs])
  const sheets = useMemo(
    () => buildUnitSheets(state.assignments, date, shift, census),
    [state.assignments, date, shift, census],
  )
  const monthNeeds = useMemo(() => {
    if (!state.calendarMonth) return null
    return countMonthNeeds(state.assignments, datesInMonth(state.calendarMonth), state.censusByDate)
  }, [state.assignments, state.calendarMonth, state.censusByDate])
  const selectedDate = describeDate(date)
  const selectedShift = SHIFTS.find((item) => item.id === shift) ?? SHIFTS[0]
  const staffingActions = {
    onFill: (slot: NeedSlot) => {
      setFillSlot(slot)
    },
    onMove: (person: Assignment) => {
      setSelected(person)
      openModal('move')
    },
    onCallOff: (person: Assignment) => {
      setSelected(person)
      openModal('calloff')
    },
    onCancel: (person: Assignment) => cancelStaff(person),
    onRestore: (person: Assignment) => restoreStaff(person),
  }
  const visibleTab: DemoTab = viewer === 'supervisor' ? 'board' : tab

  useEffect(() => {
    saveDemoState(state)
  }, [state])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 2400)
    return () => window.clearTimeout(timer)
  }, [toast])

  function showToast(message: string) {
    setToast(message)
  }

  function openModal(next: ModalKind) {
    setToast('')
    setModal(next)
  }

  function resetDemo() {
    clearDemoState()
    setState(createSeedState())
    setDate(SAMPLE_DATES[0].iso)
    setShift('2')
    setTab('board')
    setViewer('admin')
    setFillSlot(null)
    setAddFloor('2nd Floor')
    setModal(null)
    showToast('Demo data reset to the Oakridge Meadows sample.')
  }

  function addStaff(input: {
    name: string
    role: Role
    floor: Floor
    shift: ShiftId
    length: ShiftLength
    kind: StaffKind
    window?: ShiftWindow
    tag?: CoverageTag
  }) {
    const tag = input.tag
    const assignment: Assignment = {
      id: `asg-live-${Date.now()}`,
      name: input.name.trim(),
      role: input.role,
      floor: input.floor,
      shift: input.shift,
      date,
      length: input.length,
      kind: tag ? kindForTag(tag) : input.kind,
      window: input.length === 0.5 ? (input.window ?? 'early') : 'full',
      calledOff: false,
      canceled: false,
      tag,
    }
    setState((current) => ({ ...current, assignments: [...current.assignments, assignment] }))
    setModal(null)
    showToast(`${assignment.name} added to ${assignment.floor}.`)
  }

  function fillNeed(slot: NeedSlot, person: { name: string; tag: CoverageTag }) {
    const assignment: Assignment = {
      id: `asg-fill-${Date.now()}`,
      name: person.name.trim(),
      role: slot.role,
      floor: slot.floor,
      shift: slot.shift,
      date: slot.date,
      length: slot.window === 'full' ? 1 : 0.5,
      window: slot.window,
      kind: kindForTag(person.tag),
      tag: person.tag,
      calledOff: false,
      canceled: false,
    }
    setState((current) => ({ ...current, assignments: [...current.assignments, assignment] }))
    setFillSlot(null)
    showToast(`${assignment.name} filled ${slot.timeLabel} on ${slot.floor}.`)
  }

  function cancelStaff(assignment: Assignment) {
    setState((current) => ({
      ...current,
      assignments: current.assignments.map((item) =>
        item.id === assignment.id ? { ...item, canceled: true } : item,
      ),
    }))
    showToast(`${assignment.name} canceled. Hours and PPD updated. Call-off tracker was not changed.`)
  }

  function restoreStaff(assignment: Assignment) {
    setState((current) => ({
      ...current,
      assignments: current.assignments.map((item) =>
        item.id === assignment.id ? { ...item, canceled: false } : item,
      ),
    }))
    showToast(`${assignment.name} restored to the shift.`)
  }

  function applySchedule(loaded: LoadedSchedule) {
    setState((current) => {
      const censusByDate = { ...current.censusByDate }
      for (const iso of datesInMonth(DEMO_MONTH)) {
        if (censusByDate[iso] === undefined) censusByDate[iso] = STARTING_CENSUS
      }
      return {
        ...current,
        assignments: loaded.assignments,
        censusByDate,
        calendarMonth: DEMO_MONTH,
        scheduleLabel: loaded.label,
      }
    })
    setDate('2026-12-21')
    setShift('2')
    setTab('board')
    showToast('December calendar loaded. 2nd shift on the 21st shows the open LPN and unpaired CNA half.')
  }

  function moveStaff(assignmentId: string, floor: Floor) {
    setState((current) => ({
      ...current,
      assignments: current.assignments.map((assignment) =>
        assignment.id === assignmentId ? { ...assignment, floor } : assignment,
      ),
    }))
    setModal(null)
    setSelected(null)
    showToast(`Moved to ${floor}. Floor counts updated.`)
  }

  function markCallOff(assignment: Assignment) {
    const record: CallOffRecord = {
      id: `co-live-${Date.now()}`,
      name: assignment.name,
      role: assignment.role,
      date: assignment.date,
      shift: assignment.shift,
      floor: assignment.floor,
      source: 'live',
    }
    setState((current) => ({
      ...current,
      assignments: current.assignments.map((item) =>
        item.id === assignment.id ? { ...item, calledOff: true } : item,
      ),
      callOffs: [record, ...current.callOffs],
    }))
    setModal(null)
    setSelected(null)
    showToast(`${assignment.name} marked called off.`)
  }

  function updateCensus(nextCensus: number, scope: CensusScope) {
    setState((current) => {
      const censusByDate = { ...current.censusByDate }
      const dateIds = current.calendarMonth ? datesInMonth(current.calendarMonth) : DATE_IDS
      for (const sampleDate of dateIds) {
        if (scope === 'day' && sampleDate !== date) continue
        if (scope === 'following' && sampleDate < date) continue
        censusByDate[sampleDate] = nextCensus
      }
      return { ...current, censusByDate }
    })
    setModal(null)
    showToast(
      scope === 'day'
        ? `Census updated to ${nextCensus} for this day only.`
        : `Census updated to ${nextCensus} for this day and following days.`,
    )
  }

  function rolloverSchedule() {
    const dateIds = state.calendarMonth ? datesInMonth(state.calendarMonth) : DATE_IDS
    const nextDate = nextSampleDate(date, dateIds)
    if (!nextDate) {
      showToast(
        state.calendarMonth
          ? 'This is the last day of the loaded month.'
          : 'This sample week ends on Dec 23. Reset the demo to roll again.',
      )
      return
    }
    setState((current) => {
      const kept = current.assignments.filter((assignment) => assignment.date !== nextDate)
      const copied = current.assignments
        .filter((assignment) => assignment.date === date)
        .map((assignment, index) => ({
          ...assignment,
          id: `asg-roll-${nextDate}-${index}-${Date.now()}`,
          date: nextDate,
        }))
      return { ...current, assignments: [...kept, ...copied] }
    })
    showToast(`Rolled ${selectedDate.label} staffing onto the next sample day.`)
  }

  function exportExcel() {
    const csv = zoneSheetCsv(state.assignments, date, shift, census)
    downloadTextFile(`oakridge-zone-sheet-or-schedule-${date}-shift-${shift}.csv`, csv, 'text/csv;charset=utf-8')
    showToast('Zone sheet / master schedule Excel downloaded.')
  }

  return (
    <div className="demo-shell">
      <header className="demo-top">
        <div className="wrap demo-top-inner">
          <Link className="brand" to="/">
            <BrandMark />
            <span>
              Big Shift Energy
              <small>Interactive white-label demo</small>
            </span>
          </Link>
          <div className="hero-actions" style={{ marginTop: 0 }}>
            <Link className="btn btn-ghost btn-small" to="/">
              Back to site
            </Link>
            <button
              className="btn btn-ghost btn-small"
              type="button"
              onClick={() => setWalkthroughOpen(true)}
            >
              Book a walkthrough
            </button>
            <button className="btn btn-primary btn-small" type="button" onClick={resetDemo}>
              Reset Demo Data
            </button>
          </div>
        </div>
      </header>

      <div className="role-banner">
        <div className="wrap role-banner-inner">
          <div>
            <strong>{viewer === 'admin' ? 'Admin View' : 'Floor Supervisor View'}</strong>
            <p className="muted">
              {viewer === 'admin' ? 'Census, PPD, and agency hours' : 'Floor moves, coverage, and call-offs'}
            </p>
          </div>
          <div className="role-toggle" role="group" aria-label="Demo role">
            <button
              className={`role-btn${viewer === 'admin' ? ' active' : ''}`}
              type="button"
              onClick={() => setViewer('admin')}
            >
              Admin View
            </button>
            <button
              className={`role-btn${viewer === 'supervisor' ? ' active' : ''}`}
              type="button"
              onClick={() => setViewer('supervisor')}
            >
              Floor Supervisor View
            </button>
          </div>
        </div>
      </div>

      <div className="wrap demo-controls">
        <div>
          <p className="preview-kicker">{FACILITY_NAME}</p>
          <strong>
            {FACILITY_BEDS} beds · Sample census {census} · {selectedDate.weekday}
          </strong>
        </div>
        {state.calendarMonth && monthNeeds ? (
          <div className="demo-calendar">
            <p className="muted">
              {state.scheduleLabel ? `${state.scheduleLabel} · ` : ''}
              {monthNeeds.total} open NEED shifts this month · RN {monthNeeds.byRole.RN} · LPN {monthNeeds.byRole.LPN} ·
              CNA {monthNeeds.byRole.CNA}
            </p>
            <MonthCalendar
              month={state.calendarMonth}
              selected={date}
              needByDate={monthNeeds.byDate}
              onSelect={setDate}
            />
          </div>
        ) : (
          <div className="chip-row" aria-label="Sample dates">
            {SAMPLE_DATES.map((item) => (
              <button
                key={item.iso}
                className={`chip${date === item.iso ? ' active' : ''}`}
                type="button"
                onClick={() => setDate(item.iso)}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
        <div className="chip-row" aria-label="Shifts">
          {SHIFTS.map((item) => (
            <button
              key={item.id}
              className={`chip${shift === item.id ? ' active' : ''}`}
              type="button"
              onClick={() => setShift(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <main className="wrap demo-main">
        {viewer === 'admin' ? (
          <section className="metric-grid" aria-label="Admin dashboard">
            <article className="metric-card">
              <div className="metric-top">
                <h3>Census</h3>
                <button className="btn btn-ghost btn-small" type="button" onClick={() => openModal('census')}>
                  Update Census
                </button>
              </div>
              <div className="big-number">{census}</div>
            </article>

            <article className="metric-card">
              <h3>PPD and state ratio</h3>
              <div className="big-number">{formatPpd(metrics.ppd)}</div>
              <PpdGauge ppd={metrics.ppd} />
              <p className="muted">{formatHours(metrics.totalHours)} nursing hours</p>
            </article>

            <article className="metric-card">
              <h3>Regular vs agency hours</h3>
              <HoursBars metrics={metrics} />
            </article>
          </section>
        ) : (
          <section className="panel">
            <h3>Floor coverage for {selectedShift.label}</h3>
            <p className="muted">{selectedShift.hours}</p>
          </section>
        )}

        <div className="demo-tabs">
          <div className="tab-row">
            <button className={`tab${visibleTab === 'board' ? ' active' : ''}`} type="button" onClick={() => setTab('board')}>
              Daily Staffing
            </button>
            {viewer === 'admin' ? (
              <button
                className={`tab${visibleTab === 'calloffs' ? ' active' : ''}`}
                type="button"
                onClick={() => setTab('calloffs')}
              >
                Call-Off Tracker
              </button>
            ) : null}
          </div>
          <div className="hero-actions" style={{ marginTop: 0 }}>
            <button
              className="btn btn-ghost btn-small"
              type="button"
              onClick={() => {
                setAddFloor('1st Floor')
                openModal('add')
              }}
            >
              Add Staff
            </button>
            <button className="btn btn-ghost btn-small" type="button" onClick={() => openModal('zone')}>
              Zone Sheet / Schedule
            </button>
            <button
              className="btn btn-navy btn-small"
              type="button"
              data-testid="upload-master-schedule"
              onClick={() => openModal('schedule')}
            >
              Upload Master Schedule
            </button>
            <button className="btn btn-ghost btn-small" type="button" onClick={exportExcel}>
              Export Excel
            </button>
            {viewer === 'admin' ? (
              <button className="btn btn-navy btn-small" type="button" onClick={rolloverSchedule}>
                Roll schedule forward
              </button>
            ) : null}
          </div>
        </div>

        {visibleTab === 'board' ? (
          <section className="board-grid">
            {sheets.map((sheet) => (
              <FloorStaffingBoard
                key={sheet.floor}
                sheet={sheet}
                shiftHours={`${selectedShift.label} · ${selectedShift.hours}`}
                actions={staffingActions}
                onAdd={(floor) => {
                  setAddFloor(floor)
                  setSelected(null)
                  openModal('add')
                }}
              />
            ))}
          </section>
        ) : (
          <section className="panel">
            <h3>Call-off tracker</h3>
            <p className="muted">Repeat and misspelled names are grouped automatically.</p>
            <div className="calloff-list">
              {groupedCallOffs.map((group) => (
                <article className="calloff-card" key={group.key}>
                  <div className="preview-top">
                    <div>
                      <strong>
                        {group.displayName} · {group.role}
                      </strong>
                      <p className="muted">{group.count} call-off{group.count === 1 ? '' : 's'}</p>
                    </div>
                    {group.count >= 3 ? <span className="need-badge">Repeat pattern</span> : null}
                  </div>
                  {group.variants.length > 1 ? (
                    <p className="variant-note">Grouped spellings: {group.variants.join(', ')}</p>
                  ) : null}
                  <ul>
                    {group.records.map((record) => (
                      <li key={record.id}>
                        {record.date} · {shiftLabel(record.shift)} · {record.floor}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>

      {modal === 'add' ? (
        <AddStaffModal
          defaultFloor={addFloor}
          defaultShift={shift}
          onClose={() => setModal(null)}
          onSave={addStaff}
        />
      ) : null}

      {modal === 'move' && selected ? (
        <Modal title={`Move ${selected.name}`} onClose={() => setModal(null)}>
          <p className="muted" style={{ margin: '12px 0' }}>
            Currently on {selected.floor}. Counts update as soon as you move.
          </p>
          <div className="form-actions">
            {FLOORS.filter((floor) => floor !== selected.floor).map((floor) => (
              <button key={floor} className="btn btn-primary" type="button" onClick={() => moveStaff(selected.id, floor)}>
                Move to {floor}
              </button>
            ))}
          </div>
        </Modal>
      ) : null}

      {modal === 'calloff' && selected ? (
        <Modal title={`Mark ${selected.name} called off`} onClose={() => setModal(null)}>
          <p className="muted" style={{ margin: '12px 0' }}>
            This removes the shift from the board, drops the floor count, and adds the call-off to the tracker.
          </p>
          <div className="form-actions">
            <button className="btn btn-coral" type="button" onClick={() => markCallOff(selected)}>
              Confirm call-off
            </button>
          </div>
        </Modal>
      ) : null}

      {modal === 'census' ? (
        <CensusModal current={census} onClose={() => setModal(null)} onSave={updateCensus} />
      ) : null}

      {modal === 'zone' ? (
        <ZoneSheetModal
          assignments={state.assignments}
          date={date}
          dateLabel={selectedDate.label}
          shift={shift}
          census={census}
          actions={staffingActions}
          onClose={() => setModal(null)}
        />
      ) : null}

      {modal === 'schedule' ? (
        <MasterScheduleModal
          censusByDate={state.censusByDate}
          selectedDate={date}
          onClose={() => setModal(null)}
          onApply={applySchedule}
          onSelectDate={(iso) => {
            setDate(iso)
            setShift('2')
          }}
        />
      ) : null}

      {fillSlot ? (
        <FillShiftModal
          slot={fillSlot}
          assignments={state.assignments}
          onClose={() => setFillSlot(null)}
          onSave={(person) => fillNeed(fillSlot, person)}
        />
      ) : null}

      {toast && !modal ? <div className="toast">{toast}</div> : null}

      {walkthroughOpen ? (
        <WalkthroughModal interest={DEFAULT_LEAD_INTEREST} onClose={() => setWalkthroughOpen(false)} />
      ) : null}
    </div>
  )
}

function AddStaffModal({
  defaultFloor,
  defaultShift,
  onClose,
  onSave,
}: {
  defaultFloor: Floor
  defaultShift: ShiftId
  onClose: () => void
  onSave: (input: {
    name: string
    role: Role
    floor: Floor
    shift: ShiftId
    length: ShiftLength
    kind: StaffKind
    window?: ShiftWindow
  }) => void
}) {
  const [name, setName] = useState('')
  const [role, setRole] = useState<Role>('CNA')
  const [floor, setFloor] = useState<Floor>(defaultFloor)
  const [shift, setShift] = useState<ShiftId>(defaultShift)
  const [length, setLength] = useState<ShiftLength>(1)
  const [window, setWindow] = useState<ShiftWindow>('early')
  const [kind, setKind] = useState<StaffKind>('regular')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim()) return
    onSave({ name, role, floor, shift, length, kind, window: length === 0.5 ? window : 'full' })
  }

  return (
    <Modal title="Add Staff" onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ marginTop: 16 }}>
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="staff-name">Name</label>
            <input id="staff-name" required value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="staff-role">Role</label>
            <select id="staff-role" value={role} onChange={(event) => setRole(event.target.value as Role)}>
              {ROLES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="staff-floor">Floor</label>
            <select id="staff-floor" value={floor} onChange={(event) => setFloor(event.target.value as Floor)}>
              {FLOORS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="staff-shift">Shift</label>
            <select id="staff-shift" value={shift} onChange={(event) => setShift(event.target.value as ShiftId)}>
              {SHIFTS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="staff-length">Shift length</label>
            <select
              id="staff-length"
              value={String(length)}
              onChange={(event) => setLength(event.target.value === '0.5' ? 0.5 : 1)}
            >
              <option value="1">Full shift · {windowLabel(shift, 'full')}</option>
              <option value="0.5">Half shift · 4.0h</option>
            </select>
          </div>
          {length === 0.5 ? (
            <div className="field">
              <label htmlFor="staff-window">Time</label>
              <select id="staff-window" value={window} onChange={(event) => setWindow(event.target.value as ShiftWindow)}>
                <option value="early">{windowLabel(shift, 'early')}</option>
                <option value="late">{windowLabel(shift, 'late')}</option>
              </select>
            </div>
          ) : null}
          <div className="field full">
            <label htmlFor="staff-kind">Regular or agency</label>
            <select id="staff-kind" value={kind} onChange={(event) => setKind(event.target.value as StaffKind)}>
              <option value="regular">Regular</option>
              <option value="agency">Agency</option>
            </select>
          </div>
        </div>
        <div className="form-actions">
          <button className="btn btn-primary" type="submit">
            Add to board
          </button>
        </div>
      </form>
    </Modal>
  )
}

function CensusModal({
  current,
  onClose,
  onSave,
}: {
  current: number
  onClose: () => void
  onSave: (census: number, scope: CensusScope) => void
}) {
  const [value, setValue] = useState(String(current))
  const [scope, setScope] = useState<CensusScope>('day')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next = Number(value)
    if (!Number.isFinite(next) || next < 1 || next > FACILITY_BEDS) return
    onSave(Math.round(next), scope)
  }

  return (
    <Modal title="Update Census" onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ marginTop: 16 }}>
        <div className="field">
          <label htmlFor="census-value">Census for Oakridge Meadows</label>
          <input
            id="census-value"
            inputMode="numeric"
            min={1}
            max={FACILITY_BEDS}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </div>
        <div className="field" style={{ marginTop: 12 }}>
          <label htmlFor="census-scope">Apply to</label>
          <select id="census-scope" value={scope} onChange={(event) => setScope(event.target.value as CensusScope)}>
            <option value="day">This day only</option>
            <option value="following">This day & following days</option>
          </select>
        </div>
        <p className="muted" style={{ marginTop: 10 }}>
          PPD, floor census, and CNA ratios recalculate immediately. Sample building capacity is {FACILITY_BEDS}.
        </p>
        <div className="form-actions">
          <button className="btn btn-primary" type="submit">
            Save census
          </button>
        </div>
      </form>
    </Modal>
  )
}

function ZoneSheetModal({
  assignments,
  date,
  dateLabel,
  shift,
  census,
  actions,
  onClose,
}: {
  assignments: Assignment[]
  date: string
  dateLabel: string
  shift: ShiftId
  census: number
  actions: {
    onFill: (slot: NeedSlot) => void
    onMove: (assignment: Assignment) => void
    onCallOff: (assignment: Assignment) => void
    onCancel: (assignment: Assignment) => void
    onRestore: (assignment: Assignment) => void
  }
  onClose: () => void
}) {
  const metrics = dayMetrics(assignments, date, census, shift)
  const zoneSheets = buildUnitSheets(assignments, date, shift, census)
  const shiftStaff = activeAssignments(assignments, date, shift)
  const shiftHours = shiftStaff.reduce((sum, person) => sum + hoursForLength(person.length), 0)
  const regularHours = shiftStaff
    .filter((person) => person.kind === 'regular')
    .reduce((sum, person) => sum + hoursForLength(person.length), 0)
  const agencyHours = shiftHours - regularHours

  return (
    <Modal
      title="Daily Zone Sheet / Schedule"
      onClose={onClose}
      wide
      actions={
        <button className="btn btn-primary btn-small no-print" type="button" onClick={() => window.print()}>
          Print / Save PDF
        </button>
      }
    >
      <div className="print-root zone-sheet">
        <p className="zone-export-note">Daily zone sheet &amp; master schedule export</p>
        <header className="zone-brandbar">
          <div className="zone-brand">
            <BrandMark size={34} />
            <div>
              <strong>Big Shift Energy</strong>
              <p>{FACILITY_NAME}</p>
            </div>
          </div>
          <div className="zone-chips">
            <span>Date {dateLabel}</span>
            <span>{shiftLabel(shift)}</span>
            <span>Census {census}</span>
            <span>PPD {formatPpd(metrics.ppd)}</span>
          </div>
        </header>
        {zoneSheets.map((floor) => (
          <section className="zone-floor" key={floor.floor}>
            <div className="zone-floorbar">
              {floor.floor} · {floor.census} Census
              {floor.summaries.length > 0
                ? ` · ${floor.summaries.map((summary) => `NEED ${summary.count} ${summary.role} · ${summary.timeLabel}`).join(' · ')}`
                : ' · Covered'}
            </div>
            {floor.roles.map((roleSheet) => (
              <RoleTable key={roleSheet.role} roleSheet={roleSheet} actions={actions} />
            ))}
          </section>
        ))}
        <footer className="zone-totals">
          <div>
            <span>Total staff</span>
            <strong>{shiftStaff.length}</strong>
          </div>
          <div>
            <span>Total hours</span>
            <strong>{formatHours(shiftHours)}</strong>
          </div>
          <div>
            <span>Regular / Agency</span>
            <strong>
              {formatHours(regularHours)} / {formatHours(agencyHours)}
            </strong>
          </div>
          <div>
            <span>PPD</span>
            <strong>{formatPpd(metrics.ppd)}</strong>
          </div>
        </footer>
      </div>
    </Modal>
  )
}

function PpdGauge({ ppd }: { ppd: number }) {
  const tone = ppdGaugeTone(ppd)
  const width = Math.max(8, Math.min(100, (ppd / 4.2) * 100))
  const label = tone === 'green' ? 'Meets 3.20 PA minimum' : tone === 'amber' ? 'Near 3.20 PA minimum' : 'Below 3.20 PA minimum'

  return (
    <div className="ppd-gauge" data-testid="ppd-gauge">
      <div className="ppd-gauge-track">
        <div className={`ppd-gauge-fill ${tone}`} style={{ width: `${width}%` }} />
        <span className="ppd-gauge-target" style={{ left: `${(PA_PPD_MINIMUM / 4.2) * 100}%` }} />
      </div>
      <p className={`gauge-label ${tone}`}>{label}</p>
    </div>
  )
}

function HoursBars({ metrics }: { metrics: ReturnType<typeof dayMetrics> }) {
  return (
    <div className="hours-bars">
      {SHIFTS.map((item) => {
        const regular = metrics.hoursTable.reduce((sum, row) => sum + row.byShift[item.id].regular, 0)
        const agency = metrics.hoursTable.reduce((sum, row) => sum + row.byShift[item.id].agency, 0)
        const total = Math.max(regular + agency, 1)
        return (
          <div className="hours-bar-row" key={item.id}>
            <span>{item.label.replace(' Shift', '')}</span>
            <div className="hours-bar-track" title={`${formatHours(regular)} regular / ${formatHours(agency)} agency`}>
              <div className="hours-bar-regular" style={{ width: `${(regular / total) * 100}%` }} />
              <div className="hours-bar-agency" style={{ width: `${(agency / total) * 100}%` }} />
            </div>
            <small>
              {formatHours(regular)}/{formatHours(agency)}
            </small>
          </div>
        )
      })}
      <p className="hours-legend">
        <span className="legend-regular">Regular</span>
        <span className="legend-agency">Agency</span>
      </p>
    </div>
  )
}
