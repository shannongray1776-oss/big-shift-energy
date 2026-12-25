import { useMemo, useState } from 'react'
import { SHIFTS, formatHours } from '../lib/staffing'
import type { DayMetrics, ShiftId } from '../lib/types'

export default function HoursBreakdownCard({ metrics }: { metrics: DayMetrics }) {
  const [mode, setMode] = useState<'position' | 'source' | 'shift'>('position')
  const [shift, setShift] = useState<'daily' | ShiftId>('daily')

  const rows = useMemo(() => {
    if (mode === 'shift') {
      const shiftRows: Array<[string, number]> = SHIFTS.map((item) => {
        const total = metrics.hoursTable.reduce((sum, row) => {
          const split = row.byShift[item.id]
          return sum + split.regular + split.agency
        }, 0)
        return [`${item.id === '1' ? '1st' : item.id === '2' ? '2nd' : 'Night'} · ${item.hours.toLowerCase()}`, total]
      })
      shiftRows.push(['Daily total', metrics.totalHours])
      return shiftRows
    }

    const pick = (role: 'RN' | 'LPN' | 'CNA') => {
      const row = metrics.hoursTable.find((item) => item.role === role)
      if (!row) return 0
      if (shift === 'daily') return row.total.regular + row.total.agency
      return row.byShift[shift].regular + row.byShift[shift].agency
    }

    if (mode === 'source') {
      const inHouse =
        shift === 'daily'
          ? metrics.regularHours
          : metrics.hoursTable.reduce((sum, row) => sum + row.byShift[shift].regular, 0)
      const agency =
        shift === 'daily'
          ? metrics.agencyHours
          : metrics.hoursTable.reduce((sum, row) => sum + row.byShift[shift].agency, 0)
      return [
        ['In-House', inHouse],
        ['Agency', agency],
        ['Total', inHouse + agency],
      ] as const
    }

    return [
      ['RN', pick('RN')],
      ['LPN', pick('LPN')],
      ['CNA', pick('CNA')],
      ['Total', pick('RN') + pick('LPN') + pick('CNA')],
    ] as const
  }, [metrics, mode, shift])

  return (
    <section className="hours-card-v2" data-testid="hours-breakdown" aria-label="Hours breakdown">
      <h2>Hours Breakdown</h2>
      <div className="seg-pills" role="tablist" aria-label="Hours view">
        {(
          [
            ['position', 'Position'],
            ['source', 'In-House / Agency'],
            ['shift', 'Shift'],
          ] as const
        ).map(([key, label]) => (
          <button key={key} type="button" className={mode === key ? 'active' : ''} onClick={() => setMode(key)}>
            {label}
          </button>
        ))}
      </div>
      {mode !== 'shift' ? (
        <div className="seg-pills" style={{ marginTop: 8 }}>
          {(
            [
              ['daily', 'Day'],
              ['1', '1st'],
              ['2', '2nd'],
              ['3', 'Night'],
            ] as const
          ).map(([key, label]) => (
            <button key={key} type="button" className={shift === key ? 'active' : ''} onClick={() => setShift(key)}>
              {label}
            </button>
          ))}
        </div>
      ) : null}
      <div className="hours-rows">
        {rows.map(([label, value]) => (
          <div key={label} className="hours-row">
            <span>{label}</span>
            <strong>{formatHours(value)}h</strong>
          </div>
        ))}
      </div>
    </section>
  )
}
