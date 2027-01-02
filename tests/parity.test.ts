import { describe, expect, it } from 'vitest'
import { datesForRotationMonth, rotationSummary, weekIndexForDate } from '../src/lib/masterRotation'
import { applyLiveNeedPolicy } from '../src/lib/needPolicy'
import { applyRotationPreview, previewRotationApply } from '../src/lib/rotationApply'
import { liveChatThreads } from '../src/lib/chat'
import { passwordResetEmail, brandIconUrl } from '../server/src/mail'
import { evaluateFacilityDay, evaluateFacilityPpd } from '../src/lib/facilityRules'
import { workbookFromRows } from '../src/lib/xlsxWrite'
import { printSheetDate } from '../src/data/sample'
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
    expect(live).toContain('Delete this staffing note?')
    const pto = readFileSync(new URL('../src/components/PtoPanel.tsx', import.meta.url), 'utf8')
    expect(pto).not.toContain('pto-signature-settings')
    expect(pto).toContain('Sign approval')
    const alerts = readFileSync(new URL('../src/components/EmailAlertsSheet.tsx', import.meta.url), 'utf8')
    expect(alerts).toContain('Approval signature')
    expect(live).toContain('Master Rotation')
    expect(live).toContain('Email all staff')
    expect(live).not.toMatch(/tracker|tracking|Huntingdon|HP Staffing|SolReviva/i)
    const sheet = readFileSync(new URL('../src/components/ZonesSheet.tsx', import.meta.url), 'utf8')
    expect(sheet).toContain('print-page-hours')
    expect(sheet).toContain('facilityName')
    expect(sheet).toContain('printSheetDate')
    expect(sheet).not.toMatch(/dateLabel\.replace/)
    expect(demo).toContain('BrandWordmark')
    expect(demo).not.toContain('BIG SHIFT ENERGY')
    expect(printSheetDate('2026-12-31')).toBe('Thursday, Dec 31, 2026')
  })

  it('strips NEED rows when the census shift ratio is already met', () => {
    const assignments = [
      { id: 'rn', name: 'House RN', role: 'RN' as const, zone: 'House' as const, shift: '1' as const, date: '2026-12-31', length: 1 as const, kind: 'regular' as const, calledOff: false, hours: 7.5 },
      { id: 'lpn1', name: 'LPN One', role: 'LPN' as const, zone: '1st Floor' as const, shift: '1' as const, date: '2026-12-31', length: 1 as const, kind: 'regular' as const, calledOff: false, hours: 7.5 },
      { id: 'lpn2', name: 'LPN Two', role: 'LPN' as const, zone: '2nd Floor' as const, shift: '1' as const, date: '2026-12-31', length: 1 as const, kind: 'regular' as const, calledOff: false, hours: 7.5 },
      { id: 'lpn3', name: 'LPN Three', role: 'LPN' as const, zone: '1st Floor' as const, shift: '1' as const, date: '2026-12-31', length: 1 as const, kind: 'regular' as const, calledOff: false, hours: 7.5 },
      { id: 'lpn4', name: 'LPN Four', role: 'LPN' as const, zone: '2nd Floor' as const, shift: '1' as const, date: '2026-12-31', length: 1 as const, kind: 'regular' as const, calledOff: false, hours: 7.5 },
      ...Array.from({ length: 8 }, (_, index) => ({
        id: `cna-${index}`,
        name: `CNA ${index}`,
        role: 'CNA' as const,
        zone: (index < 4 ? '1st Floor' : '2nd Floor') as '1st Floor' | '2nd Floor',
        shift: '1' as const,
        date: '2026-12-31',
        length: 1 as const,
        kind: 'regular' as const,
        calledOff: false,
        hours: 7.5,
      })),
    ]
    const boards = applyLiveNeedPolicy(assignments, '2026-12-31', 40, { rulesMode: 'pa' })
    expect(boards[0]?.needs ?? []).toHaveLength(0)
  })

  it('applies a night rotation onto shift 3 and builds roster DMs', () => {
    const preview = previewRotationApply({
      rotation: {
        staffName: 'Night CNA',
        role: 'CNA',
        week1: [{ weekday: 4, timeRange: '10P-6A', hours: 7.5 }],
        week2: [],
      },
      assignments: [],
      ptoRequests: [],
      shiftRequests: [],
      month: '2026-12',
      today: '2026-12-31',
      week1Sunday: '2026-12-27',
    })
    expect(preview.added[0]?.shift).toBe('3')
    expect(applyRotationPreview([], preview)).toHaveLength(preview.added.length)
    const threads = liveChatThreads([{ name: 'Riley Hart', role: 'CNA' }])
    expect(threads.some((thread) => thread.peer?.name === 'Riley Hart')).toBe(true)
    expect(threads.some((thread) => thread.name === 'Maya Chen')).toBe(false)
  })

  it('routes logos through BrandMark and the shared brand icon path', () => {
    const files = [
      '../src/pages/AppPage.tsx',
      '../src/pages/LoginPage.tsx',
      '../src/pages/ForgotPasswordPage.tsx',
      '../src/pages/ResetPasswordPage.tsx',
      '../src/pages/DemoPage.tsx',
      '../src/components/BrandMark.tsx',
      '../server/src/mail.ts',
    ]
    for (const file of files) {
      const source = readFileSync(new URL(file, import.meta.url), 'utf8')
      expect(source).not.toMatch(/hexagon|obsidian|bse-logo|3b-/i)
    }
    expect(readFileSync(new URL('../src/pages/AppPage.tsx', import.meta.url), 'utf8')).toContain('ComingSoon')
    expect(readFileSync(new URL('../src/pages/LoginPage.tsx', import.meta.url), 'utf8')).toContain('ComingSoon')
    expect(readFileSync(new URL('../src/components/ComingSoon.tsx', import.meta.url), 'utf8')).toContain('Coming soon — sign-in opens shortly')
    expect(readFileSync(new URL('../src/components/BrandMark.tsx', import.meta.url), 'utf8')).toContain('/brand/app-icon.png')
    expect(readFileSync(new URL('../src/components/BrandMark.tsx', import.meta.url), 'utf8')).not.toContain('bse-icon')
    expect(brandIconUrl('https://example.test')).toBe('https://example.test/brand/app-icon.png?v=c4')
    expect(passwordResetEmail('https://example.test/reset').html).toContain('/brand/app-icon.png')
    const concept3 = readFileSync(new URL('../public/icon-512.png', import.meta.url))
    const legacyPath = readFileSync(new URL('../public/brand/bse-icon.png', import.meta.url))
    expect(legacyPath.equals(concept3)).toBe(true)
    expect(readFileSync(new URL('../public/brand/app-icon.png', import.meta.url)).equals(concept3)).toBe(true)
  })

  it('scores custom minimums and writes a real Excel workbook', () => {
    const day = evaluateFacilityDay([], '2026-12-31', 20, {
      rulesMode: 'custom',
      customMinimums: { houseRn: 1, lpn: { '1': 2 }, cna: { '1': 3 } },
    })
    expect(day['1'].ok).toBe(false)
    expect(evaluateFacilityPpd(2, 20, 40, { rulesMode: 'custom', customMinimums: { ppd: 3.5 } }).ok).toBe(false)
    const book = workbookFromRows([
      ['Name', 'Role'],
      ['Riley Hart', 'CNA'],
    ])
    expect(book.type).toContain('spreadsheetml')
    expect(book.size).toBeGreaterThan(100)
  })
})
