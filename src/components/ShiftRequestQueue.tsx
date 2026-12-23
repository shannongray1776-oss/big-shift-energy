import { pendingShiftRequests, requestHeadline, requestKindLabel } from '../lib/shiftRequests'
import type { ShiftRequest } from '../lib/types'

export default function ShiftRequestQueue({
  requests,
  onApprove,
  onDecline,
}: {
  requests: ShiftRequest[]
  onApprove: (request: ShiftRequest) => void
  onDecline: (request: ShiftRequest) => void
}) {
  const pending = pendingShiftRequests(requests)

  return (
    <div className="request-queue" data-testid="shift-request-queue">
      <p className="muted">Pending pickup, swap, and extra-shift requests. Approve places the staff member on the live board.</p>
      {pending.length === 0 ? (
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
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
