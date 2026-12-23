import { useState } from 'react'
import { AGENCY_JOIN_CODE, STAFF_JOIN_CODE, agencyJoinUrl, staffJoinUrl } from '../lib/joinCodes'

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value)
    return true
  } catch {
    return false
  }
}

export default function AccountsPanel({
  onCopied,
}: {
  onCopied: (message: string) => void
}) {
  const [open, setOpen] = useState(false)
  const staffUrl = staffJoinUrl(STAFF_JOIN_CODE)
  const agencyUrl = agencyJoinUrl(AGENCY_JOIN_CODE)

  async function copy(label: string, value: string) {
    const ok = await copyText(value)
    onCopied(ok ? `${label} copied.` : `Copy ${label} manually.`)
  }

  return (
    <section className="panel accounts-panel" data-testid="accounts-panel">
      <h3>Accounts</h3>
      <p className="muted">
        Demo role views stay on this page. In-house staff and agency staff use separate join links and codes.
      </p>

      <div className="account-role-grid">
        <article>
          <strong>Admin</strong>
          <p className="muted">Full Daily Schedule, PTO approvals, Accounts, and invite links.</p>
        </article>
        <article>
          <strong>Supervisor</strong>
          <p className="muted">Live board, monthly open shifts, Team Chat, and PTO review.</p>
        </article>
        <article>
          <strong>In-House Staff</strong>
          <p className="muted">Own schedule view plus PTO and Unpaid Time Off requests.</p>
        </article>
        <article>
          <strong>Agency Staff</strong>
          <p className="muted">Open-shift coverage only. PTO requests stay hidden in this view.</p>
        </article>
      </div>

      <div className="invite-links" data-testid="invite-links">
        <button
          className="invite-toggle"
          type="button"
          aria-expanded={open}
          data-testid="invite-links-toggle"
          onClick={() => setOpen((value) => !value)}
        >
          Invite Links
          <span>{open ? 'Hide' : 'Show'}</span>
        </button>
        {open ? (
          <div className="invite-grid">
            <article className="invite-card" data-testid="invite-staff">
              <p className="request-kicker">In-House Staff</p>
              <strong>/join</strong>
              <p className="muted">STAFF_JOIN_CODE</p>
              <p className="staff-flyer-code tabular">{STAFF_JOIN_CODE}</p>
              <p className="invite-url">{staffUrl}</p>
              <div className="invite-actions">
                <button className="btn btn-primary btn-small" type="button" onClick={() => copy('In-house join link', staffUrl)}>
                  Copy link
                </button>
                <button className="btn btn-ghost btn-small" type="button" onClick={() => copy('STAFF_JOIN_CODE', STAFF_JOIN_CODE)}>
                  Copy code
                </button>
              </div>
            </article>
            <article className="invite-card" data-testid="invite-agency">
              <p className="request-kicker">Agency Staff</p>
              <strong>/join/agency</strong>
              <p className="muted">AGENCY_JOIN_CODE</p>
              <p className="staff-flyer-code tabular">{AGENCY_JOIN_CODE}</p>
              <p className="invite-url">{agencyUrl}</p>
              <div className="invite-actions">
                <button className="btn btn-primary btn-small" type="button" onClick={() => copy('Agency join link', agencyUrl)}>
                  Copy link
                </button>
                <button
                  className="btn btn-ghost btn-small"
                  type="button"
                  onClick={() => copy('AGENCY_JOIN_CODE', AGENCY_JOIN_CODE)}
                >
                  Copy code
                </button>
              </div>
            </article>
          </div>
        ) : null}
      </div>
    </section>
  )
}
