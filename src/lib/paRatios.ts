import {
  FLOORS,
  NIGHT_LPN_HOUR_MINIMUM,
  PA_PPD_MINIMUM,
  SHIFTS,
  activeAssignments,
  countStaff,
  formatCount,
  formatHours,
  formatPpd,
  hoursForRole,
} from './staffing'
import type { Assignment, Floor, Role, RoleCounts, ShiftId } from './types'

export const PA_RN_RATIO = 250
export const PA_NIGHT_LPN_PER_UNIT = 1
export const PA_NIGHT_LPN_UNITS = 2

export const PA_LPN_RATIO: Record<ShiftId, number> = {
  '1': 25,
  '2': 30,
  '3': 40,
}

export const PA_CNA_RATIO: Record<ShiftId, number> = {
  '1': 10,
  '2': 11,
  '3': 15,
}

export interface PaRoleNeed {
  role: Role
  required: number
  staffed: number
  covered: number
  short: number
  ratioLabel: string
}

export interface PaSubstitution {
  from: Role
  to: Role
  amount: number
}

export interface NightLpnCoverage {
  hours: number
  hoursGoal: number
  hoursMet: boolean
  floors: Record<Floor, number>
  unitsMet: boolean
  met: boolean
  perUnit: number
}

export interface PaShiftCompliance {
  shift: ShiftId
  census: number
  staffed: RoleCounts
  required: RoleCounts
  covered: RoleCounts
  short: RoleCounts
  substitutions: PaSubstitution[]
  ok: boolean
  label: string
  detail: string
  nightLpn?: NightLpnCoverage
}

export interface PaPpdCompliance {
  ppd: number
  census: number
  hours: number
  requiredHours: number
  shortHours: number
  shortPpd: number
  ok: boolean
  tone: 'green' | 'amber' | 'red'
  label: string
}

function roundFte(value: number): number {
  return Math.round(value * 100) / 100
}

export function requiredPaRn(census: number): number {
  return Math.max(1, Math.ceil(Math.max(census, 0) / PA_RN_RATIO))
}

export function requiredPaLpn(census: number, shift: ShiftId): number {
  if (shift === '3') return PA_NIGHT_LPN_PER_UNIT * PA_NIGHT_LPN_UNITS
  return roundFte(Math.max(census, 0) / PA_LPN_RATIO[shift])
}

export function nightLpnCoverage(assignments: Assignment[], date: string): NightLpnCoverage {
  const nightLpns = activeAssignments(assignments, date, '3').filter((person) => person.role === 'LPN')
  const floors = {
    '1st Floor': countStaff(nightLpns.filter((person) => person.zone === '1st Floor')).LPN,
    '2nd Floor': countStaff(nightLpns.filter((person) => person.zone === '2nd Floor')).LPN,
  } as Record<Floor, number>
  const hours = hoursForRole(nightLpns, 'LPN')
  const unitsMet =
    floors['1st Floor'] + 1e-9 >= PA_NIGHT_LPN_PER_UNIT && floors['2nd Floor'] + 1e-9 >= PA_NIGHT_LPN_PER_UNIT
  const hoursMet = hours + 1e-9 >= NIGHT_LPN_HOUR_MINIMUM
  return {
    hours,
    hoursGoal: NIGHT_LPN_HOUR_MINIMUM,
    hoursMet,
    floors,
    unitsMet,
    met: unitsMet && hoursMet,
    perUnit: PA_NIGHT_LPN_PER_UNIT,
  }
}

