import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { createSeedState } from '../src/data/sample'
import {
  CANCELED_BADGE,
  UNDO_CANCEL_LABEL,
  canceledBadgeLabel,
  canceledRowClass,
  restoreActionLabel,
} from '../src/lib/canceledStaff'
import { demoPathWithTab, demoTabFromRequest } from '../src/lib/demoTabs'
import {
  EMAIL_BRAND,
  EMAIL_FROM,
  EMAIL_REPLY_TO,
  announcementEmailContent,
  announcementEmailRecipients,
  buildNeedAlertMessages,
  demoEmailForName,
  needEmailContent,
  needEmailRecipients,
  staffEmailAccounts,
} from '../src/lib/emailAlerts'
import {
  ADMIN_JOIN_CODE,
  adminJoinPath,
  adminJoinUrl,
  generateAdminJoinCode,
  isAdminJoinCode,
} from '../src/lib/joinCodes'
import { evaluatePaDay, evaluatePaShift, nightLpnCoverage } from '../src/lib/paRatios'
import { staffDirectoryFromAssignments } from '../src/lib/preview'
import { NIGHT_LPN_HOUR_MINIMUM } from '../src/lib/staffing'
import type { Assignment, Floor, Role, ShiftId, ShiftLength } from '../src/lib/types'

let seq = 0

function person(
  date: string,
  shift: ShiftId,
  zone: Assignment['zone'],
  role: Role,
  name: string,
  length: ShiftLength = 1,
  extras: Partial<Assignment> = {},
): Assignment {
  seq += 1
  return {
    id: `t-${seq}`,
    name,
    role,
    zone: role === 'RN' ? 'House' : zone,
    shift,
    date,
    length,
    kind: 'regular',
    calledOff: false,
    ncns: false,
    canceled: false,
    window: length === 1 ? 'full' : 'early',
    ...extras,
  }
}

function nightBoard({
  firstLpn = 1,
  secondLpn = 1,
  extraHalf = false,
  cnaEachFloor = 3,
}: {
  firstLpn?: number
  secondLpn?: number
  extraHalf?: boolean
  cnaEachFloor?: number
} = {}): Assignment[] {
  const date = '2026-12-22'
  const rows: Assignment[] = [person(date, '3', 'House', 'RN', 'Night RN')]
  for (let i = 0; i < firstLpn; i += 1) {
    rows.push(person(date, '3', '1st Floor', 'LPN', `Night LPN 1-${i + 1}`))
  }
  for (let i = 0; i < secondLpn; i += 1) {
    rows.push(person(date, '3', '2nd Floor', 'LPN', `Night LPN 2-${i + 1}`))
  }
  if (extraHalf) rows.push(person(date, '3', '1st Floor', 'LPN', 'Night LPN half', 0.5))
  for (const floor of ['1st Floor', '2nd Floor'] as Floor[]) {
    for (let i = 0; i < cnaEachFloor; i += 1) {
      rows.push(person(date, '3', floor, 'CNA', `Night CNA ${floor} ${i + 1}`))
    }
  }
  return rows
}

