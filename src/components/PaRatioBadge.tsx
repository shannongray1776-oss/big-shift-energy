import { useEffect, useRef, useState } from 'react'
import { formatCount, formatHours } from '../lib/staffing'
import type { PaPpdCompliance, PaShiftCompliance } from '../lib/paRatios'
import type { Role } from '../lib/types'

export function PaPpdBadge({ compliance }: { compliance: PaPpdCompliance }) {
  return (
    <span
      className={`pa-pill pa-ppd ${compliance.tone}`}
      data-testid="pa-ppd-badge"
      title={
        compliance.ok
          ? `24-hour PA minimum 3.20 PPD met at ${compliance.ppd.toFixed(2)}`
          : `24-hour PA minimum 3.20 PPD short ${compliance.shortPpd.toFixed(2)} (${compliance.shortHours.toFixed(1)} hours)`
      }
    >
      {compliance.label}
    </span>
  )
}

export function PaShiftBadge({ compliance }: { compliance: PaShiftCompliance }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  return (
    <div className="pa-shift-badge" ref={ref}>
      <button
        className={`pa-pill ${compliance.ok ? 'green' : 'red'}`}
        type="button"
        data-testid={`pa-ratio-${compliance.shift}`}
        aria-expanded={open}
        title={compliance.detail}
        onClick={() => setOpen((value) => !value)}
      >
        {compliance.ok ? 'PA §211.12 OK' : 'PA §211.12 short'}
      </button>
      {open ? (
        <div className="pa-pop" role="dialog" aria-label="PA ratio detail">
          <strong>PA 28 Pa. Code § 211.12</strong>
          <p className="muted">Census {compliance.census} · half-shifts count as 0.5 FTE</p>
          <ul>
            {(['RN', 'LPN', 'CNA'] as Role[]).map((role) => (
              <li key={role}>
                <span>{role}</span>
                <span className="tabular">
                  {formatCount(compliance.staffed[role])} staffed / {formatCount(compliance.required[role])} required
                </span>
                {role === 'LPN' && compliance.nightLpn ? (
                  compliance.nightLpn.met ? (
                    <em className="ok">
                      met · {formatHours(compliance.nightLpn.hours)}/{compliance.nightLpn.hoursGoal}h
                    </em>
                  ) : (
                    <em>
                      short
                      {compliance.nightLpn.unitsMet
                        ? ''
                        : ` · 1st ${formatCount(compliance.nightLpn.floors['1st Floor'])}/1 · 2nd ${formatCount(compliance.nightLpn.floors['2nd Floor'])}/1`}
                      {compliance.nightLpn.hoursMet
                        ? ''
                        : ` · ${formatHours(compliance.nightLpn.hours)}/${compliance.nightLpn.hoursGoal}h`}
                    </em>
                  )
                ) : compliance.short[role] > 1e-9 ? (
                  <em>short {formatCount(compliance.short[role])}</em>
                ) : (
                  <em className="ok">met</em>
                )}
              </li>
            ))}
          </ul>
          {compliance.substitutions.length > 0 ? (
            <p className="pa-sub">
              Substitution:{' '}
              {compliance.substitutions
                .map((item) => `${item.from} → ${item.to} ${formatCount(item.amount)}`)
                .join(' · ')}
            </p>
          ) : (
            <p className="muted">No RN/LPN substitution applied.</p>
          )}
          <p className="muted">Building minimums stay separate from these PA ratios.</p>
        </div>
      ) : null}
    </div>
  )
}