function nightLpnDetail(staffed: number, coverage: NightLpnCoverage): string {
  const hours = `${formatHours(coverage.hours)}/${coverage.hoursGoal}h`
  const hoursShort = coverage.hoursMet ? '' : ` (-${formatHours(coverage.hoursGoal - coverage.hours)}h)`
  if (coverage.unitsMet) {
    return `LPN ${formatCount(staffed)}/${PA_NIGHT_LPN_PER_UNIT * PA_NIGHT_LPN_UNITS} · ${hours}${hoursShort}`
  }
  const floors = FLOORS.map((floor) => {
    const have = coverage.floors[floor]
    const short = have + 1e-9 < PA_NIGHT_LPN_PER_UNIT ? ` (-${formatCount(PA_NIGHT_LPN_PER_UNIT - have)})` : ''
    return `${floor === '1st Floor' ? '1st' : '2nd'} ${formatCount(have)}/1${short}`
  }).join(' · ')
  return `LPN ${floors} · ${hours}${hoursShort}`
}

export function requiredPaCna(census: number, shift: ShiftId): number {
  return roundFte(Math.max(census, 0) / PA_CNA_RATIO[shift])
}

export function requiredPaCounts(census: number, shift: ShiftId): RoleCounts {
  return {
    RN: requiredPaRn(census),
    LPN: requiredPaLpn(census, shift),
    CNA: requiredPaCna(census, shift),
  }
}

export function staffedPaCounts(assignments: Assignment[], date: string, shift: ShiftId): RoleCounts {
  return countStaff(activeAssignments(assignments, date, shift))
}

function applySubstitution(
  surplus: number,
  gap: number,
): { used: number; remainingSurplus: number; remainingGap: number } {
  const used = Math.min(Math.max(surplus, 0), Math.max(gap, 0))
  return {
    used: roundFte(used),
    remainingSurplus: roundFte(Math.max(surplus, 0) - used),
    remainingGap: roundFte(Math.max(gap, 0) - used),
  }
}

