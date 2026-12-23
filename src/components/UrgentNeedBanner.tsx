import { useState } from 'react'
import { INTERNAL_PICKUP_POOL } from '../lib/coverage'
import { shiftLabel } from '../lib/staffing'
import type { UrgentNeed } from '../lib/types'

export default function UrgentNeedBanner({
  alerts,
  onPickup,
}: {
  alerts: UrgentNeed[]
  onPickup: (alert: UrgentNeed, name: string) => void
}) {
  const open = alerts.filter((alert) => alert.status === 'open')
  const [picked, setPicked] = useState<Record<string, string>>({})

  if (open.length === 0) return null

  return (
    <div className="urgent-stack" data-testid="urgent-need-banner">
      {open.map((alert) => (
        <article className="urgent-banner" key={alert.id}>
          <div>
            <p className="urgent-kicker">Pinned Urgent Need</p>
            <strong>
              {alert.role} · {alert.zone} · {shiftLabel(alert.shift)} · {alert.timeLabel}
            </strong>
            <p>{alert.message}</p>
          </div>
          <div className="urgent-pickup">
            <label>
              Open Shift Pickup
              <select
                value={picked[alert.id] ?? INTERNAL_PICKUP_POOL[0].name}
                onChange={(event) => setPicked((current) => ({ ...current, [alert.id]: event.target.value }))}
              >
                {INTERNAL_PICKUP_POOL.map((person) => (
                  <option key={person.name} value={person.name}>
                    {person.name} · {person.tag}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="btn btn-primary btn-small"
              type="button"
              data-testid="urgent-pickup"
              onClick={() => onPickup(alert, picked[alert.id] ?? INTERNAL_PICKUP_POOL[0].name)}
            >
              Pick up shift
            </button>
          </div>
        </article>
      ))}
    </div>
  )
}
