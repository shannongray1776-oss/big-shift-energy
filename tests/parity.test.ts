import { describe, expect, it } from 'vitest'
import { datesForRotationMonth, rotationSummary, weekIndexForDate } from '../src/lib/masterRotation'
import { readFileSync } from 'node:fs'

describe('HP parity helpers', () => {
  it('expands Week 1 / Week 2 from the facility Sunday anchor', () => {
    expect(weekIndexForDate('2026-12-27', '2026-12-27')).toBe(1)
    expect(weekIndexForDate('2027-01-03', '2026-12-27')).toBe(2)
    const dates = datesForRotationMonth(
      {
        staffName: 'Riley Hart',
        role: 'CNA',
        week1: [
          { weekday: 0, timeRange: '6A-2P', hours: 7.5 },
          { weekday: 4, timeRange: '6A-2P', hours: 7.5 },
          { weekday: 5, timeRange: '6A-2P', hours: 7.5 },
        ],
        week2: [{ weekday: 2, timeRange: '6A-2P', hours: 7.5 }],
      },
      '2027-01',
      '2026-12-27',
    )
    expect(dates).toContain('2027-01-01')
    expect(dates).toContain('2027-01-05')
    expect(rotationSummary({
      staffName: 'Riley Hart',
      role: 'CNA',
      week1: [{ weekday: 0, timeRange: '6A-2P', hours: 7.5 }],
      week2: [{ weekday: 2, timeRange: '6A-2P', hours: 7.5 }],
    })).toMatch(/Week 1: Sun/)
  })

  it('does not seed sample staff into live buildings and keeps demo copy guardrails', () => {
    const demo = readFileSync(new URL('../src/pages/DemoPage.tsx', import.meta.url), 'utf8')
    expect(demo).toContain('if (isLive)')
    expect(demo).toContain('todayIso()')
    expect(demo).not.toMatch(/tracker|tracking|Huntingdon|HP Staffing|SolReviva/i)
    const live = readFileSync(new URL('../src/components/LiveParityPanels.tsx', import.meta.url), 'utf8')
    expect(live).toContain('Call-Off Log')
    expect(live).toContain('Open Shifts')
    expect(live).toContain('Outage Watch')
    expect(live).toContain('Staffing Notes')
    expect(live).toContain('Master Rotation')
    expect(live).toContain('Email all staff')
    expect(live).not.toMatch(/tracker|tracking|Huntingdon|HP Staffing|SolReviva/i)
    const sheet = readFileSync(new URL('../src/components/ZonesSheet.tsx', import.meta.url), 'utf8')
    expect(sheet).toContain('print-page-hours')
    expect(sheet).toContain('facilityName')
    expect(sheet).not.toMatch(/, 2026/)
  })
})
