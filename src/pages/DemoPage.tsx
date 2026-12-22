import { useEffect, useMemo, useState, type FormEvent } from 'react'
import BrandMark from '../components/BrandMark'
import FillShiftModal from '../components/FillShiftModal'
import MasterScheduleModal, { type LoadedSchedule } from '../components/MasterScheduleModal'
import Modal from '../components/Modal'
import MonthCalendar from '../components/MonthCalendar'
import ThreeShiftBoard from '../components/ShiftBoard'
import WalkthroughModal from '../components/WalkthroughModal'
import ZonesSheet from '../components/ZonesSheet'
import { DEFAULT_LEAD_INTEREST } from '../lib/leads'
import {
  SAMPLE_DATES,
  clearDemoState,
  createSeedState,
  describeDate,
  ensureDateRoster,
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
  buildDayBoards,
  dayMetrics,
  downloadTextFile,
  fillZoneForNeed,
  formatHours,
  formatPpd,
  groupCallOffs,
  kindForTag,
  nextSampleDate,
  ppdGaugeTone,
  previousSampleDate,
  shiftLabel,
  windowLabel,
  zoneForRole,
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
  FloorFilter,
  NeedSlot,
  Role,
  ShiftId,
  ShiftLength,
  ShiftWindow,
  StaffKind,
} from '../lib/types'

type ModalKind = 'add' | 'move' | 'calloff' | 'census' | 'zone' | 'schedule' | null

const DATE_IDS = SAMPLE_DATES.map((item) => item.iso)
const TABS: { id: DemoTab; label: string }[] = [
  { id: 'board', label: 'Daily Board' },
  { id: 'calendar', label: 'Monthly Calendar' },
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'calloffs', label: 'Call-Offs' },
]

