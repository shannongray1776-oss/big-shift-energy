import { useMemo, useState } from 'react'
import { datesForRotationMonth, rotationSummary, SHIFT_PRESETS, type MasterRotation } from '../lib/masterRotation'
import { downloadTextFile, groupCallOffs } from '../lib/staffing'
import type { CallOffRecord, NeedSlot, Role, ShiftId } from '../lib/types'

export interface StaffingNote {
  id: string
  date: string
  shift?: string
  body: string
  urgent?: boolean
}

export interface OutageBrief {
  status: 'all_clear' | 'advisory' | 'active_outage'
  headline: string
  summary: string
  impacts: string[]
  prepSteps: string[]
  updatedAt?: string
  updatedBy?: string
}

export interface LiveWorkspace {
  notes?: StaffingNote[]
  outage?: OutageBrief
  rotations?: MasterRotation[]
  week1Sunday?: string
  emailPrefs?: Record<string, boolean>
  history?: { id: string; at: string; summary: string; beforeAssignments?: unknown; undone?: boolean }[]
  adminNotifications?: { id: string; summary: string; reviewed?: boolean }[]
  previousAssignments?: unknown
  attachments?: { id: string; name: string; mime: string; dataUrl: string }[]
  rotationPreview?: string
  rotationPreviewData?: unknown
}

const STATUS_LABEL = {
  all_clear: 'All Clear',
  advisory: 'Watch / Advisory',
  active_outage: 'Active Outage',
}