describe('Night Shift PA LPN coverage', () => {
  it('meets PA ratios when each floor has 1 LPN and building hours are at least 17', () => {
    const rows = nightBoard({ extraHalf: true, cnaEachFloor: 3 })
    const coverage = nightLpnCoverage(rows, '2026-12-22')
    const result = evaluatePaShift(rows, '2026-12-22', '3', 84)
    expect(coverage.hours).toBeGreaterThanOrEqual(NIGHT_LPN_HOUR_MINIMUM)
    expect(coverage.unitsMet).toBe(true)
    expect(coverage.hoursMet).toBe(true)
    expect(result.nightLpn?.met).toBe(true)
    expect(result.required.LPN).toBe(2)
    expect(result.detail).toMatch(/LPN .+\/2 · .+\/17h/)
    expect(result.detail).not.toMatch(/1:40/)
  })

  it('stays short when 2 LPNs total under 17 hours', () => {
    const rows = nightBoard({ extraHalf: false, cnaEachFloor: 3 })
    const result = evaluatePaShift(rows, '2026-12-22', '3', 84)
    expect(result.nightLpn?.hours).toBe(16)
    expect(result.nightLpn?.unitsMet).toBe(true)
    expect(result.nightLpn?.hoursMet).toBe(false)
    expect(result.ok).toBe(false)
    expect(result.detail).toMatch(/16\/17h/)
  })

  it('stays short when hours are met but one floor has 0 LPNs', () => {
    const rows = nightBoard({ firstLpn: 2, secondLpn: 0, extraHalf: true, cnaEachFloor: 3 })
    const result = evaluatePaShift(rows, '2026-12-22', '3', 84)
    expect(result.nightLpn?.hours).toBeGreaterThanOrEqual(17)
    expect(result.nightLpn?.floors['2nd Floor']).toBe(0)
    expect(result.nightLpn?.unitsMet).toBe(false)
    expect(result.ok).toBe(false)
    expect(result.detail).toMatch(/2nd 0\/1/)
  })

  it('flips Night Shift from short to met when a half-shift lifts hours over 17', () => {
    const shortRows = nightBoard({ extraHalf: false, cnaEachFloor: 3 })
    const metRows = nightBoard({ extraHalf: true, cnaEachFloor: 3 })
    expect(evaluatePaShift(shortRows, '2026-12-22', '3', 84).ok).toBe(false)
    expect(evaluatePaShift(metRows, '2026-12-22', '3', 84).nightLpn?.met).toBe(true)
    const day = evaluatePaDay(metRows, '2026-12-22', 84)
    expect(day['3'].detail).toContain('/17h')
  })

  it('keeps 1st and 2nd shift LPN checks on the statutory census ratios', () => {
    const seed = createSeedState()
    const first = evaluatePaShift(seed.assignments, '2026-12-22', '1', 84)
    const second = evaluatePaShift(seed.assignments, '2026-12-22', '2', 84)
    expect(first.required.LPN).toBeCloseTo(84 / 25)
    expect(second.required.LPN).toBeCloseTo(84 / 30)
    expect(first.nightLpn).toBeUndefined()
  })
})

describe('canceled staff presentation', () => {
  it('uses strikethrough class, CANCELED badge, and Undo Cancel label', () => {
    const canceled = person('2026-12-22', '1', '1st Floor', 'CNA', 'Canceled Aide', 1, { canceled: true })
    const active = person('2026-12-22', '1', '1st Floor', 'CNA', 'Active Aide')
    expect(canceledRowClass(canceled)).toBe(' is-canceled')
    expect(canceledRowClass(active)).toBe('')
    expect(canceledBadgeLabel(canceled)).toBe(CANCELED_BADGE)
    expect(restoreActionLabel(canceled)).toBe(UNDO_CANCEL_LABEL)
    expect(restoreActionLabel(active)).toBe('Restore')
  })

  it('drops canceled staff out of Night Shift PA coverage', () => {
    const rows = nightBoard({ extraHalf: true, cnaEachFloor: 3 })
    const target = rows.find((row) => row.role === 'LPN' && row.zone === '2nd Floor')
    expect(target).toBeTruthy()
    target!.canceled = true
    const result = evaluatePaShift(rows, '2026-12-22', '3', 84)
    expect(result.nightLpn?.floors['2nd Floor']).toBe(0)
    expect(result.ok).toBe(false)
  })
})

describe('admin invite link and code', () => {
  it('exposes /join/admin and ADMIN_JOIN_CODE helpers', () => {
    expect(ADMIN_JOIN_CODE).toBe('BSE-ADMIN')
    expect(adminJoinPath()).toBe('/join/admin')
    expect(adminJoinPath('BSE-ADMIN')).toBe('/join/admin')
    expect(adminJoinPath('BSE-AD321')).toBe('/join/admin/BSE-AD321')
    expect(adminJoinUrl('BSE-ADMIN', 'https://example.test')).toBe('https://example.test/join/admin')
    expect(isAdminJoinCode('bse-admin')).toBe(true)
    expect(isAdminJoinCode(generateAdminJoinCode())).toBe(true)
    expect(isAdminJoinCode('BSE-STAFF')).toBe(false)
  })
})

