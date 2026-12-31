import BrandMark from './BrandMark'
import { FACILITY_NAME, shiftLabel } from '../lib/staffing'
import { ptoDateLabel } from '../lib/pto'
import type { PtoRequest } from '../lib/types'

export default function PtoApprovalForm({ request, facilityName = FACILITY_NAME }: { request: PtoRequest; facilityName?: string }) {
  return (
    <article className="print-root pto-approval-form" data-testid="pto-approval-form">
      <header className="pto-form-head">
        <BrandMark size={42} />
        <div>
          <p className="eyebrow">Big Shift Energy</p>
          <h2>PTO Request Approval Form</h2>
          <p className="muted">{facilityName}</p>
        </div>
      </header>

      <dl className="pto-form-grid">
        <div>
          <dt>Employee name</dt>
          <dd>{request.staffName}</dd>
        </div>
        <div>
          <dt>Role</dt>
          <dd>{request.role}</dd>
        </div>
        <div>
          <dt>Request type</dt>
          <dd>{request.kind}</dd>
        </div>
        <div>
          <dt>Approval status</dt>
          <dd>Approved</dd>
        </div>
        <div>
          <dt>Shift</dt>
          <dd>{shiftLabel(request.shift)}</dd>
        </div>
        <div>
          <dt>Date(s)</dt>
          <dd>{ptoDateLabel(request)}</dd>
        </div>
        <div>
          <dt>Unit</dt>
          <dd>{request.zone === 'House' ? 'House (Whole Building)' : request.zone}</dd>
        </div>
        <div>
          <dt>Note</dt>
          <dd>{request.note || '—'}</dd>
        </div>
      </dl>

      <p className="pto-form-copy">
        This form confirms the approved time-off request for HR. Print, sign, and file with the personnel record.
      </p>

      <div className="pto-sign-grid">
        <div>
          <span>Administrator Signature</span>
          <i />
        </div>
        <div>
          <span>Printed Name &amp; Title</span>
          <i />
        </div>
        <div>
          <span>Date</span>
          <i />
        </div>
      </div>
    </article>
  )
}