export function OutageWatchCard({
  brief,
  facilityName,
  address,
  canEdit,
  onSave,
}: {
  brief: OutageBrief
  facilityName: string
  address?: string
  canEdit: boolean
  onSave: (next: OutageBrief) => void
}) {
  const [open, setOpen] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(brief.status !== 'all_clear')
  const [draft, setDraft] = useState(brief)
  const alertStatus = brief.status !== 'all_clear'
  const showDetails = detailsOpen || alertStatus
  return (
    <article className={`panel outage-watch${brief.status !== 'all_clear' ? ' is-alert' : ''}`} data-testid="outage-watch">
      <p className="dash-section-kicker">Daily Outage Watch</p>
      <h2>{STATUS_LABEL[brief.status]}</h2>
      <p>{brief.headline}</p>
      <p className="muted">
        System status is separate from staffing coverage.
        {brief.updatedAt ? ` · Updated ${brief.updatedAt}` : ''}
        {brief.updatedBy ? ` · ${brief.updatedBy}` : ''}
      </p>
      <button className="btn btn-ghost btn-small" type="button" onClick={() => setDetailsOpen((value) => !value)}>
        {showDetails ? 'Hide full report' : 'Show full report'}
      </button>
      {showDetails ? (
        <>
          <p className="muted">
            {facilityName}
            {address ? ` · ${address}` : ''}
          </p>
          <p>{brief.summary}</p>
          {brief.impacts.length ? (
            <ul>
              {brief.impacts.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
          {brief.prepSteps.length ? (
            <ul>
              {brief.prepSteps.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}
      {canEdit ? (
        <button className="btn btn-ghost btn-small" type="button" onClick={() => setOpen((value) => !value)}>
          Update brief
        </button>
      ) : null}
      {open ? (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            onSave({ ...draft, updatedAt: new Date().toISOString() })
            setOpen(false)
          }}
        >
          <select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as OutageBrief['status'] })}>
            <option value="all_clear">All Clear</option>
            <option value="advisory">Watch / Advisory</option>
            <option value="active_outage">Active Outage</option>
          </select>
          <input value={draft.headline} onChange={(event) => setDraft({ ...draft, headline: event.target.value })} />
          <textarea value={draft.summary} onChange={(event) => setDraft({ ...draft, summary: event.target.value })} />
          <button className="btn btn-primary btn-small" type="submit">
            Save brief
          </button>
        </form>
      ) : null}
    </article>
  )
}

export function StaffingNotesPanel({
  date,
  notes,
  canEdit,
  canDelete = false,
  onChange,
}: {
  date: string
  notes: StaffingNote[]
  canEdit: boolean
  canDelete?: boolean
  onChange: (notes: StaffingNote[]) => void
}) {
  const dayNotes = notes.filter((item) => item.date === date)
  const [body, setBody] = useState('')
  const [shift, setShift] = useState('daily')
  const [urgent, setUrgent] = useState(false)
  return (
    <section className="panel page-panel" data-testid="staffing-notes">
      <p className="dash-section-kicker">Floor notes</p>
      <h2>Staffing Notes</h2>
      {dayNotes.length ? (
        <ul>
          {dayNotes.map((note) => (
            <li key={note.id}>
              {note.urgent ? 'Urgent · ' : ''}
              {note.shift && note.shift !== 'daily' ? `${note.shift} · ` : 'Daily · '}
              {note.body}
              {canDelete ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  data-testid={`delete-note-${note.id}`}
                  onClick={() => {
                    if (window.confirm('Delete this staffing note?')) {
                      onChange(notes.filter((item) => item.id !== note.id))
                    }
                  }}
                >
                  Delete
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">No staffing notes for this day.</p>
      )}
      {canEdit ? (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (!body.trim()) return
            onChange([
              { id: `note-${Date.now()}`, date, shift, body: body.trim(), urgent },
              ...notes,
            ])
            setBody('')
            setUrgent(false)
          }}
        >
          <select value={shift} onChange={(event) => setShift(event.target.value)}>
            <option value="daily">Daily</option>
            <option value="1">1st Shift</option>
            <option value="2">2nd Shift</option>
            <option value="3">Night Shift</option>
          </select>
          <textarea value={body} onChange={(event) => setBody(event.target.value)} placeholder="Add a staffing note" />
          <label>
            <input type="checkbox" checked={urgent} onChange={(event) => setUrgent(event.target.checked)} /> Urgent
          </label>
          <button className="btn btn-primary btn-small" type="submit">
            Save note
          </button>
        </form>
      ) : null}
    </section>
  )
}

export function CallOffLogPanel({
  records,
  onChange,
}: {
  records: CallOffRecord[]
  onChange: (records: CallOffRecord[]) => void
}) {
  const [chip, setChip] = useState<'all' | 'calloff' | 'ncns' | 'agency' | 'inhouse'>('all')
  const [search, setSearch] = useState('')
  const [logOpen, setLogOpen] = useState(false)
  const [manual, setManual] = useState({ name: '', role: 'CNA' as Role, date: '', shift: '1' as ShiftId, reason: '', kind: 'calloff' as 'calloff' | 'ncns' })
  const visible = records.filter((item) => {
    const hay = `${item.name} ${item.reason ?? ''} ${item.agencyName ?? ''}`.toLowerCase()
    if (search && !hay.includes(search.toLowerCase())) return false
    if (chip === 'calloff') return item.kind !== 'ncns'
    if (chip === 'ncns') return item.kind === 'ncns'
    if (chip === 'agency') return Boolean(item.agencyName)
    if (chip === 'inhouse') return !item.agencyName
    return true
  })
  const grouped = useMemo(() => groupCallOffs(visible), [visible])

  function exportCsv() {
    const rows = [
      ['Date', 'Staff', 'Role', 'Shift', 'Type', 'Reason', 'HR note'],
      ...visible.map((item) => [item.date, item.name, item.role, item.shift, item.kind === 'ncns' ? 'NCNS' : 'C/O', item.reason ?? '', item.hrNote ?? '']),
    ]
    downloadTextFile('call-off-log.csv', rows.map((row) => row.join(',')).join('\n'), 'text/csv;charset=utf-8')
  }

  return (
    <section className="panel page-panel" data-testid="calloff-log">
      <p className="dash-section-kicker">Attendance</p>
      <h2>Call-Off Log</h2>
      <p className="page-panel-copy">Filters, manual entries, reasons, HR notes, and CSV export. Canceled shifts stay off this log.</p>
      <button className="btn btn-ghost btn-small" type="button" onClick={exportCsv}>
        Export CSV
      </button>
      <div className="seg-pills">
        {(['all', 'calloff', 'ncns', 'agency', 'inhouse'] as const).map((id) => (
          <button key={id} type="button" className={chip === id ? 'active' : ''} onClick={() => setChip(id)}>
            {id === 'all' ? 'All' : id === 'calloff' ? 'Call-Off' : id === 'ncns' ? 'NCNS' : id === 'agency' ? 'Agency' : 'In-House'}
          </button>
        ))}
      </div>
      <label className="roster-search">
        Staff search
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name" aria-label="Search call-offs" />
      </label>
      <button
        className="btn btn-ghost btn-small"
        type="button"
        onClick={() => {
          setChip('all')
          setSearch('')
        }}
      >
        Clear filters
      </button>
      <div className="calloff-list">
        {grouped.map((group) => (
          <article className="calloff-card" key={group.key}>
            <div className="calloff-card-head">
              <strong>{group.displayName}</strong>
              <span>
                {group.role} · {group.count} event{group.count === 1 ? '' : 's'}
              </span>
            </div>
            {group.records.map((record) => (
              <div className="calloff-entry" key={record.id}>
                <p className="calloff-entry-line">
                  <span>{record.role}</span>
                  <span>{(record.hours ?? 7.5).toFixed(1)}h</span>
                  <span>{record.date}</span>
                  <span>{record.kind === 'ncns' ? 'NCNS' : 'Call-Off'}</span>
                  <span>{record.reason || 'No reason'}</span>
                </p>
                <input
                  value={record.hrNote ?? ''}
                  placeholder="HR note"
                  onChange={(event) =>
                    onChange(records.map((item) => (item.id === record.id ? { ...item, hrNote: event.target.value } : item)))
                  }
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  onClick={() => onChange(records.filter((item) => item.id !== record.id))}
                >
                  Undo / Remove
                </button>
              </div>
            ))}
          </article>
        ))}
      </div>
      <button className="btn btn-primary btn-small" type="button" data-testid="log-incident-toggle" onClick={() => setLogOpen((value) => !value)}>
        {logOpen ? 'Close incident form' : 'Log incident'}
      </button>
      {logOpen ? (
      <form
        className="calloff-log-form"
        onSubmit={(event) => {
          event.preventDefault()
          if (!manual.name.trim() || !manual.date) return
          onChange([
            {
              id: `manual-${Date.now()}`,
              name: manual.name.trim(),
              role: manual.role,
              date: manual.date,
              shift: manual.shift,
              zone: manual.role === 'RN' ? 'House' : '1st Floor',
              source: 'live',
              kind: manual.kind,
              reason: manual.reason,
            },
            ...records,
          ])
          setManual({ ...manual, name: '', reason: '' })
          setLogOpen(false)
        }}
      >
        <h3>Log a call-off / NCNS</h3>
        <p className="muted">The date below is the incident date. History filters above do not change this date.</p>
        <label>Staff name<input value={manual.name} onChange={(event) => setManual({ ...manual, name: event.target.value })} /></label>
        <label>Incident date<input type="date" value={manual.date} onChange={(event) => setManual({ ...manual, date: event.target.value })} /></label>
        <label>Reason<input value={manual.reason} onChange={(event) => setManual({ ...manual, reason: event.target.value })} /></label>
        <button className="btn btn-primary btn-small" type="submit">
          Add entry
        </button>
      </form>
      ) : null}
    </section>
  )
}

export function OpenShiftsBoard({
  needs,
  staffRole,
  onRequest,
}: {
  needs: NeedSlot[]
  staffRole: Role | ''
  onRequest: (need: NeedSlot, portion: 'full' | 'early' | 'late') => void
}) {
  const [filter, setFilter] = useState<'all' | 'mine' | Role>('all')
  const visible = needs.filter((need) => {
    if (filter === 'all') return true
    if (filter === 'mine') return !staffRole || need.role === staffRole
    return need.role === filter
  })
  return (
    <section className="panel page-panel" data-testid="open-shifts">
      <p className="dash-section-kicker">Pickup board</p>
      <h2>Open Shifts</h2>
      <p className="page-panel-copy">Only actual NEED rows from the live schedule. A full pickup records 7.5h. A half pickup records 4.0h.</p>
      <div className="seg-pills">
        {(['all', 'mine', 'RN', 'LPN', 'CNA'] as const).map((id) => (
          <button key={id} type="button" className={filter === id ? 'active' : ''} onClick={() => setFilter(id)}>
            {id === 'all' ? 'All Positions' : id === 'mine' ? 'My Position' : id}
          </button>
        ))}
      </div>
      {visible.length ? (
        visible.map((need) => (
          <article key={need.id} className="calloff-card">
            <strong>
              {need.role} · {need.date} · {need.timeLabel}
            </strong>
            <div className="form-actions">
              <button type="button" className="btn btn-primary btn-small" onClick={() => onRequest(need, need.window === 'full' ? 'full' : need.window)}>
                Request {need.window === 'full' ? '7.5h' : '4.0h'}
              </button>
              {need.window === 'full' ? (
                <>
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => onRequest(need, 'early')}>
                    Request first half · 4.0h
                  </button>
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => onRequest(need, 'late')}>
                    Request second half · 4.0h
                  </button>
                </>
              ) : null}
            </div>
          </article>
        ))
      ) : (
        <p className="muted">No open NEED shifts right now.</p>
      )}
    </section>
  )
}

export function MasterRotationPanel({
  rotations,
  month,
  week1Sunday,
  onChange,
  onPreview,
  previewText,
  onApply,
}: {
  rotations: MasterRotation[]
  month: string
  week1Sunday: string
  onChange: (rotations: MasterRotation[]) => void
  onPreview?: (rotation: MasterRotation) => void
  previewText?: string
  onApply?: (rotation: MasterRotation) => void
}) {
  const [name, setName] = useState('')
  const [role, setRole] = useState('CNA')
  const [week, setWeek] = useState<1 | 2>(1)
  const [week1, setWeek1] = useState<number[]>([])
  const [week2, setWeek2] = useState<number[]>([])
  const [preset, setPreset] = useState(SHIFT_PRESETS[0])
  const preview = rotations[0] ? datesForRotationMonth(rotations[0], month, week1Sunday) : []
  return (
    <section className="panel page-panel" data-testid="master-rotation">
      <p className="dash-section-kicker">2-week cycle</p>
      <h2>Master Rotation</h2>
      <p className="muted">Week 1 starts Sun {week1Sunday}. Approved PTO dates are skipped when a rotation is applied.</p>
      <div className="picker-row">
        <button type="button" className={`picker-btn${week === 1 ? ' is-selected' : ''}`} onClick={() => setWeek(1)}>
          Week 1
        </button>
        <button type="button" className={`picker-btn${week === 2 ? ' is-selected' : ''}`} onClick={() => setWeek(2)}>
          Week 2
        </button>
      </div>
      <div className="picker-row">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((label, index) => {
          const selected = (week === 1 ? week1 : week2).includes(index)
          return (
            <button
              key={label}
              type="button"
              className={`picker-btn${selected ? ' is-selected' : ''}`}
              onClick={() => {
                const current = week === 1 ? week1 : week2
                const next = selected ? current.filter((item) => item !== index) : [...current, index]
                if (week === 1) setWeek1(next)
                else setWeek2(next)
              }}
            >
              {label}
            </button>
          )
        })}
      </div>
      <div className="picker-row">
        {SHIFT_PRESETS.slice(0, 5).map((item) => (
          <button key={item.label} type="button" className={`picker-btn${preset.label === item.label ? ' is-selected' : ''}`} onClick={() => setPreset(item)}>
            {item.label}
          </button>
        ))}
      </div>
      <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Staff name" />
      <select value={role} onChange={(event) => setRole(event.target.value)} aria-label="Rotation role">
        <option>RN</option>
        <option>LPN</option>
        <option>CNA</option>
      </select>
      <button
        type="button"
        className="btn btn-primary btn-small"
        onClick={() => {
          if (!name.trim()) return
          const toDays = (days: number[]) => days.map((weekday) => ({ weekday, timeRange: preset.timeRange, hours: preset.hours }))
          onChange([{ staffName: name.trim(), role, week1: toDays(week1), week2: toDays(week2) }, ...rotations])
        }}
      >
        Save rotation
      </button>
      {rotations.map((rotation) => (
        <article key={rotation.staffName} className="calloff-card">
          <strong>{rotation.staffName}</strong>
          <p>{rotationSummary(rotation)}</p>
          {onPreview ? (
            <button type="button" className="btn btn-ghost btn-small" onClick={() => onPreview(rotation)}>
              Preview apply
            </button>
          ) : null}
          {onApply ? (
            <button type="button" className="btn btn-primary btn-small" onClick={() => onApply(rotation)}>
              Apply to live month
            </button>
          ) : null}
        </article>
      ))}
      {previewText ? <p data-testid="rotation-preview">{previewText}</p> : null}
      {preview.length ? <p data-testid="rotation-preview">Preview {month}: {preview.join(', ')}</p> : null}
    </section>
  )
}

export function ManualEmailPanel({
  onEmailAll,
  hold,
}: {
  onEmailAll: (subject: string, body: string) => void
  hold: boolean
}) {
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  return (
    <section className="panel" data-testid="email-all-staff">
      <h3>Email all staff</h3>
      <p className="muted">Automatic NEED and announcement emails stay paused. This button sends only when manual email is enabled.</p>
      <input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Subject" />
      <textarea value={body} onChange={(event) => setBody(event.target.value)} placeholder="Message" />
      <button className="btn btn-primary btn-small" type="button" onClick={() => onEmailAll(subject, body)}>
        Email all staff
      </button>
      {hold ? <p className="muted">Email is currently on hold and nothing was sent.</p> : null}
    </section>
  )
}
