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
  buildAnnouncementAlertMessages,
  buildNeedAlertMessages,
  collectOpenNeeds,
  createMemoryEmailSendStore,
  demoEmailForName,
  diffNewlyOpenedNeeds,
  needEmailContent,
  needEmailRecipients,
  normalizeStaffRole,
  previewAnnouncementEmail,
  previewNeedEmail,
  sendResendEmailBatch,
  simulateDemoEmailDelivery,
  staffEmailAccounts,
  staffPickupRole,
  type EmailAlertAccount,
  type EmailAlertMessage,
} from '../src/lib/emailAlerts'
import { datesInMonth, rolloverDemoMonth } from '../src/lib/masterSchedule'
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
      expect(payload.html).toContain('#0B192C')
      expect(payload.html).toContain('#F4B942')
      expect(payload.html).toContain('Space Grotesk')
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

  it('uses table-based branded templates with preview helpers', () => {
    const need = previewNeedEmail('https://demo.test')
    const announcement = previewAnnouncementEmail('https://demo.test')
    for (const payload of [need, announcement]) {
      expect(payload.html).toContain('role="presentation"')
      expect(payload.html).toContain('BIG SHIFT ENERGY')
      expect(payload.html).toContain('/brand/app-icon.png')
      expect(payload.html).toContain('View ')
      expect(payload.html).toContain('You received this because email alerts are on')
      expect(payload.html).not.toMatch(/Huntingdon|HP Staffing|SolReviva/i)
      expect(payload.text.length).toBeGreaterThan(20)
    }
    expect(need.html).toContain('NEED')
    expect(need.html).toContain('Hours')
    expect(announcement.html).toContain('URGENT')
    const sheet = readFileSync(new URL('../src/components/EmailAlertsSheet.tsx', import.meta.url), 'utf8')
    expect(sheet).toContain('preview-need-email')
    expect(sheet).toContain('preview-announcement-email')
    expect(sheet).toContain('srcDoc={previewEmail.html}')
  })

  it('matches CNA aliases, roster fallback, and excludes the reviewer account', () => {
    expect(normalizeStaffRole('Aide')).toBe('CNA')
    expect(normalizeStaffRole('STNA')).toBe('CNA')
    expect(normalizeStaffRole('Nursing Assistant')).toBe('CNA')
    expect(normalizeStaffRole('NA')).toBe('CNA')
    expect(normalizeStaffRole('LPN SUP')).toBe('LPN')
    expect(normalizeStaffRole('RN SUP')).toBe('RN')

    const accounts: EmailAlertAccount[] = [
      aliasAccount('casey', 'casey.alias.cna@example.com', 'CNA'),
      aliasAccount('avery', 'avery.alias.aide@example.com', 'Aide'),
      aliasAccount('sid', 'sid.alias.stna@example.com', 'STNA'),
      aliasAccount('nina', 'nina.alias.assist@example.com', 'Nursing Assistant'),
      aliasAccount('pat', 'pat.alias.na@example.com', 'NA'),
      aliasAccount('riley', 'riley.roster.cna@example.com', '', 'CNA'),
      aliasAccount('logan', 'logan.alias.lpn@example.com', 'LPN'),
      { ...aliasAccount('ivy', 'ivy.inactive.cna@example.com', 'CNA'), active: false },
      { ...aliasAccount('omar', 'omar.muted.cna@example.com', 'CNA'), emailAlertsEnabled: false },
      aliasAccount('reviewer', 'playreviewer@bigshiftenergy.app', 'CNA'),
    ]
    expect(staffPickupRole(accounts[5]!)).toBe('CNA')
    expect(needEmailRecipients(accounts, 'CNA').map((item) => item.email).sort()).toEqual([
      'avery.alias.aide@example.com',
      'casey.alias.cna@example.com',
      'nina.alias.assist@example.com',
      'pat.alias.na@example.com',
      'riley.roster.cna@example.com',
      'sid.alias.stna@example.com',
    ])
    expect(needEmailRecipients(accounts, 'LPN').some((item) => item.email === 'logan.alias.lpn@example.com')).toBe(true)
    expect(announcementEmailRecipients(accounts).some((item) => item.email === 'playreviewer@bigshiftenergy.app')).toBe(false)
  })

  it('emails a NEED once per recipient and again only after it closes', () => {
    const store = createMemoryEmailSendStore()
    const accounts = [aliasAccount('casey', 'casey.dedupe@example.com', 'CNA')]
    const need = {
      id: 'dup-need-open',
      zone: '1st Floor' as const,
      role: 'CNA' as const,
      shift: '1' as const,
      date: '2026-12-26',
      window: 'full' as const,
      hours: 8,
      timeLabel: '7A–3P',
    }
    const first = buildNeedAlertMessages([need], accounts, 'https://demo.test', store)
    const second = buildNeedAlertMessages([need], accounts, 'https://demo.test', store)
    expect(first.messages).toHaveLength(1)
    expect(second.messages).toHaveLength(0)
    store.clearNeed(['2026-12-26|dup-need-open'])
    const reopened = buildNeedAlertMessages([need], accounts, 'https://demo.test', store)
    expect(reopened.messages).toHaveLength(1)

    const announcementStore = createMemoryEmailSendStore()
    const posted = buildAnnouncementAlertMessages(
      { id: 'ann-1', title: 'One-time announcement', body: 'Please read this once.' },
      accounts,
      'https://demo.test',
      '',
      announcementStore,
    )
    const postedAgain = buildAnnouncementAlertMessages(
      { id: 'ann-1', title: 'One-time announcement', body: 'Please read this once.' },
      accounts,
      'https://demo.test',
      '',
      announcementStore,
    )
    expect(posted.messages).toHaveLength(1)
    expect(postedAgain.messages).toHaveLength(0)
  })

  it('treats unseen dates as new NEED rows and ignores already-open rows', () => {
    const seed = createSeedState()
    const dates = datesInMonth('2026-12')
    const initial = collectOpenNeeds(seed.assignments, dates)
    const snapshot = diffNewlyOpenedNeeds(null, initial, dates)
    expect(snapshot.fresh).toHaveLength(0)

    const target = seed.assignments.find((item) => item.name === 'Maya Chen' && item.date === '2026-12-26' && !item.calledOff)
    expect(target).toBeTruthy()
    const afterCallOff = seed.assignments.map((item) => (item.id === target!.id ? { ...item, calledOff: true } : item))
    const opened = collectOpenNeeds(afterCallOff, dates)
    const first = diffNewlyOpenedNeeds(snapshot.next, opened, dates)
    expect(first.fresh.length).toBeGreaterThan(0)
    const again = diffNewlyOpenedNeeds(first.next, opened, dates)
    expect(again.fresh).toHaveLength(0)

    const restored = afterCallOff.map((item) => (item.id === target!.id ? { ...item, calledOff: false } : item))
    const closed = diffNewlyOpenedNeeds(again.next, collectOpenNeeds(restored, dates), dates)
    expect(closed.closedKeys.length).toBeGreaterThan(0)
    const reopened = diffNewlyOpenedNeeds(closed.next, opened, dates)
    expect(reopened.fresh.length).toBeGreaterThan(0)
  })

  it('opens NEED email rows after remove, blank rollover, and keeps demo delivery offline', async () => {
    const seed = createSeedState()
    const dates = datesInMonth('2026-12')
    const before = collectOpenNeeds(seed.assignments, dates)
    const snapshot = diffNewlyOpenedNeeds(null, before, dates)
    const removable = seed.assignments.find((item) => item.role === 'RN' && item.date === '2026-12-26' && !item.canceled)
    const removed = seed.assignments.filter((item) => item.id !== removable?.id)
    const afterRemove = diffNewlyOpenedNeeds(snapshot.next, collectOpenNeeds(removed, dates), dates)
    expect(afterRemove.fresh.some((need) => need.role === 'RN')).toBe(true)

    const carried = rolloverDemoMonth(
      seed.assignments.filter((item) => !(item.name === 'Maya Chen' && item.date === '2026-12-25')),
      seed.censusByDate,
      '2026-12',
      { mode: 'carry' },
    )
    const carriedNeeds = collectOpenNeeds(carried.assignments, carried.dates)
    const carriedDiff = diffNewlyOpenedNeeds(snapshot.next, carriedNeeds, carried.dates)
    expect(carriedDiff.fresh.some((need) => need.role === 'RN' && need.date.startsWith('2027-01'))).toBe(true)

    const rolled = rolloverDemoMonth(seed.assignments, seed.censusByDate, '2026-12', { mode: 'blank' })
    expect(rolled.targetMonth).toBe('2027-01')
    const januaryNeeds = collectOpenNeeds(rolled.assignments, rolled.dates)
    expect(januaryNeeds.length).toBeGreaterThan(0)
    const januaryDiff = diffNewlyOpenedNeeds(snapshot.next, januaryNeeds, rolled.dates)
    expect(januaryDiff.fresh.length).toBeGreaterThan(0)

    const previousFetch = globalThis.fetch
    let fetchCalls = 0
    globalThis.fetch = (async () => {
      fetchCalls += 1
      throw new Error('demo must not call mail APIs')
    }) as typeof fetch
    const delivery = simulateDemoEmailDelivery(januaryDiff.fresh.length ? buildNeedAlertMessages(januaryDiff.fresh.slice(0, 1), [aliasAccount('casey', 'casey.demo@example.com', 'CNA')]).messages : [])
    expect(delivery.mode).toBe('demo')
    expect(fetchCalls).toBe(0)
    globalThis.fetch = previousFetch
  })

  it('batches Resend sends, retries 429s, and keeps going after one recipient fails', async () => {
    const calls: { url: string; body: unknown }[] = []
    let batchAttempts = 0
    const fetchImpl = (async (url: string | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body || 'null'))
      calls.push({ url: String(url), body })
      if (String(url).includes('/emails/batch')) {
        batchAttempts += 1
        if (batchAttempts === 1) {
          return new Response('slow down', { status: 429, headers: { 'retry-after': '0' } })
        }
        const items = Array.isArray(body) ? body : [body]
        return new Response(JSON.stringify({ data: items.map((_, index) => ({ id: `batch-${index}` })) }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      const to = Array.isArray(body?.to) ? body.to[0] : ''
      if (to === 'fail.cna@example.com') {
        return new Response('nope', { status: 500 })
      }
      return new Response(JSON.stringify({ id: 'single-1' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }) as typeof fetch

    const messages = Array.from({ length: 101 }, (_, index) => sampleMessage(`cna${index}@example.com`))
    const batched = await sendResendEmailBatch(messages, {
      apiKey: 're_test_batch',
      emailsUrl: 'https://api.resend.com/emails',
      fetchImpl,
      sleep: async () => undefined,
    })
    expect(batched.sent).toBe(101)
    expect(calls.filter((item) => item.url.endsWith('/emails/batch')).length).toBeGreaterThanOrEqual(2)
    expect(calls.some((item) => Array.isArray(item.body) && item.body.length === 100)).toBe(true)

    const fallbackCalls: string[] = []
    const fallbackFetch = (async (url: string | URL, init?: RequestInit) => {
      fallbackCalls.push(String(url))
      if (String(url).includes('/emails/batch')) {
        return new Response('batch down', { status: 500 })
      }
      const body = JSON.parse(String(init?.body || '{}')) as { to?: string[] }
      if (body.to?.[0] === 'fail.cna@example.com') return new Response('nope', { status: 400 })
      return new Response(JSON.stringify({ id: 'ok' }), { status: 200, headers: { 'content-type': 'application/json' } })
    }) as typeof fetch
    const partial = await sendResendEmailBatch(
      [sampleMessage('ann.cna@example.com'), sampleMessage('fail.cna@example.com'), sampleMessage('gia.cna@example.com')],
      {
        apiKey: 're_test_fallback',
        emailsUrl: 'https://api.resend.com/emails',
        fetchImpl: fallbackFetch,
        sleep: async () => undefined,
        attempts: 1,
      },
    )
    expect(partial.sent).toBe(2)
    expect(partial.failed).toBe(1)
    expect(fallbackCalls.some((url) => url.endsWith('/emails/batch'))).toBe(true)
  })
})

function aliasAccount(id: string, email: string, position: string, rosterPosition = position): EmailAlertAccount {
  return {
    id,
    name: id,
    role: (normalizeStaffRole(position || rosterPosition) || 'CNA') as Role,
    kind: 'regular',
    agency: false,
    email,
    emailAlertsEnabled: true,
    active: true,
    position,
    rosterPosition,
  }
}

function sampleMessage(to: string): EmailAlertMessage {
  const content = needEmailContent(
    {
      id: 'need-batch',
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
  return { ...content, to }
}

describe('landing page arc and copy guardrails', () => {
  it('covers the redesigned public sections without banned marketing terms', () => {
    const source = readFileSync(new URL('../src/pages/LandingPage.tsx', import.meta.url), 'utf8')
    expect(source).toContain('data-testid="landing-story"')
    expect(source).toContain('data-testid="landing-problems"')
    expect(source).toContain('data-testid="landing-features"')
    expect(source).toContain('data-testid="landing-benefits"')
    expect(source).toContain('landing-reel')
    expect(source).toContain('src="/bse-landing-reel.mp4?v=3"')
    expect(source).toContain('controls')
    expect(source).toContain('playsInline')
    expect(source).toContain('preload="metadata"')
    expect(source).toContain('Take control of your staffing. Before your staffing takes')
    expect(source).toContain('shannon-gray-640.jpg')
    expect(source).not.toMatch(/tracker|tracking|Huntingdon|HP Staffing|SolReviva|dummy-proof/i)
    const storyStart = source.indexOf('landing-story')
    const story = source.slice(storyStart, source.indexOf('id="implementation"'))
    expect(story).not.toMatch(/\bLPN\b/)
    expect(story).toContain('Shannon Gray, ADON')
    expect(story).toContain('Founder, Big Shift Energy')
    expect(story).toContain('Assistant Director of Nursing | Infection Prevention Certified')
    expect(source).toContain('className="price-grid-primary"')
    expect(source).not.toContain('price-grid price-grid-primary')
    const marketingCss = readFileSync(new URL('../src/marketing.css', import.meta.url), 'utf8')
    expect(marketingCss).toMatch(/\.price-grid-primary,\s*\.price-secondary,\s*\.price-specials \{[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/s)
    expect(source).toContain('$199/month')
    expect(source).toContain('$1,990/year')
    expect(source).toContain('$100/month')
    expect(source).toContain('$99 per building/month')
    expect(source).toContain('$299')
    expect(source).toContain('$399')
    expect(source).toContain('Multi-Facility')
    expect(source).toContain('3 months free')
    expect(source).toContain('agency staffing portal')
    expect(source).toContain('zones or master monthly schedule')
    expect(source).not.toMatch(/\$105|\$225|\$159|20% off|Launch Plan|90 days free/)
    expect(source).not.toMatch(/allshift|eshyft|shiftkey|incredible health/i)
    expect(source.indexOf('id="hero"')).toBeLessThan(source.indexOf('landing-problems'))
    expect(source.indexOf('landing-problems')).toBeLessThan(storyStart)
    expect(source.indexOf('landing-reel')).toBeLessThan(source.indexOf('landing-problems'))
    const demo = readFileSync(new URL('../src/pages/DemoPage.tsx', import.meta.url), 'utf8')
    expect(demo.replaceAll('/#pricing', '').replaceAll('hidePricing', '')).not.toMatch(/bse-landing-reel|landing-reel|<video|pricing|SolReviva|tracker|tracking/i)
    expect(demo).not.toMatch(/\$\d/)
    expect(demo).toContain('Exit Demo')
    expect(demo).toContain('to="/"')
    const publicCopy = [
      '../src/pages/LandingPage.tsx',
      '../src/pages/TermsPage.tsx',
      '../src/pages/PrivacyPage.tsx',
      '../src/pages/JoinPage.tsx',
      '../src/components/DemoGuide.tsx',
      '../src/components/AgencySyncPanel.tsx',
      '../src/components/LiveAgencySyncPanel.tsx',
      '../src/components/ShiftBoard.tsx',
      '../src/data/sample.ts',
      '../index.html',
    ]
      .map((file) => readFileSync(new URL(file, import.meta.url), 'utf8'))
      .join('\n')
    expect(publicCopy).not.toMatch(/Post to AllShifts|Post to Eshyft|such as AllShifts|AllShifts confirmed|Agency Sync · AllShifts/i)
    expect(publicCopy).not.toMatch(/shiftkey|incredible health/i)
    const terms = readFileSync(new URL('../src/pages/TermsPage.tsx', import.meta.url), 'utf8')
    expect(terms).toContain('connects confirmations from')
    expect(terms).toContain('your agency staffing portals')
    expect(terms).not.toMatch(/allshift|eshyft/i)
    const brand = readFileSync(new URL('../src/components/BrandMark.tsx', import.meta.url), 'utf8')
    expect(brand).toContain('/brand/app-icon.png')
    expect(brand).not.toContain('bse-icon')
  })
})
