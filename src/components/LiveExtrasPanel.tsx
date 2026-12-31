import { useEffect, useState } from 'react'
import { apiFetch } from '../lib/api'
import { downloadTextFile, zoneSheetCsv } from '../lib/staffing'
import type { Assignment } from '../lib/types'

export function LiveExtrasPanel({
  facilityId,
  month,
  assignments,
  date,
  census,
  onDeleteMonth,
  history,
  onUndo,
}: {
  facilityId: string
  month: string
  assignments: Assignment[]
  date: string
  census: number
  onDeleteMonth: () => void
  history: { id: string; summary: string }[]
  onUndo: () => void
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
          onClick={() => downloadTextFile(`daily-staffing-${date}.csv`, zoneSheetCsv(assignments, date, census), 'text/csv;charset=utf-8')}
        >
          Export Excel-ready CSV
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
            if (!('Notification' in window)) {
              setNotice('This browser cannot enable notifications.')
              return
            }
            void Notification.requestPermission().then((result) => setNotice(result === 'granted' ? 'Notifications enabled.' : 'Notifications stay off.'))
          }}
        >
          Enable notifications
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
            <li key={item.id}>{item.summary}</li>
          ))}
        </ul>
      ) : (
        <p className="muted">No change history yet.</p>
      )}
    </section>
  )
}
