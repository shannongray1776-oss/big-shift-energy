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
  history,
  notifications,
  onUndo,
  onUndoChange,
  onReviewNotification,
}: {
  facilityId: string
  month: string
  assignments: Assignment[]
  date: string
  census: number
  onDeleteMonth: () => void
  history: { id: string; summary: string; undone?: boolean }[]
  notifications: { id: string; summary: string; reviewed?: boolean }[]
  onUndo: () => void
  onUndoChange: (id: string) => void
  onReviewNotification: (id: string) => void
}) {
  const [staff, setStaff] = useState<{ id: string; name: string; role: string; disabled?: boolean; email?: string }[]>([])
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!facilityId) return
    apiFetch<{ rows: { id: string; name: string; role: string; disabled?: boolean; email?: string }[] }>('/api/staff', {}, facilityId)
      .then((data) => setStaff(data.rows ?? []))
      .catch(() => setStaff([]))
  }, [facilityId])

  return (
    <section className="panel page-panel" data-testid="live-extras">
      <p className="dash-section-kicker">Building tools</p>
      <h2>Staff directory, export, and history</h2>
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
        <button type="button" className="btn btn-ghost btn-small" onClick={onUndo}>
          Undo last change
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
        {staff.map((person) => (
          <li key={person.id}>
            {person.name} · {person.role} · {person.disabled ? 'Disabled' : 'Active'}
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
      {history.length ? (
        <ul>
          {history.slice(0, 8).map((item) => (
            <li key={item.id}>
              {item.summary}
              {item.undone ? ' · undone' : null}
              {!item.undone ? (
                <button type="button" className="btn btn-ghost btn-small" onClick={() => onUndoChange(item.id)}>
                  Undo
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">No change history yet.</p>
      )}
      <h3>Admin notifications</h3>
      {notifications.length ? (
        <ul data-testid="admin-notifications">
          {notifications.slice(0, 8).map((item) => (
            <li key={item.id}>
              {item.summary}
              {!item.reviewed ? (
                <button type="button" className="btn btn-ghost btn-small" onClick={() => onReviewNotification(item.id)}>
                  Mark reviewed
                </button>
              ) : (
                ' · reviewed'
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">No admin notifications yet.</p>
      )}
    </section>
  )
}
