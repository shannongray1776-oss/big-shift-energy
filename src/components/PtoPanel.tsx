import { useState, type FormEvent } from 'react'
import SignaturePad from './SignaturePad'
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
  onCancel,
  onSign,
  onAcknowledge,
  onEmail,
  onSaveSignature,
  savedSignature = '',
  signerName = '',
  coveragePreview,
  readOnly = false,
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
  onApprove: (request: PtoRequest, decisionNote?: string) => void
  onDecline: (request: PtoRequest, decisionNote?: string) => void
  onCancel?: (request: PtoRequest) => void
  coveragePreview?: (request: PtoRequest) => string
  onPrint?: (request: PtoRequest) => void
  onSign?: (request: PtoRequest, png: string) => void
  onAcknowledge?: (request: PtoRequest, png: string) => void
  onEmail?: (request: PtoRequest) => void
  onSaveSignature?: (png: string) => void
  savedSignature?: string
  signerName?: string
  readOnly?: boolean
}) {
  const [pane, setPane] = useState<'pending' | 'history'>('pending')
  const canReview = !readOnly && (view === 'admin' || view === 'supervisor')
  const canSubmit = !readOnly && (view === 'inhouse' || view === 'admin' || view === 'supervisor')
  const pending = pendingPtoRequests(requests)
  const history = requests.filter((item) => item.status !== 'pending')
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>({})
  const [signing, setSigning] = useState<PtoRequest | null>(null)
  const [acking, setAcking] = useState<PtoRequest | null>(null)
  const [draft, setDraft] = useState('')
  const [settingsOpen, setSettingsOpen] = useState(false)

  return (
    <section className="panel pto-panel request-split page-panel" data-testid="pto-panel">
      {settingsOpen && canReview ? (
        <section className="panel" data-testid="signature-settings">
          <h3>Approval signature</h3>
          {savedSignature ? <img className="signature-preview" src={savedSignature} alt="Saved signature" /> : null}
          <SignaturePad defaultName={signerName} onChange={(png) => setDraft(png)} />
          <button className="btn btn-navy btn-small" type="button" data-testid="signature-save" disabled={!draft} onClick={() => { onSaveSignature?.(draft); setSettingsOpen(false) }}>Save signature</button>
        </section>
      ) : null}
      {signing ? (
        <section className="panel" data-testid="pto-sign-screen">
          <h3>Sign approval</h3>
          <SignaturePad defaultName={signerName} onChange={(png) => setDraft(png)} />
          <button className="btn btn-navy btn-small" type="button" disabled={!draft} onClick={() => { onSign?.(signing, draft); setSigning(null) }}>Apply signature</button>
        </section>
      ) : null}
      {acking ? (
        <section className="panel" data-testid="pto-ack-screen">
          <h3>Acknowledge & sign</h3>
          <SignaturePad defaultName={acking.staffName} onChange={(png) => setDraft(png)} />
          <button className="btn btn-navy btn-small" type="button" disabled={!draft} onClick={() => { onAcknowledge?.(acking, draft); setAcking(null) }}>Save acknowledgment</button>
        </section>
      ) : null}
      <div className="preview-top page-panel-head">
        <div>
          <p className="dash-section-kicker">Time off</p>
          <h2>PTO Requests</h2>
          {canReview ? (
            <button className="btn btn-ghost btn-small" type="button" data-testid="pto-signature-settings" onClick={() => setSettingsOpen((open) => !open)}>
              Approval signature
            </button>
          ) : null}
          <p className="page-panel-copy">
            In-house time off uses two request types only: PTO and Unpaid Time Off. Approving a request updates the live
            Daily Schedule, PA ratios, monthly open shifts, and live PPD.
          </p>
        </div>
        <div className="seg-pills">
          <button type="button" className={pane === 'pending' ? 'active' : ''} onClick={() => setPane('pending')}>
            Pending {pending.length || ''}
          </button>
          <button type="button" className={pane === 'history' ? 'active' : ''} onClick={() => setPane('history')}>
            History
          </button>
        </div>
      </div>

      {canSubmit ? <PtoRequestForm defaultDate={defaultDate} onSubmit={onSubmit} /> : null}

      {pane === 'pending' ? (
        <>
          {pending.length === 0 ? <p className="muted">No pending PTO requests.</p> : null}
          <div className="pto-list">
            {pending.map((request) => (
              <article className="pto-card" key={request.id} data-testid="pto-pending-card">
                <PtoCardBody request={request} />
                {coveragePreview ? <p className="muted">{coveragePreview(request)}</p> : null}
                {canReview ? (
                  <div className="request-actions">
                    <input
                      aria-label="Decision note"
                      placeholder="Decision note"
                      value={decisionNotes[request.id] ?? request.decisionNote ?? ''}
                      onChange={(event) => setDecisionNotes((current) => ({ ...current, [request.id]: event.target.value }))}
                    />
                    <button
                      className="btn btn-primary btn-small"
                      type="button"
                      data-testid="approve-pto"
                      onClick={() => onApprove(request, decisionNotes[request.id] ?? request.decisionNote)}
                    >
                      Approve
                    </button>
                    <button className="btn btn-ghost btn-small" type="button" onClick={() => onDecline(request, decisionNotes[request.id] ?? request.decisionNote)}>
                      Decline
                    </button>
                  </div>
                ) : (
                  <div className="request-actions">
                    <span className="status-tag">Pending</span>
                    {onCancel ? (
                      <button className="btn btn-ghost btn-small" type="button" onClick={() => onCancel(request)}>
                        Cancel request
                      </button>
                    ) : null}
                  </div>
                )}
              </article>
            ))}
          </div>
        </>
      ) : (
        <>
          {history.length === 0 ? <p className="muted">No reviewed time-off requests yet.</p> : null}
          <div className="pto-list">
            {history.map((request) => (
              <article
                className="pto-card"
                key={request.id}
                data-testid={request.status === 'approved' ? 'pto-approved-card' : 'pto-declined-card'}
              >
                <PtoCardBody request={request} />
                {request.status === 'approved' ? (
                  <div className="pto-card-actions">
                    {onPrint ? (
                    <button
                      className="btn btn-navy btn-small"
                      type="button"
                      data-testid="print-pto-form"
                      onClick={() => onPrint(request)}
                    >
                      Print / PDF Approval Form
                    </button>
                    ) : null}
                    {canReview && !(request.adminSignature && !request.adminSignatureVoid) ? (
                      <button className="btn btn-navy btn-small" type="button" data-testid="pto-sign" onClick={() => {
                        if (savedSignature) onSign?.(request, savedSignature)
                        else setSigning(request)
                      }}>Sign approval</button>
                    ) : null}
                    {view === 'inhouse' && !request.employeeSignature ? (
                      <button className="btn btn-navy btn-small" type="button" data-testid="pto-ack" onClick={() => setAcking(request)}>Acknowledge & sign</button>
                    ) : null}
                    {canReview ? (
                      <button
                        className="btn btn-ghost btn-small"
                        type="button"
                        data-testid="pto-email-signed"
                        disabled={!request.adminSignature || Boolean(request.adminSignatureVoid) || !request.staffEmail}
                        onClick={() => onEmail?.(request)}
                      >
                        {request.signedEmailSentAt ? 'Resend signed approval' : 'Email signed approval to staff'}
                      </button>
                    ) : null}
                    {canReview && !request.staffEmail ? <span className="muted">No email on file</span> : null}
                  </div>
                ) : (
                  <span className="status-tag">Declined</span>
                )}
              </article>
            ))}
          </div>
        </>
      )}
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
      {request.decisionNote ? <p className="muted">Decision note: {request.decisionNote}</p> : null}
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
