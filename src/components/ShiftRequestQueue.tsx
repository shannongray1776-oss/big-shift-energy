import { useState } from 'react'
import { pendingShiftRequests, requestHeadline, requestKindLabel } from '../lib/shiftRequests'
import type { ShiftRequest } from '../lib/types'

export default function ShiftRequestQueue({
  requests,
  onApprove,
  onDecline,
  readOnly = false,
}: {
  requests: ShiftRequest[]
  onApprove: (request: ShiftRequest) => void
  onDecline: (request: ShiftRequest) => void
  readOnly?: boolean
}) {
  const [pane, setPane] = useState<'pending' | 'history'>('pending')
  const pending = pendingShiftRequests(requests)
  const history = requests.filter((item) => item.status !== 'pending')

  return (
    <div className="request-queue request-split" data-testid="shift-request-queue">
      <div className="preview-top page-panel-head">
        <div>
          <p className="dash-section-kicker">Coverage requests</p>
          <h2>Shift Requests</h2>
          <p className="page-panel-copy">Pending pickup, swap, and extra-shift requests. Approve places the staff member on the live board.</p>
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
      {pane === 'pending' ? (
        pending.length === 0 ? (
          <p className="muted request-empty">No pending shift requests.</p>
        ) : (
          <ul className="request-list">
            {pending.map((request) => (
              <li key={request.id} className="request-card" data-testid={`shift-request-${request.id}`}>
                <div>
                  <p className="request-kicker">{requestKindLabel(request.kind)}</p>
                  <strong>{requestHeadline(request)}</strong>
                  <p className="muted">{request.note}</p>
                </div>
                {readOnly ? (
                  <span className="status-tag">Pending</span>
                ) : (
                  <div className="request-actions">
                    <button
                      className="btn btn-primary btn-small"
                      type="button"
                      data-testid={`approve-${request.id}`}
                      onClick={() => onApprove(request)}
                    >
                      Approve
                    </button>
                    <button
                      className="btn btn-ghost btn-small"
                      type="button"
                      data-testid={`decline-${request.id}`}
                      onClick={() => onDecline(request)}
                    >
                      Decline
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )
      ) : history.length === 0 ? (
        <p className="muted request-empty">No reviewed shift requests yet.</p>
      ) : (
        <ul className="request-list">
          {history.map((request) => (
            <li key={request.id} className="request-card" data-testid={`shift-request-history-${request.id}`}>
              <div>
                <p className="request-kicker">{requestKindLabel(request.kind)}</p>
                <strong>{requestHeadline(request)}</strong>
                <p className="muted">{request.note}</p>
              </div>
              <span className="status-tag">{request.status === 'approved' ? 'Approved' : 'Declined'}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
