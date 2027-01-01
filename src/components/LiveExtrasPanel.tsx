import { useEffect, useState } from 'react'
import { apiFetch } from '../lib/api'
import { zoneSheetCsv } from '../lib/staffing'
import { downloadWorkbook } from '../lib/xlsxWrite'
import type { Assignment } from '../lib/types'

export function LiveExtrasPanel({
  facilityId,
  month,
  assignments,
  date,
  census,
  onDeleteMonth,
}: {
  facilityId: string
  month: string
  assignments: Assignment[]
  date: string
  census: number
  onDeleteMonth: () => void
}) {
  const [staff, setStaff] = useState<{ id: string; name: string; role: string; disabled?: boolean; email?: string; user_id?: string | null; kind?: string }[]>([])
  const [members, setMembers] = useState<{ user_id: string; name: string; role: string; views?: string[] }[]>([])
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState({ name: '', role: 'CNA', kind: 'regular' })

  useEffect(() => {
    if (!facilityId) return
    apiFetch<{ rows: { id: string; name: string; role: string; disabled?: boolean; email?: string; user_id?: string | null; kind?: string }[] }>('/api/staff', {}, facilityId)
      .then((data) => setStaff(data.rows ?? []))
      .catch(() => setStaff([]))
    apiFetch<{ rows: { user_id: string; name: string; role: string; views?: string[] }[] }>('/api/members', {}, facilityId)
      .then((data) => setMembers(data.rows ?? []))
      .catch(() => setMembers([]))
  }, [facilityId])

  const visibleStaff = staff.filter((person) => `${person.name} ${person.role} ${person.kind ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()))

  return (
    <section className="panel page-panel" data-testid="live-extras">
      <p className="dash-section-kicker">Building tools</p>
      <h2>Staff Roster</h2>
      <div className="roster-toolbar">
        <button className="btn btn-primary btn-small" type="button" data-testid="add-staff-toggle" onClick={() => setAdding((value) => !value)}>
          {adding ? 'Close Add Staff' : 'Add Staff'}
        </button>
      </div>
      {adding ? (
        <form
          className="roster-form"
          onSubmit={(event) => {
            event.preventDefault()
            if (!draft.name.trim()) return
            void apiFetch('/api/staff', { method: 'POST', body: JSON.stringify(draft) }, facilityId)
              .then(() => apiFetch<{ rows: typeof staff }>('/api/staff', {}, facilityId))
              .then((data) => {
                setStaff(data.rows ?? [])
                setDraft({ name: '', role: 'CNA', kind: 'regular' })
                setAdding(false)
              })
              .catch((err: Error) => setNotice(err.message))
          }}
        >
          <label>Staff name<input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
          <label>Professional designation
            <select value={draft.role} onChange={(event) => setDraft({ ...draft, role: event.target.value })}>
              <option value="RN">RN</option>
              <option value="LPN">LPN</option>
              <option value="CNA">CNA</option>
            </select>
          </label>
          <label>Employment classification
            <select value={draft.kind} onChange={(event) => setDraft({ ...draft, kind: event.target.value })}>
              <option value="regular">In-house</option>
              <option value="agency">Agency</option>
            </select>
          </label>
          <button className="btn btn-primary btn-small" type="submit">Save staff</button>
        </form>
      ) : null}
      <label className="roster-search">Search roster
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or role" />
      </label>
      <div className="form-actions">
        <button
          type="button"
          className="btn btn-ghost btn-small"
          onClick={() => {
            const csv = zoneSheetCsv(assignments, date, census)
            const rows = csv.split('\n').map((line) => line.split(','))
            downloadWorkbook(`daily-staffing-${date}.xlsx`, rows)
          }}
        >
          Export Excel
        </button>
        <button type="button" className="btn btn-ghost btn-small" onClick={onDeleteMonth}>
          Delete {month}
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-small"
          onClick={() => {
            void (async () => {
              if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
                setNotice('This browser cannot enable web push.')
                return
              }
              const config = await apiFetch<{ enabled: boolean; publicKey: string | null }>('/api/push/config', {}, facilityId)
              if (!config.enabled || !config.publicKey) {
                setNotice('Web push stays off until VAPID keys are set.')
                return
              }
              const permission = await Notification.requestPermission()
              if (permission !== 'granted') {
                setNotice('Notifications stay off.')
                return
              }
              const registration = await navigator.serviceWorker.register('/sw.js')
              const padding = '='.repeat((4 - (config.publicKey.length % 4)) % 4)
              const raw = window.atob((config.publicKey + padding).replace(/-/g, '+').replace(/_/g, '/'))
              const key = Uint8Array.from(raw, (char) => char.charCodeAt(0))
              const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
              await apiFetch('/api/push/subscribe', { method: 'POST', body: JSON.stringify(subscription) }, facilityId)
              setNotice('Web push enabled for this building.')
            })().catch((err: Error) => setNotice(err.message))
          }}
        >
          Enable web push
        </button>
      </div>
      {notice ? <p className="muted">{notice}</p> : null}
      <ul>
        {visibleStaff.map((person) => (
          <li key={person.id}>
            {person.name} · {person.role} · {person.kind === 'agency' ? 'Agency' : 'In-house'} · {person.user_id ? 'Registered' : 'Unregistered'} · {person.disabled ? 'Disabled' : 'Active'}
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => {
                void apiFetch(`/api/staff/${person.id}/disable`, { method: 'POST', body: JSON.stringify({ disabled: !person.disabled }) }, facilityId).then(() =>
                  setStaff((current) => current.map((item) => (item.id === person.id ? { ...item, disabled: !item.disabled } : item))),
                )
              }}
            >
              {person.disabled ? 'Enable' : 'Disable'}
            </button>
          </li>
        ))}
      </ul>
      <h3>Account access</h3>
      <ul data-testid="account-access-list">
        {members.map((member) => (
          <li key={member.user_id}>
            {member.name} · {member.role === 'scheduler' ? 'RN Supervisor' : member.role === 'owner_admin' ? 'Administrator' : member.role === 'agency' ? 'Agency' : 'Staff'}
            {' · '}
            Views: {(member.views ?? []).map((item) => (item === 'staff' ? 'Staff View' : item === 'admin' ? 'Admin View' : item === 'supervisor' ? 'RN Supervisor View' : 'Agency View')).join(', ')}
            {member.role !== 'owner_admin' ? (
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => {
                  const nextRole = member.role === 'scheduler' ? 'staff' : 'scheduler'
                  void apiFetch(`/api/members/${member.user_id}`, { method: 'PATCH', body: JSON.stringify({ role: nextRole }) }, facilityId)
                    .then(() => apiFetch<{ rows: typeof members }>('/api/members', {}, facilityId))
                    .then((data) => setMembers(data.rows ?? []))
                    .catch((err: Error) => setNotice(err.message))
                }}
              >
                {member.role === 'scheduler' ? 'Remove supervisor access' : 'Grant RN Supervisor access'}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}

export function ChangeReviewPanel({
  history,
  notifications,
  onUndoChange,
  onReviewNotification,
  onReviewAll,
}: {
  history: { id: string; summary: string; undone?: boolean }[]
  notifications: { id: string; summary: string; reviewed?: boolean }[]
  onUndoChange: (id: string) => void
  onReviewNotification: (id: string) => void
  onReviewAll: () => void
}) {
  return (
    <section className="panel page-panel" data-testid="change-review">
      <p className="dash-section-kicker">Admin tool</p>
      <h2>Change Review</h2>
      <p className="page-panel-copy">Review schedule changes separately from undoing them. Undo restores the previous assignment list.</p>
      <button className="btn btn-primary btn-small" type="button" onClick={onReviewAll}>
        Mark All Reviewed
      </button>
      {notifications.length ? (
        <ul data-testid="admin-notifications">
          {notifications.map((item) => (
            <li key={item.id} className="change-review-row">
              <span>{item.summary}</span>
              {!item.reviewed ? (
                <button type="button" className="btn btn-primary btn-small" onClick={() => onReviewNotification(item.id)}>
                  Mark Reviewed
                </button>
              ) : (
                <span>Reviewed</span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">No unreviewed schedule changes.</p>
      )}
      <h3>Change history</h3>
      {history.length ? (
        <ul>
          {history.map((item) => (
            <li key={item.id} className="change-review-row">
              <span>
                {item.summary}
                {item.undone ? ' · undone' : ''}
              </span>
              {!item.undone ? (
                <button type="button" className="btn btn-ghost btn-small danger-action" onClick={() => onUndoChange(item.id)}>
                  Undo
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">No change history yet.</p>
      )}
    </section>
  )
}