export default function DemoPage() {
  const [state, setState] = useState<DemoState>(() => loadDemoState())
  const [date, setDate] = useState(SAMPLE_DATES[0].iso)
  const [tab, setTab] = useState<DemoTab>('board')
  const [floorFilter, setFloorFilter] = useState<FloorFilter>('all')
  const [mobileShift, setMobileShift] = useState<ShiftId>('1')
  const [modal, setModal] = useState<ModalKind>(null)
  const [selected, setSelected] = useState<Assignment | null>(null)
  const [fillSlot, setFillSlot] = useState<NeedSlot | null>(null)
  const [addFloor, setAddFloor] = useState<Floor>('1st Floor')
  const [toast, setToast] = useState('')
  const [walkthroughOpen, setWalkthroughOpen] = useState(false)

  const census = state.censusByDate[date] ?? STARTING_CENSUS
  const metrics = useMemo(() => dayMetrics(state.assignments, date, census), [state.assignments, date, census])
  const boards = useMemo(
    () => buildDayBoards(state.assignments, date, floorFilter),
    [state.assignments, date, floorFilter],
  )
  const groupedCallOffs = useMemo(() => groupCallOffs(state.callOffs), [state.callOffs])
  const calendarMonth = state.calendarMonth ?? DEMO_MONTH
  const monthNeeds = useMemo(
    () => countMonthNeeds(state.assignments, datesInMonth(calendarMonth), state.censusByDate),
    [state.assignments, calendarMonth, state.censusByDate],
  )
  const selectedDate = describeDate(date)
  const weekDates = useMemo(() => weekStrip(date, state.calendarMonth ? datesInMonth(state.calendarMonth) : DATE_IDS), [date, state.calendarMonth])
  const staffingActions = {
    onFill: (slot: NeedSlot) => setFillSlot(slot),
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

  function selectDate(next: string) {
    setDate(next)
    setState((current) => ensureDateRoster(current, next))
  }

  function resetDemo() {
    clearDemoState()
    setState(createSeedState())
    setDate(SAMPLE_DATES[0].iso)
    setTab('board')
    setFloorFilter('all')
    setMobileShift('1')
    setFillSlot(null)
    setAddFloor('1st Floor')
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
    const zone = zoneForRole(input.role, input.floor)
    const assignment: Assignment = {
      id: `asg-live-${Date.now()}`,
      name: input.name.trim(),
      role: input.role,
      zone,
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
    showToast(`${assignment.name} added to ${assignment.zone}.`)
  }

  function fillNeed(slot: NeedSlot, person: { name: string; tag: CoverageTag }) {
    const zone = fillZoneForNeed(slot, state.assignments)
    const assignment: Assignment = {
      id: `asg-fill-${Date.now()}`,
      name: person.name.trim(),
      role: slot.role,
      zone: slot.role === 'RN' ? 'House' : zone,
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
    showToast(`${assignment.name} filled ${slot.timeLabel} on ${assignment.zone}.`)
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
    setTab('board')
    showToast('December calendar loaded from the master rotation.')
  }

  function moveStaff(assignmentId: string, floor: Floor) {
    setState((current) => ({
      ...current,
      assignments: current.assignments.map((assignment) =>
        assignment.id === assignmentId ? { ...assignment, zone: floor } : assignment,
      ),
    }))
    setModal(null)
    setSelected(null)
    showToast(`Moved to ${floor}. Counts updated.`)
  }

  function markCallOff(assignment: Assignment) {
    const record: CallOffRecord = {
      id: `co-live-${Date.now()}`,
      name: assignment.name,
      role: assignment.role,
      date: assignment.date,
      shift: assignment.shift,
      zone: assignment.zone,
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
    showToast(`${assignment.name} marked called off. NEED appears only if minimums are no longer met.`)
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

  function exportSheet() {
    const csv = zoneSheetCsv(state.assignments, date, census)
    downloadTextFile(`oakridge-daily-staffing-sheet-${date}.csv`, csv, 'text/csv;charset=utf-8')
    showToast('Daily staffing sheet downloaded.')
  }

  const dateIds = state.calendarMonth ? datesInMonth(state.calendarMonth) : DATE_IDS
  const prevDate = previousSampleDate(date, dateIds.includes(date) ? dateIds : [...dateIds, date].sort())
  const nextDate = nextSampleDate(date, dateIds.includes(date) ? dateIds : [...dateIds, date].sort())

  return (
    <div className="demo-shell">
      <header className="demo-top">
        <div className="demo-top-inner">
          <div className="brand">
            <BrandMark size={40} />
            <span>
              Big Shift Energy
              <small>Interactive staffing demo</small>
            </span>
          </div>
          <nav className="demo-view-tabs" aria-label="Demo views">
            {TABS.map((item) => (
              <button
                key={item.id}
                className={`view-tab${tab === item.id ? ' active' : ''}`}
                type="button"
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>
          <div className="demo-top-actions">
            <button className="btn btn-ghost btn-small" type="button" onClick={() => setWalkthroughOpen(true)}>
              Book a walkthrough
            </button>
            <button className="btn btn-primary btn-small" type="button" onClick={resetDemo}>
              Reset Demo Data
            </button>
          </div>
        </div>
      </header>

      <div className="demo-strip">
        <div className="demo-strip-inner">
          <div className="date-switch">
            <button className="icon-btn" type="button" aria-label="Previous day" disabled={!prevDate} onClick={() => prevDate && selectDate(prevDate)}>
              ‹
            </button>
            <strong>{selectedDate.label}</strong>
            <button className="icon-btn" type="button" aria-label="Next day" disabled={!nextDate} onClick={() => nextDate && selectDate(nextDate)}>
              ›
            </button>
          </div>
          <div className="day-strip" aria-label="Seven day strip">
            {weekDates.map((iso) => {
              const item = describeDate(iso)
              return (
                <button
                  key={iso}
                  className={`day-pill${date === iso ? ' active' : ''}`}
                  type="button"
                  onClick={() => selectDate(iso)}
                >
                  {item.short}
                </button>
              )
            })}
          </div>
          <div className="chip-row" aria-label="Floor filter">
            {(['all', ...FLOORS] as FloorFilter[]).map((item) => (
              <button
                key={item}
                className={`chip${floorFilter === item ? ' active' : ''}`}
                type="button"
                onClick={() => setFloorFilter(item)}
              >
                {item === 'all' ? 'All Floors' : item}
              </button>
            ))}
          </div>
          <button className="metric-pill" type="button" onClick={() => openModal('census')}>
            Census <strong>{census}</strong>
          </button>
          <div className="metric-pill static">
            Live PPD <strong>{formatPpd(metrics.ppd)}</strong>
          </div>
          <div className="strip-actions">
            <button
              className="btn btn-primary btn-small"
              type="button"
              onClick={() => {
                setAddFloor(floorFilter === 'all' ? '1st Floor' : floorFilter)
                openModal('add')
              }}
            >
              + Add Staff
            </button>
            <button className="btn btn-ghost btn-small" type="button" onClick={() => openModal('zone')}>
              Generate PDF
            </button>
            <button className="btn btn-ghost btn-small" type="button" onClick={exportSheet}>
              Export Sheet
            </button>
            <button className="btn btn-ghost btn-small" type="button" data-testid="upload-master-schedule" onClick={() => openModal('schedule')}>
              Upload Schedule
            </button>
          </div>
        </div>
      </div>

      <main className="demo-main">
        <p className="demo-facility">
          {FACILITY_NAME} · {FACILITY_BEDS} beds · {selectedDate.weekday}
        </p>

        {tab === 'board' ? (
          <ThreeShiftBoard boards={boards} mobileShift={mobileShift} onMobileShift={setMobileShift} actions={staffingActions} />
        ) : null}

        {tab === 'calendar' ? (
          <section className="panel calendar-panel">
            <div className="preview-top">
              <div>
                <h3>Monthly Calendar</h3>
                <p className="muted">
                  {state.scheduleLabel ? `${state.scheduleLabel} · ` : ''}
                  {monthNeeds.total} open NEED slots this month · RN {monthNeeds.byRole.RN} · LPN {monthNeeds.byRole.LPN} · CNA{' '}
                  {monthNeeds.byRole.CNA}
                </p>
              </div>
            </div>
            <MonthCalendar
              month={calendarMonth}
              selected={date}
              needByDate={monthNeeds.byDate}
              onSelect={(iso) => {
                selectDate(iso)
                setTab('board')
              }}
            />
          </section>
        ) : null}

        {tab === 'dashboard' ? (
          <section className="metric-grid" aria-label="Dashboard">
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
              <h3>Whole House PPD</h3>
              <div className="big-number">{formatPpd(metrics.ppd)}</div>
              <PpdGauge ppd={metrics.ppd} />
              <p className="muted">{formatHours(metrics.totalHours)} nursing hours</p>
            </article>
            <article className="metric-card">
              <h3>Regular vs agency hours</h3>
              <HoursBars metrics={metrics} />
            </article>
            <article className="metric-card span-all">
              <h3>Shift coverage</h3>
              <div className="coverage-grid">
                {metrics.boards.map((board) => (
                  <div key={board.shift} className={`coverage-card${board.header.short ? ' short' : ''}`}>
                    <strong>{shiftLabel(board.shift)}</strong>
                    <p>{board.header.summary}</p>
                  </div>
                ))}
              </div>
            </article>
          </section>
        ) : null}

        {tab === 'calloffs' ? (
          <section className="panel">
            <h3>Call-off tracker</h3>
            <p className="muted">Repeat and misspelled names are grouped automatically. A call-off creates a NEED only when minimums drop.</p>
            <div className="calloff-list">
              {groupedCallOffs.map((group) => (
                <article className="calloff-card" key={group.key}>
                  <div className="preview-top">
                    <div>
                      <strong>
                        {group.displayName} · {group.role}
                      </strong>
                      <p className="muted">
                        {group.count} call-off{group.count === 1 ? '' : 's'}
                      </p>
                    </div>
                    {group.count >= 3 ? <span className="need-badge">Repeat pattern</span> : null}
                  </div>
                  {group.variants.length > 1 ? (
                    <p className="variant-note">Grouped spellings: {group.variants.join(', ')}</p>
                  ) : null}
                  <ul>
                    {group.records.map((record) => (
                      <li key={record.id}>
                        {record.date} · {shiftLabel(record.shift)} · {record.zone}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>
        ) : null}
      </main>

      {modal === 'add' ? (
        <AddStaffModal defaultFloor={addFloor} defaultShift={mobileShift} onClose={() => setModal(null)} onSave={addStaff} />
      ) : null}

      {modal === 'move' && selected ? (
        <Modal title={`Move ${selected.name}`} onClose={() => setModal(null)}>
          <p className="muted" style={{ margin: '12px 0' }}>
            Currently on {selected.zone}. Counts update as soon as you move.
          </p>
          <div className="form-actions">
            {FLOORS.filter((floor) => floor !== selected.zone).map((floor) => (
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
            This removes the shift from the board and adds the call-off to the tracker. A NEED is flagged only if the shift falls below minimum staffing.
          </p>
          <div className="form-actions">
            <button className="btn btn-coral" type="button" onClick={() => markCallOff(selected)}>
              Confirm call-off
            </button>
          </div>
        </Modal>
      ) : null}

      {modal === 'census' ? <CensusModal current={census} onClose={() => setModal(null)} onSave={updateCensus} /> : null}

      {modal === 'zone' ? (
        <Modal
          title="Daily Staffing Sheet"
          onClose={() => setModal(null)}
          wide
          actions={
            <button className="btn btn-primary btn-small no-print" type="button" onClick={() => window.print()}>
              Print / Save PDF
            </button>
          }
        >
          <ZonesSheet
            assignments={state.assignments}
            date={date}
            dateLabel={selectedDate.label}
            weekday={selectedDate.weekday}
            census={census}
          />
        </Modal>
      ) : null}

      {modal === 'schedule' ? (
        <MasterScheduleModal
          censusByDate={state.censusByDate}
          selectedDate={date}
          onClose={() => setModal(null)}
          onApply={applySchedule}
          onSelectDate={(iso) => {
            selectDate(iso)
            setTab('board')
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
        <WalkthroughModal interest={DEFAULT_LEAD_INTEREST} hidePricing onClose={() => setWalkthroughOpen(false)} />
      ) : null}
    </div>
  )
}

function weekStrip(current: string, dates: string[]): string[] {
  const pool = dates.includes(current) ? dates : [...dates, current].sort()
  const index = Math.max(0, pool.indexOf(current))
  const start = Math.max(0, Math.min(index - 3, pool.length - 7))
  return pool.slice(start, start + 7)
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
          {role === 'RN' ? (
            <div className="field">
              <label htmlFor="staff-zone">Zone</label>
              <input id="staff-zone" value="House (Whole Building)" readOnly />
            </div>
          ) : (
            <div className="field">
              <label htmlFor="staff-floor">Floor</label>
              <select id="staff-floor" value={floor} onChange={(event) => setFloor(event.target.value as Floor)}>
                {FLOORS.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>
          )}
          <div className="field">
            <label htmlFor="staff-shift">Shift</label>
            <select id="staff-shift" value={shift} onChange={(event) => setShift(event.target.value as ShiftId)}>
              {SHIFTS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.short}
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
          PPD recalculates immediately. Minimum staffing stays at the House RN, LPN, and aide rules. Sample building capacity is {FACILITY_BEDS}.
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
