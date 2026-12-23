import { useMemo, useState } from 'react'
import Modal from './Modal'
import MonthCalendar from './MonthCalendar'
import {
  DEMO_MONTH,
  countMonthNeeds,
  datesInMonth,
  parseSampleRotation,
  parseScheduleFile,
  projectRotation,
  type ScheduleParseResult,
} from '../lib/masterSchedule'
import { STARTING_CENSUS } from '../lib/staffing'
import type { Assignment, Role } from '../lib/types'

export interface LoadedSchedule {
  label: string
  assignments: Assignment[]
  parsed: ScheduleParseResult
  needByDate: Record<string, number>
  needByDateRole: Record<string, Record<Role, number>>
  totalNeeds: number
}

export default function MasterScheduleModal({
  censusByDate,
  onClose,
  onApply,
  onSelectDate,
  selectedDate,
}: {
  censusByDate: Record<string, number>
  onClose: () => void
  onApply: (loaded: LoadedSchedule) => void
  onSelectDate: (iso: string) => void
  selectedDate: string
}) {
  const [parsed, setParsed] = useState<ScheduleParseResult | null>(null)
  const [label, setLabel] = useState('')
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)

  const preview = useMemo(
    () => (parsed && !parsed.error ? buildLoaded(label, parsed, censusByDate) : null),
    [parsed, label, censusByDate],
  )

  function publish(nextLabel: string, result: ScheduleParseResult) {
    setLabel(nextLabel)
    setParsed(result)
    if (result.error) {
      setError(result.error)
      return
    }
    setError('')
    onApply(buildLoaded(nextLabel, result, censusByDate))
  }

  async function handleFile(file: File | undefined) {
    if (!file) return
    setReading(true)
    setError('')
    try {
      const result = await parseScheduleFile(file)
      publish(file.name, result)
    } finally {
      setReading(false)
    }
  }

  return (
    <Modal title="Upload Master Schedule" onClose={onClose} wide>
      <p className="muted schedule-lead">
        Read a 2-week <strong>WEEK ONE</strong> / <strong>WEEK TWO</strong> rotation for RN, LPN, and CNA. OPEN, PTO,
        and PRN rows are skipped. Open NEED shifts are calculated across December and dropped onto the calendar.
      </p>
      <div className="schedule-actions">
        <label
          className="dropzone"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault()
            void handleFile(event.dataTransfer.files?.[0])
          }}
        >
          <strong>{reading ? 'Reading file…' : 'Upload .xlsx or .csv'}</strong>
          <span>Drop a master rotation here, or click to browse.</span>
          <input
            type="file"
            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(event) => {
              void handleFile(event.target.files?.[0])
              event.target.value = ''
            }}
          />
        </label>
        <button
          className="btn btn-primary sample-rotation-btn"
          type="button"
          data-testid="try-sample-rotation"
          onClick={() => publish('Sample 2-week rotation', parseSampleRotation())}
        >
          Try Sample 2-Week Rotation
        </button>
      </div>
      {error ? <p className="form-error">{error}</p> : null}
      {preview ? (
        <div className="schedule-preview">
          <div className="schedule-stats">
            <div>
              <span>Staff rows</span>
              <strong>{parsed?.staff.length ?? 0}</strong>
            </div>
            <div>
              <span>Skipped OPEN / PTO / PRN</span>
              <strong>{parsed?.skipped.length ?? 0}</strong>
            </div>
            <div>
              <span>Open NEED shifts in December</span>
              <strong>{preview.totalNeeds}</strong>
            </div>
          </div>
          <p className="muted">
            WEEK ONE starts Sunday, December 6, then the two weeks alternate. Skipped placeholder rows are not
            scheduled, so those lines stay open as NEED shifts. December {label ? `· ${label}` : ''} is on the calendar
            now.
          </p>
          {parsed && parsed.skipped.length > 0 ? (
            <div className="skipped-list">
              <h3>Skipped rows</h3>
              <ul>
                {parsed.skipped.map((row, index) => (
                  <li key={`${row.week}-${row.name}-${row.floor}-${index}`}>
                    <span className="pill pill-shortage">{row.reason}</span> {row.week} · {row.role} · {row.floor}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {parsed && parsed.warnings.length > 0 ? (
            <ul className="schedule-warnings">
              {parsed.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          ) : null}
          <div className="table-scroll">
            <table className="hours-table">
              <thead>
                <tr>
                  <th>Week</th>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Floor</th>
                  <th>Pattern</th>
                </tr>
              </thead>
              <tbody>
                {[...(parsed?.staff ?? [])]
                  .sort((a, b) => halfRank(a.rawDays) - halfRank(b.rawDays))
                  .slice(0, 8)
                  .map((person) => (
                  <tr key={`${person.week}-${person.name}-${person.zone}-${person.rawDays.join('')}`}>
                    <td>{person.week}</td>
                    <td>{person.name}</td>
                    <td>{person.role}</td>
                    <td>{person.zone}</td>
                    <td>{person.rawDays.map((day) => day || 'OFF').join(' · ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(parsed?.staff.length ?? 0) > 8 ? (
            <p className="muted">Showing 8 of {parsed?.staff.length} staff rows.</p>
          ) : null}
          <MonthCalendar
            month={DEMO_MONTH}
            selected={selectedDate}
            needByDate={preview.needByDate}
            needByDateRole={preview.needByDateRole}
            onSelect={onSelectDate}
          />
        </div>
      ) : null}
    </Modal>
  )
}

function halfRank(days: string[]): number {
  return days.some((day) =>
    ['3P-7P', '7P-11P', '7A-11A', '11A-3P', '2P-6P', '6P-10P', '6A-10A', '10A-2P'].includes(day),
  )
    ? 0
    : 1
}

function censusForMonth(censusByDate: Record<string, number>): Record<string, number> {
  const filled: Record<string, number> = {}
  for (const iso of datesInMonth(DEMO_MONTH)) {
    filled[iso] = censusByDate[iso] ?? STARTING_CENSUS
  }
  return filled
}

function buildLoaded(
  label: string,
  parsed: ScheduleParseResult,
  censusByDate: Record<string, number>,
): LoadedSchedule {
  const assignments = projectRotation(parsed.staff, DEMO_MONTH)
  const census = censusForMonth(censusByDate)
  const needs = countMonthNeeds(assignments, datesInMonth(DEMO_MONTH), census)
  return {
    label,
    assignments,
    parsed,
    needByDate: needs.byDate,
    needByDateRole: needs.byDateRole,
    totalNeeds: needs.total,
  }
}