export function evaluatePaShift(
  assignments: Assignment[],
  date: string,
  shift: ShiftId,
  census: number,
): PaShiftCompliance {
  const staffed = staffedPaCounts(assignments, date, shift)
  const statutoryLpn = roundFte(Math.max(census, 0) / PA_LPN_RATIO[shift])
  const nightLpn = shift === '3' ? nightLpnCoverage(assignments, date) : undefined
  const required = requiredPaCounts(census, shift)
  const substitutions: PaSubstitution[] = []

  const rnCovered = Math.min(staffed.RN, required.RN)
  let rnSurplus = roundFte(Math.max(0, staffed.RN - required.RN))
  const rnShort = roundFte(Math.max(0, required.RN - staffed.RN))

  const lpnGap = nightLpn ? 0 : Math.max(0, required.LPN - staffed.LPN)
  const rnToLpn = applySubstitution(rnSurplus, lpnGap)
  if (rnToLpn.used > 0) substitutions.push({ from: 'RN', to: 'LPN', amount: rnToLpn.used })
  rnSurplus = rnToLpn.remainingSurplus
  const lpnCoveredDirect = Math.min(staffed.LPN, required.LPN)
  const lpnCovered = nightLpn ? staffed.LPN : roundFte(lpnCoveredDirect + rnToLpn.used)
  const lpnShort = nightLpn
    ? nightLpn.met
      ? 0
      : roundFte(
          Math.max(0, PA_NIGHT_LPN_PER_UNIT - nightLpn.floors['1st Floor']) +
            Math.max(0, PA_NIGHT_LPN_PER_UNIT - nightLpn.floors['2nd Floor']) +
            (nightLpn.hoursMet ? 0 : Math.max(0.1, nightLpn.hoursGoal - nightLpn.hours)),
        )
    : rnToLpn.remainingGap
  let lpnSurplus = roundFte(Math.max(0, staffed.LPN - statutoryLpn) + rnSurplus)

  const cnaGap = Math.max(0, required.CNA - staffed.CNA)
  const rnToCna = applySubstitution(rnSurplus, cnaGap)
  if (rnToCna.used > 0) substitutions.push({ from: 'RN', to: 'CNA', amount: rnToCna.used })
  const lpnToCna = applySubstitution(lpnSurplus, rnToCna.remainingGap)
  if (lpnToCna.used > 0) substitutions.push({ from: 'LPN', to: 'CNA', amount: lpnToCna.used })
  lpnSurplus = lpnToCna.remainingSurplus
  const cnaCovered = roundFte(Math.min(staffed.CNA, required.CNA) + rnToCna.used + lpnToCna.used)
  const cnaShort = lpnToCna.remainingGap

  const covered: RoleCounts = { RN: rnCovered, LPN: lpnCovered, CNA: cnaCovered }
  const short: RoleCounts = { RN: rnShort, LPN: lpnShort, CNA: cnaShort }
  const ok = rnShort <= 1e-9 && lpnShort <= 1e-9 && cnaShort <= 1e-9 && (!nightLpn || nightLpn.met)

  const shortageBits = (['RN', 'LPN', 'CNA'] as Role[])
    .filter((role) => short[role] > 1e-9)
    .map((role) => `${role} short ${formatCount(short[role])}`)
  if (nightLpn && !nightLpn.hoursMet) {
    shortageBits.push(`Night LPN hours ${formatHours(nightLpn.hours)}/${nightLpn.hoursGoal}h`)
  }
  if (nightLpn && !nightLpn.unitsMet) {
    shortageBits.push('Night LPN needs 1 per floor')
  }
  const subBits = substitutions.map(
    (item) => `${item.from} → ${item.to} ${formatCount(item.amount)}`,
  )

  const lpnDetail = nightLpn
    ? nightLpnDetail(staffed.LPN, nightLpn)
    : `LPN ${formatCount(staffed.LPN)}/${formatCount(required.LPN)} (1:${PA_LPN_RATIO[shift]})`

  const detail = [
    `RN ${formatCount(staffed.RN)}/${formatCount(required.RN)} (1:${PA_RN_RATIO})`,
    lpnDetail,
    `CNA ${formatCount(staffed.CNA)}/${formatCount(required.CNA)} (1:${PA_CNA_RATIO[shift]})`,
    subBits.length > 0 ? `Substitution: ${subBits.join(', ')}` : 'No substitution applied',
    ok ? 'PA §211.12 ratios met' : shortageBits.join(' · '),
  ].join(' · ')

  return {
    shift,
    census,
    staffed,
    required,
    covered,
    short,
    substitutions,
    ok,
    label: ok ? 'PA §211.12 OK' : `PA short ${shortageBits.join(', ')}`,
    detail,
    nightLpn,
  }
}

export function evaluatePaDay(
  assignments: Assignment[],
  date: string,
  census: number,
): Record<ShiftId, PaShiftCompliance> {
  return {
    '1': evaluatePaShift(assignments, date, '1', census),
    '2': evaluatePaShift(assignments, date, '2', census),
    '3': evaluatePaShift(assignments, date, '3', census),
  }
}

export function evaluatePaPpd(ppd: number, census: number, hours: number): PaPpdCompliance {
  const safeCensus = Math.max(census, 1)
  const requiredHours = roundFte(PA_PPD_MINIMUM * safeCensus)
  const shortHours = roundFte(Math.max(0, requiredHours - hours))
  const shortPpd = roundFte(Math.max(0, PA_PPD_MINIMUM - ppd))
  const ok = ppd + 1e-9 >= PA_PPD_MINIMUM
  const tone: PaPpdCompliance['tone'] = ok ? 'green' : ppd + 1e-9 >= PA_PPD_MINIMUM - 0.15 ? 'amber' : 'red'
  const label = ok
    ? `3.20 PPD OK · ${formatPpd(ppd)}`
    : `3.20 PPD short ${formatPpd(shortPpd)} · ${formatHours(shortHours)}h`

  return {
    ppd,
    census: safeCensus,
    hours,
    requiredHours,
    shortHours,
    shortPpd,
    ok,
    tone,
    label,
  }
}

export function paShiftTitle(shift: ShiftId): string {
  return SHIFTS.find((item) => item.id === shift)?.short ?? `Shift ${shift}`
}