describe('email alerts', () => {
  it('brands templates as Big Shift Energy and never names another facility', () => {
    const announcement = announcementEmailContent(
      { title: 'Holiday huddle', body: 'Confirm House RN coverage before 6:45 AM.', priority: 'urgent' },
      'https://demo.test',
    )
    const need = needEmailContent(
      {
        id: 'need-1',
        zone: '1st Floor',
        role: 'CNA',
        shift: '1',
        date: '2026-12-26',
        window: 'full',
        hours: 8,
        timeLabel: '7A–3P',
      },
      'https://demo.test',
    )
    for (const payload of [announcement, need]) {
      expect(payload.from).toBe(EMAIL_FROM)
      expect(payload.replyTo).toBe(EMAIL_REPLY_TO)
      expect(payload.html).toContain('BIG SHIFT ENERGY')
      expect(payload.html).toContain('#07294A')
      expect(payload.html).toContain('#D4A843')
      expect(payload.html).toContain('Plus Jakarta Sans')
      expect(payload.html).toContain('Inter')
      expect(payload.text).toContain(EMAIL_BRAND === 'Big Shift Energy' ? 'https://demo.test/demo?tab=' : '')
      expect(payload.html).not.toMatch(/Huntingdon|HP Staffing|SolReviva/i)
      expect(payload.text).not.toMatch(/Huntingdon|HP Staffing|SolReviva/i)
    }
    expect(announcement.url).toBe('https://demo.test/demo?tab=announcements')
    expect(need.url).toBe('https://demo.test/demo?tab=open-shifts')
    expect(demoTabFromRequest('open-shifts')).toBe('board')
    expect(demoPathWithTab('announcements')).toBe('/demo?tab=announcements')
  })

  it('fans announcements to opted-in staff and matches NEED emails by role', () => {
    const seed = createSeedState()
    const directory = staffDirectoryFromAssignments(seed.assignments)
    const accounts = staffEmailAccounts(directory, {
      [directory[0]!.id]: false,
    })
    const announcementRecipients = announcementEmailRecipients(accounts)
    expect(announcementRecipients.every((item) => item.emailAlertsEnabled)).toBe(true)
    expect(announcementRecipients.some((item) => item.id === directory[0]!.id)).toBe(false)

    const cna = accounts.find((item) => item.role === 'CNA' && item.emailAlertsEnabled)
    const lpn = accounts.find((item) => item.role === 'LPN' && item.emailAlertsEnabled)
    expect(cna).toBeTruthy()
    expect(needEmailRecipients(accounts, 'CNA').every((item) => item.role === 'CNA')).toBe(true)
    expect(needEmailRecipients(accounts, 'CNA').some((item) => item.id === lpn?.id)).toBe(false)

    const built = buildNeedAlertMessages(
      [
        {
          id: 'dup-need',
          zone: '2nd Floor',
          role: 'LPN',
          shift: '2',
          date: '2026-12-22',
          window: 'full',
          hours: 8,
          timeLabel: '3P–11P',
        },
        {
          id: 'dup-need',
          zone: '2nd Floor',
          role: 'LPN',
          shift: '2',
          date: '2026-12-22',
          window: 'full',
          hours: 8,
          timeLabel: '3P–11P',
        },
      ],
      accounts,
      'https://demo.test',
    )
    const uniqueTos = new Set(built.messages.map((item) => item.to))
    expect(built.messages.length).toBe(uniqueTos.size)
    expect(demoEmailForName('Maya Chen')).toBe('maya.chen@oakridge.example')
  })
})

describe('landing page arc and copy guardrails', () => {
  it('tells Story, Problems, Solutions, and Benefits without banned marketing terms', () => {
    const source = readFileSync(new URL('../src/pages/LandingPage.tsx', import.meta.url), 'utf8')
    expect(source).toContain('data-testid="landing-story"')
    expect(source).toContain('data-testid="landing-problems"')
    expect(source).toContain('data-testid="landing-solutions"')
    expect(source).toContain('data-testid="landing-benefits"')
    expect(source).toContain('landing-reel')
    expect(source).toContain('Read full story')
    expect(source).toContain('See details')
    expect(source).toContain('testId="expand-solutions"')
    expect(source).toContain('testId="expand-story"')
    expect(source).not.toMatch(/tracker|tracking|Huntingdon|HP Staffing|SolReviva/i)
    const story = source.slice(source.indexOf('landing-story'), source.indexOf('landing-problems'))
    expect(story).not.toMatch(/\bLPN\b/)
    expect(source.indexOf('landing-reel')).toBeLessThan(source.indexOf('tile-nav-section'))
    expect(source.indexOf('tile-nav-section')).toBeLessThan(source.indexOf('landing-story'))
  })
})
