import { useState, type FormEvent } from 'react'
import { PTO_KINDS, ptoDateLabel, pendingPtoRequests } from '../lib/pto'
import { FLOORS, ROLES, SHIFTS, shiftLabel } from '../lib/staffing'
import type { DemoView, Floor, PtoKind, PtoRequest, Role, ShiftId, Zone } from '../lib/types'

export default function PtoPanel({
  requests,
  view,
  defaultDate,
  onSubmit,
  onApprove,
  onDecline,
  onPrint,
}: {
  requests: PtoRequest[]
  view: DemoView
  defaultDate: string
  onSubmit: (input: {
    kind: PtoKind
    staffName: string
    role: Role
    startDate: string
    endDate: string
    shift: ShiftId
    zone: Zone
    note: string
  }) => void
  onApprove: (request: PtoRequest) => void
  onDecline: (request: PtoRequest) => void
  onPrint: (request: PtoRequest) => void
}) {
  const canReview = view === 'admin' || view === 'supervisor'
  const canSubmit = view === 'inhouse' || view === 'admin' || view === 'supervisor'
  const pending = pendingPtoRequests(requests)
  const approved = requests.filter((item) => item.status === 'approved')
  const declined = requests.filter((item) => item.status === 'declined')

  return (
    <section className="panel pto-panel" data-testid="pto-panel">
      <div className="preview-top">
        <div>
          <h3>PTO</h3>
          <p className="muted">
            In-house time off uses two request types only: PTO and Unpaid Time Off. Approving a request updates the live
            Daily Schedule, PA ratios, monthly open shifts, and live PPD.
          </p>
        </div>
      </div>

      {canSubmit ? <PtoRequestForm defaultDate={defaultDate} onSubmit={onSubmit} /> : null}

      <h4 className="pto-section-title">Pending requests</h4>
      {pending.length === 0 ? <p className="muted">No pending PTO requests.</p> : null}
      <div className="pto-list">
        {pending.map((request) => (
          <article className="pto-card" key={request.id} data-testid="pto-pending-card">
            <PtoCardBody request={request} />
            {canReview ? (
              <div className="request-actions">
                <button
                  className="btn btn-primary btn-small"
                  type="button"
                  data-testid="approve-pto"
                  onClick={() => onApprove(request)}
                >
                  Approve
                </button>
                <button className="btn btn-ghost btn-small" type="button" onClick={() => onDecline(request)}>
                  Decline
                </button>
              </div>
            ) : (
              <span className="status-tag">Pending</span>
            )}
          </article>
        ))}
      </div>

      <h4 className="pto-section-title">Approved</h4>
      {approved.length === 0 ? <p className="muted">No approved time-off requests yet.</p> : null}
      <div className="pto-list">
        {approved.map((request) => (
          <article className="pto-card" key={request.id} data-testid="pto-approved-card">
            <PtoCardBody request={request} />
            <button
              className="btn btn-navy btn-small"
              type="button"
              data-testid="print-pto-form"
              onClick={() => onPrint(request)}
            >
              Print / PDF Approval Form
            </button>
          </article>
        ))}
      </div>

      {declined.length > 0 ? (
        <>
          <h4 className="pto-section-title">Declined</h4>
          <div className="pto-list">
            {declined.map((request) => (
              <article className="pto-card" key={request.id}>
                <PtoCardBody request={request} />
                <span className="status-tag">Declined</span>
              </article>
            ))}
          </div>
        </>
      ) : null}
    </section>
  )
}

function PtoCardBody({ request }: { request: PtoRequest }) {
  return (
    <div>
      <p className="request-kicker">{request.kind}</p>
      <strong>
        {request.staffName} · {request.role}
      </strong>
      <p className="muted">
        {ptoDateLabel(request)} · {shiftLabel(request.shift)} · {request.zone === 'House' ? 'House' : request.zone}
      </p>
      {request.note ? <p>{request.note}</p> : null}
    </div>
  )
}

function PtoRequestForm({
  defaultDate,
  onSubmit,
}: {
  defaultDate: string
  onSubmit: (input: {
    kind: PtoKind
    staffName: string
    role: Role
    startDate: string
    endDate: string
    shift: ShiftId
    zone: Zone
    note: string
  }) => void
}) {
  const [kind, setKind] = useState<PtoKind>('PTO')
  const [staffName, setStaffName] = useState('')
  const [role, setRole] = useState<Role>('CNA')
  const [startDate, setStartDate] = useState(defaultDate)
  const [endDate, setEndDate] = useState(defaultDate)
  const [shift, setShift] = useState<ShiftId>('1')
  const [floor, setFloor] = useState<Floor>('1st Floor')
  const [note, setNote] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!staffName.trim()) return
    onSubmit({
      kind,
      staffName,
      role,
      startDate,
      endDate,
      shift,
      zone: role === 'RN' ? 'House' : floor,
      note,
    })
    setStaffName('')
    setNote('')
  }

  return (
    <form className="pto-form" onSubmit={handleSubmit} data-testid="pto-request-form">
      <div className="picker-row" role="group" aria-label="Request type">
        {PTO_KINDS.map((item) => (
          <button
            key={item}
            className={`picker-btn${kind === item ? ' is-selected' : ''}`}
            type="button"
            onClick={() => setKind(item)}
          >
            {item}
          </button>
        ))}
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="pto-name">Employee name</label>
          <input id="pto-name" value={staffName} onChange={(event) => setStaffName(event.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="pto-role">Role</label>
          <select id="pto-role" value={role} onChange={(event) => setRole(event.target.value as Role)}>
            {ROLES.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="pto-start">Start date</label>
          <input id="pto-start" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="pto-end">End date</label>
          <input id="pto-end" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="pto-shift">Shift</label>
          <select id="pto-shift" value={shift} onChange={(event) => setShift(event.target.value as ShiftId)}>
            {SHIFTS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.short}
              </option>
            ))}
          </select>
        </div>
        {role === 'RN' ? (
          <div className="field">
            <label htmlFor="pto-zone">Unit</label>
            <input id="pto-zone" value="House (Whole Building)" readOnly />
          </div>
        ) : (
          <div className="field">
            <label htmlFor="pto-floor">Unit / Floor</label>
            <select id="pto-floor" value={floor} onChange={(event) => setFloor(event.target.value as Floor)}>
              {FLOORS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
        )}
        <div className="field full">
          <label htmlFor="pto-note">Note</label>
          <input id="pto-note" value={note} onChange={(event) => setNote(event.target.value)} />
        </div>
      </div>
      <div className="form-actions">
        <button className="btn btn-primary" type="submit">
          Submit {kind} request
        </button>
      </div>
    </form>
  )
}
