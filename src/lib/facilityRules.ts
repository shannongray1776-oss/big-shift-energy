import { evaluatePaDay, evaluatePaPpd, type PaPpdCompliance, type PaShiftCompliance } from './paRatios'
import { activeAssignments, countStaff, formatHours, formatPpd, hoursForRole, NIGHT_LPN_HOUR_MINIMUM } from './staffing'
import type { Assignment, ShiftId } from './types'
import type { CustomMinimums, FacilityRules } from './needPolicy'

export function evaluateFacilityDay(
  assignments: Assignment[],
  date: string,
  census: number,
  rules: FacilityRules,
): Record<ShiftId, PaShiftCompliance> {
  if (rules.rulesMode !== 'custom') return evaluatePaDay(assignments, date, census)
  const result = {} as Record<ShiftId, PaShiftCompliance>
  for (const shift of ['1', '2', '3'] as ShiftId[]) {
    const staffed = countStaff(activeAssignments(assignments, date, shift))
    const required = {
      RN: rules.customMinimums?.houseRn ?? 1,
      LPN: rules.customMinimums?.lpn?.[shift] ?? (shift === '3' ? 2 : 4),
      CNA: rules.customMinimums?.cna?.[shift] ?? (shift === '3' ? 4 : 8),
    }
    const nightHours =
      shift === '3'
        ? hoursForRole(activeAssignments(assignments, date, '3').filter((person) => person.role === 'LPN'), 'LPN')
        : 0
    const nightOk = shift !== '3' || nightHours + 1e-9 >= (rules.customMinimums?.nightLpnHours ?? NIGHT_LPN_HOUR_MINIMUM)
    const short = {
      RN: Math.max(0, required.RN - staffed.RN),
      LPN: Math.max(0, required.LPN - staffed.LPN),
      CNA: Math.max(0, required.CNA - staffed.CNA),
    }
    const ok = short.RN <= 1e-9 && short.LPN <= 1e-9 && short.CNA <= 1e-9 && nightOk
    result[shift] = {
      shift,
      census,
      required,
      staffed,
      covered: {
        RN: Math.min(staffed.RN, required.RN),
        LPN: Math.min(staffed.LPN, required.LPN),
        CNA: Math.min(staffed.CNA, required.CNA),
      },
      short,
      substitutions: [],
      nightLpn:
        shift === '3'
          ? {
              hours: nightHours,
              hoursGoal: rules.customMinimums?.nightLpnHours ?? NIGHT_LPN_HOUR_MINIMUM,
              hoursMet: nightOk,
              floors: { '1st Floor': 0, '2nd Floor': 0 },
              unitsMet: nightOk,
              met: nightOk,
              perUnit: 1,
            }
          : undefined,
      ok,
      label: ok ? 'Custom minimums met' : 'Custom minimums short',
      detail: `RN ${staffed.RN}/${required.RN} · LPN ${staffed.LPN}/${required.LPN} · CNA ${staffed.CNA}/${required.CNA}`,
    }
  }
  return result
}

export function evaluateFacilityPpd(
  ppd: number,
  census: number,
  hours: number,
  rules: FacilityRules,
): PaPpdCompliance {
  if (rules.rulesMode !== 'custom') return evaluatePaPpd(ppd, census, hours)
  const minimum = rules.customMinimums?.ppd ?? 3.2
  const safeCensus = Math.max(census, 1)
  const requiredHours = minimum * safeCensus
  const shortHours = Math.max(0, requiredHours - hours)
  const shortPpd = Math.max(0, minimum - ppd)
  const ok = ppd + 1e-9 >= minimum
  return {
    ppd,
    census: safeCensus,
    hours,
    requiredHours,
    shortHours,
    shortPpd,
    ok,
    tone: ok ? 'green' : ppd + 1e-9 >= minimum - 0.15 ? 'amber' : 'red',
    label: ok
      ? `${minimum.toFixed(2)} PPD OK · ${formatPpd(ppd)}`
      : `${minimum.toFixed(2)} PPD short ${formatPpd(shortPpd)} · ${formatHours(shortHours)}h`,
  }
}

export function facilityRulesFromLive(rulesMode?: 'pa' | 'custom', customMinimums?: Record<string, unknown>): FacilityRules {
  return {
    rulesMode: rulesMode === 'custom' ? 'custom' : 'pa',
    customMinimums: customMinimums as CustomMinimums | undefined,
  }
}
