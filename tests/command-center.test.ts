import { describe, expect, it } from 'vitest'
import { SEEDED_CHAT, createSeedState } from '../src/data/sample'
import { filterThreads, groupedThreads, lastMessageForThread } from '../src/lib/chat'
import { complianceTrendForDate, weekStartSunday } from '../src/lib/complianceTrend'
import { countMonthNeeds, datesInMonth, DEMO_MONTH } from '../src/lib/masterSchedule'
import {
  previewBannerText,
  previewHidesPto,
  previewIsReadOnly,
  previewViewForStaff,
  staffDirectoryFromAssignments,
} from '../src/lib/preview'
import { activeAssignments, buildDayBoards, hoursForLength, hoursTable } from '../src/lib/staffing'
import type { Assignment, Role } from '../src/lib/types'

function fillNeed(assignments: Assignment[], date: string): Assignment[] {
  const slot = buildDayBoards(assignments, date).flatMap((board) => board.needs)[0]
  if (!slot) throw new Error(`No NEED slot on ${date}`)
  const filled: Assignment = {
    id: `asg-test-fill-${date}`,
    name: 'Test Fill Nurse',
    role: slot.role,
    zone: slot.zone,
    shift: slot.shift,
    date,
    length: slot.window === 'full' ? 1 : 0.5,
    kind: 'regular',
    window: slot.window,
    calledOff: false,
    ncns: false,
    canceled: false,
  }
  return [...assignments, filled]
}

describe('live monthly open-shift recomputation', () => {
  it('drops the month total and that day badge as soon as a NEED is filled', () => {
    const seed = createSeedState()
    const dates = datesInMonth(DEMO_MONTH)
    const before = countMonthNeeds(seed.assignments, dates, seed.censusByDate)
    const date = dates.find((iso) => (before.byDate[iso] ?? 0) > 0)
    expect(date).toBeTruthy()
    const dayBefore = before.byDate[date!]
    const filled = fillNeed(seed.assignments, date!)
    const after = countMonthNeeds(filled, dates, seed.censusByDate)
    expect(after.byDate[date!]).toBe(dayBefore - 1)
    expect(after.total).toBe(before.total - 1)
  })
})

describe('week-over-week compliance trend', () => {
  it('scores Sunday-Saturday weeks from live PA ratios and 3.20 PPD', () => {
    const seed = createSeedState()
    expect(weekStartSunday('2026-12-24')).toBe('2026-12-20')
    const trend = complianceTrendForDate(seed.assignments, '2026-12-24', seed.censusByDate, seed.extraHours)
    expect(trend.current.start).toBe('2026-12-20')
    expect(trend.prior.start).toBe('2026-12-13')
    expect(trend.hasCurrent).toBe(true)
    expect(trend.hasPrior).toBe(true)
    expect(trend.delta).toBe((trend.current.pct ?? 0) - (trend.prior.pct ?? 0))
    expect(trend.subline).toMatch(/This week \d+% · Last week \d+%/)
  })

  it('shows no prior-week baseline when last week has no loaded days', () => {
    const seed = createSeedState()
    const trend = complianceTrendForDate(seed.assignments, '2026-12-03', seed.censusByDate, seed.extraHours)
    expect(trend.hasPrior).toBe(false)
    expect(trend.label).toBe('No prior-week baseline yet')
    expect(trend.delta).toBeNull()
  })
})

describe('preview as staff', () => {
  it('is read-only, keeps agency PTO hidden, and labels the banner', () => {
    const seed = createSeedState()
    const directory = staffDirectoryFromAssignments(seed.assignments)
    const inHouse = directory.find((item) => !item.agency)
    const agency = directory.find((item) => item.agency)
    expect(inHouse).toBeTruthy()
    expect(agency).toBeTruthy()
    expect(previewViewForStaff(inHouse!)).toBe('inhouse')
    expect(previewViewForStaff(agency!)).toBe('agency')
    expect(previewHidesPto(inHouse)).toBe(false)
    expect(previewHidesPto(agency)).toBe(true)
    expect(previewIsReadOnly({ active: true, staff: inHouse!, adminView: 'admin' })).toBe(true)
    expect(previewBannerText(inHouse!)).toBe(`Previewing as ${inHouse!.name} (${inHouse!.role}) · Exit Preview`)
  })
})

describe('team chat categories', () => {
  it('keeps facility, position, and direct threads in separate sections', () => {
    const sections = groupedThreads('all')
    expect(sections.map((item) => item.title)).toEqual(['Facility Channels', 'Position Groups', 'Direct Messages'])
    expect(filterThreads('groups').every((item) => item.category === 'facility')).toBe(true)
    expect(filterThreads('positions').every((item) => item.category === 'position')).toBe(true)
    expect(filterThreads('direct').every((item) => item.category === 'direct')).toBe(true)
    const dana = filterThreads('direct').find((item) => item.peer?.name === 'Dana Ruiz')
    expect(dana?.peer?.role).toBe('LPN')
    expect(lastMessageForThread(SEEDED_CHAT, 'dm-casey-bloom')?.sender.role).toBe('Agency')
  })
})

describe('hours breakdown by position', () => {
  it('splits RN, LPN, and CNA hours into in-house and agency totals', () => {
    const seed = createSeedState()
    const date = seed.assignments[0]?.date
    expect(date).toBeTruthy()
    const roles: Role[] = ['RN', 'LPN', 'CNA']
    const table = hoursTable(seed.assignments, date!)
    for (const role of roles) {
      const people = activeAssignments(seed.assignments, date!).filter((item) => item.role === role)
      const inHouse = people.filter((item) => item.kind !== 'agency').reduce((sum, item) => sum + hoursForLength(item.length), 0)
      const agency = people.filter((item) => item.kind === 'agency').reduce((sum, item) => sum + hoursForLength(item.length), 0)
      const row = table.find((item) => item.role === role)
      expect(row?.total.regular).toBe(inHouse)
      expect(row?.total.agency).toBe(agency)
    }
  })
})
