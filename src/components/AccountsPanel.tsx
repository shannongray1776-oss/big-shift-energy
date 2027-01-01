import { useMemo, useState } from 'react'
import PageHeader from './PageHeader'
import {
  adminJoinUrl,
  agencyJoinUrl,
  generateAdminJoinCode,
  loadJoinCodes,
  saveJoinCodes,
  staffJoinUrl,
  type StoredJoinCodes,
} from '../lib/joinCodes'
import {
  demoEmailForName,
  loadAccountEmails,
  loadEmailAlertPrefs,
  saveAccountEmail,
  saveEmailAlertPrefs,
} from '../lib/emailAlerts'
import { staffDirectoryFromAssignments, type PreviewStaff } from '../lib/preview'
import type { Assignment } from '../lib/types'

const PUSH_STORAGE_KEY = 'bse-demo-push-v1'

function loadPushIds(): string[] {
  try {
    const raw = localStorage.getItem(PUSH_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as string[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value)
    return true
  } catch {
    return false
  }
}

export default function AccountsPanel({
  assignments,
  onCopied,
  onPreview,
  initialCodes,
  onCodesChange,
}: {
  assignments: Assignment[]
  onCopied: (message: string) => void
  onPreview: (staff: PreviewStaff) => void
  initialCodes?: StoredJoinCodes
  onCodesChange?: (codes: StoredJoinCodes) => void
}) {
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState<'all' | 'inhouse' | 'agency' | 'push-on' | 'push-off' | 'email-on' | 'email-off'>(
    'all',
  )
  const [pushIds, setPushIds] = useState<string[]>(() => loadPushIds())
  const [emailPrefs, setEmailPrefs] = useState<Record<string, boolean>>(() => loadEmailAlertPrefs())
  const [accountEmails, setAccountEmails] = useState<Record<string, string>>(() => loadAccountEmails())
  const [emailDrafts, setEmailDrafts] = useState<Record<string, string>>({})
  const [codes, setCodes] = useState<StoredJoinCodes>(() => initialCodes ?? loadJoinCodes())
  const [draftAdminCode, setDraftAdminCode] = useState(() => (initialCodes ?? loadJoinCodes()).admin)
  const staffUrl = staffJoinUrl(codes.staff)
  const agencyUrl = agencyJoinUrl(codes.agency)
  const adminUrl = adminJoinUrl(codes.admin)
  const directory = useMemo(() => staffDirectoryFromAssignments(assignments), [assignments])
  const visible = directory.filter((item) => {
    const emailOn = emailPrefs[item.id] !== false
    if (filter === 'inhouse') return !item.agency
    if (filter === 'agency') return item.agency
    if (filter === 'push-on') return pushIds.includes(item.id)
    if (filter === 'push-off') return !pushIds.includes(item.id)
    if (filter === 'email-on') return emailOn
    if (filter === 'email-off') return !emailOn
    return true
  })
  const pushEnabledCount = directory.filter((item) => pushIds.includes(item.id)).length
  const emailEnabledCount = directory.filter((item) => emailPrefs[item.id] !== false).length

  function togglePush(id: string) {
    setPushIds((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
      localStorage.setItem(PUSH_STORAGE_KEY, JSON.stringify(next))
      return next
    })
  }

  function toggleEmail(id: string) {
    setEmailPrefs((current) => {
      const next = { ...current, [id]: current[id] === false }
      saveEmailAlertPrefs(next)
      return next
    })
  }

  async function copy(label: string, value: string) {
    const ok = await copyText(value)
    onCopied(ok ? `${label} copied.` : `Copy ${label} manually.`)
  }

  function persistCodes(next: StoredJoinCodes) {
    const saved = onCodesChange ? next : saveJoinCodes(next)
    if (onCodesChange) onCodesChange(next)
    setCodes(saved)
    setDraftAdminCode(saved.admin)
  }

  return (
    <section className="panel accounts-panel page-panel" data-testid="accounts-panel">
      <PageHeader
        kicker="Staff accounts"
        title="Accounts"
        description="Demo role views stay on this page. In-house staff, agency staff, and admins use separate join links and codes. Preview as Staff is read-only and keeps the admin session."
      />
      <p className="push-enabled-count" data-testid="push-enabled-count">
        {pushEnabledCount} of {directory.length} Push Enabled
      </p>
      <p className="push-enabled-count" data-testid="account-email-summary">
        {emailEnabledCount} of {directory.length} Email Enabled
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
          <div className="invite-grid invite-grid-3">
            <article className="invite-card" data-testid="invite-staff">
              <p className="request-kicker">In-House Staff</p>
              <strong>/join</strong>
              <p className="muted">STAFF_JOIN_CODE</p>
              <p className="staff-flyer-code tabular">{codes.staff}</p>
              <p className="invite-url">{staffUrl}</p>
              <div className="invite-actions">
                <button className="btn btn-primary btn-small" type="button" onClick={() => copy('In-house join link', staffUrl)}>
                  Copy link
                </button>
                <button className="btn btn-ghost btn-small" type="button" onClick={() => copy('STAFF_JOIN_CODE', codes.staff)}>
                  Copy code
                </button>
              </div>
            </article>
            <article className="invite-card" data-testid="invite-agency">
              <p className="request-kicker">Agency Staff</p>
              <strong>/join/agency</strong>
              <p className="muted">AGENCY_JOIN_CODE</p>
              <p className="staff-flyer-code tabular">{codes.agency}</p>
              <p className="invite-url">{agencyUrl}</p>
              <div className="invite-actions">
                <button className="btn btn-primary btn-small" type="button" onClick={() => copy('Agency join link', agencyUrl)}>
                  Copy link
                </button>
                <button
                  className="btn btn-ghost btn-small"
                  type="button"
                  onClick={() => copy('AGENCY_JOIN_CODE', codes.agency)}
                >
                  Copy code
                </button>
              </div>
            </article>
            <article className="invite-card invite-card-admin" data-testid="invite-admin">
              <p className="request-kicker">Admin Invite</p>
              <strong>/join/admin</strong>
              <p className="signup-admin-badge" data-testid="admin-invite-badge">
                Grants Admin access
              </p>
              <p className="muted">ADMIN_JOIN_CODE</p>
              <p className="staff-flyer-code tabular" data-testid="admin-join-code-value">
                {codes.admin}
              </p>
              <p className="invite-url">{adminUrl}</p>
              <div className="invite-actions">
                <button className="btn btn-primary btn-small" type="button" onClick={() => copy('Admin invite link', adminUrl)}>
                  Copy link
                </button>
                <button
                  className="btn btn-ghost btn-small"
                  type="button"
                  data-testid="copy-admin-join-code"
                  onClick={() => copy('ADMIN_JOIN_CODE', codes.admin)}
                >
                  Copy code
                </button>
              </div>
              <form
                className="admin-code-rotate"
                onSubmit={(event) => {
                  event.preventDefault()
                  persistCodes({ ...codes, admin: draftAdminCode })
                  onCopied('Admin invite code saved.')
                }}
              >
                <label htmlFor="admin-join-code-input">Update / rotate admin invite code</label>
                <input
                  id="admin-join-code-input"
                  className="tabular"
                  data-testid="admin-join-code-input"
                  value={draftAdminCode}
                  onChange={(event) => setDraftAdminCode(event.target.value.toUpperCase())}
                />
                <div className="invite-actions">
                  <button className="btn btn-ghost btn-small" type="submit" data-testid="save-admin-join-code">
                    Save admin invite code
                  </button>
                  <button
                    className="btn btn-ghost btn-small"
                    type="button"
                    data-testid="rotate-admin-join-code"
                    onClick={() => {
                      const next = generateAdminJoinCode()
                      persistCodes({ ...codes, admin: next })
                      onCopied('Admin invite code rotated.')
                    }}
                  >
                    Rotate code
                  </button>
                </div>
              </form>
            </article>
          </div>
        ) : null}
      </div>

      <div className="account-filters" data-testid="account-filters">
        <button type="button" className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>
          All staff
        </button>
        <button type="button" className={filter === 'inhouse' ? 'active' : ''} onClick={() => setFilter('inhouse')}>
          In-house staff
        </button>
        <button type="button" className={filter === 'agency' ? 'active' : ''} onClick={() => setFilter('agency')}>
          Agency
        </button>
        <button type="button" className={filter === 'push-on' ? 'active' : ''} onClick={() => setFilter('push-on')}>
          Push On
        </button>
        <button type="button" className={filter === 'push-off' ? 'active' : ''} onClick={() => setFilter('push-off')}>
          Push Off
        </button>
        <button type="button" className={filter === 'email-on' ? 'active' : ''} onClick={() => setFilter('email-on')}>
          Email On
        </button>
        <button type="button" className={filter === 'email-off' ? 'active' : ''} onClick={() => setFilter('email-off')}>
          Email Off
        </button>
      </div>
      <div className="account-list" data-testid="staff-directory">
        {visible.map((staff) => {
          const pushOn = pushIds.includes(staff.id)
          const emailOn = emailPrefs[staff.id] !== false
          const email = accountEmails[staff.id] || demoEmailForName(staff.name)
          return (
            <article key={staff.id} className="account-row">
              <div>
                <strong>{staff.name}</strong>
                {staff.agency ? <span className="status-tag tag-agency">Agency</span> : <span className="status-tag">In-house</span>}
                <span className={`push-status-badge${pushOn ? ' on' : ' off'}`} data-testid={`account-push-${staff.id}`}>
                  {pushOn ? 'Push On' : 'Push Off'}
                </span>
                <span
                  className={`push-status-badge email-status-badge${emailOn ? ' on' : ' off'}`}
                  data-testid={`account-email-${staff.id}`}
                >
                  {emailOn ? 'Email On' : 'Email Off'}
                </span>
                <span>
                  {staff.role} · {staff.agency ? 'Agency staff' : 'In-house staff'} · {email}
                </span>
              </div>
              <div className="account-row-actions">
                <button
                  className="btn btn-ghost btn-small"
                  type="button"
                  data-testid={`toggle-push-${staff.id}`}
                  onClick={() => togglePush(staff.id)}
                >
                  {pushOn ? 'Turn Push Off' : 'Turn Push On'}
                </button>
                <input
                  type="email"
                  data-testid={`admin-account-email-${staff.id}`}
                  value={emailDrafts[staff.id] ?? email}
                  onChange={(event) => setEmailDrafts((current) => ({ ...current, [staff.id]: event.target.value }))}
                />
                <button
                  className="btn btn-ghost btn-small"
                  type="button"
                  data-testid={`save-account-email-${staff.id}`}
                  onClick={() => {
                    try {
                      const next = saveAccountEmail(staff.id, emailDrafts[staff.id] ?? email, accountEmails)
                      setAccountEmails(next)
                      onCopied(`Email saved for ${staff.name}.`)
                    } catch (error) {
                      onCopied(error instanceof Error ? error.message : 'Could not save that email.')
                    }
                  }}
                >
                  Save email
                </button>
                <button
                  className="btn btn-ghost btn-small"
                  type="button"
                  data-testid={`toggle-email-${staff.id}`}
                  onClick={() => toggleEmail(staff.id)}
                >
                  {emailOn ? 'Turn Email Off' : 'Turn Email On'}
                </button>
                <button
                  className="btn btn-ghost btn-small"
                  type="button"
                  data-testid={`preview-as-${staff.id}`}
                  onClick={() => onPreview(staff)}
                >
                  Preview as Staff
                </button>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
