import { evaluatePaDay, evaluatePaPpd } from './paRatios'
import { STARTING_CENSUS, dayMetrics } from './staffing'
import type { Assignment, ExtraHoursEntry, ShiftId } from './types'

const SHIFTS: ShiftId[] = ['1', '2', '3']

export interface DayComplianceScore {
  date: string
  met: number
  total: number
  compliant: boolean
  ppdMet: boolean
}

export interface WeekComplianceScore {
  start: string
  end: string
  daysLoaded: number
  daysCompliant: number
  met: number
  total: number
  pct: number | null
  days: DayComplianceScore[]
}

export interface ComplianceTrend {
  anchorDate: string
  current: WeekComplianceScore
  prior: WeekComplianceScore
  hasCurrent: boolean
  hasPrior: boolean
  delta: number | null
  tone: 'up' | 'down' | 'flat' | 'neutral'
  label: string
  subline: string
}

export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function weekStartSunday(iso: string): string {
  const date = new Date(`${iso}T12:00:00Z`)
  return addDays(iso, -date.getUTCDay())
}

export function weekDates(start: string): string[] {
  return Array.from({ length: 7 }, (_, index) => addDays(start, index))
}

export function scoreDayCompliance(
  assignments: Assignment[],
  date: string,
  census: number,
  extraHours: ExtraHoursEntry[] = [],
): DayComplianceScore {
  const metrics = dayMetrics(assignments, date, census, extraHours)
  const pa = evaluatePaDay(assignments, date, census)
  const ppd = evaluatePaPpd(metrics.ppd, census, metrics.totalHours)
  let met = 0
  let total = 0
  for (const shift of SHIFTS) {
    total += 1
    if (pa[shift].ok) met += 1
  }
  total += 1
  if (ppd.ok) met += 1
  return {
    date,
    met,
    total,
    compliant: SHIFTS.every((shift) => pa[shift].ok) && ppd.ok,
    ppdMet: ppd.ok,
  }
}

export function scoreWeekCompliance(
  assignments: Assignment[],
  start: string,
  censusByDate: Record<string, number>,
  extraHours: ExtraHoursEntry[] = [],
): WeekComplianceScore {
  const loaded = new Set(assignments.map((item) => item.date))
  const days: DayComplianceScore[] = []
  let met = 0
  let total = 0
  for (const date of weekDates(start)) {
    if (!loaded.has(date)) continue
    const census = censusByDate[date] ?? STARTING_CENSUS
    const score = scoreDayCompliance(assignments, date, census, extraHours)
    days.push(score)
    met += score.met
    total += score.total
  }
  return {
    start,
    end: addDays(start, 6),
    daysLoaded: days.length,
    daysCompliant: days.filter((day) => day.compliant).length,
    met,
    total,
    pct: total ? Math.round((met / total) * 100) : null,
    days,
  }
}

export function complianceTrendForDate(
  assignments: Assignment[],
  anchorDate: string,
  censusByDate: Record<string, number>,
  extraHours: ExtraHoursEntry[] = [],
): ComplianceTrend {
  const currentStart = weekStartSunday(anchorDate)
  const priorStart = addDays(currentStart, -7)
  const current = scoreWeekCompliance(assignments, currentStart, censusByDate, extraHours)
  const prior = scoreWeekCompliance(assignments, priorStart, censusByDate, extraHours)
  const hasCurrent = current.daysLoaded > 0 && current.pct != null
  const hasPrior = prior.daysLoaded > 0 && prior.pct != null
  const delta = hasCurrent && hasPrior ? (current.pct ?? 0) - (prior.pct ?? 0) : null
  let tone: ComplianceTrend['tone'] = 'neutral'
  let label = 'No prior-week baseline yet'
  if (hasCurrent && hasPrior && delta != null) {
    if (delta > 0) {
      tone = 'up'
      label = `+${delta}% improvement in meeting compliance vs. last week`
    } else if (delta < 0) {
      tone = 'down'
      label = `${delta}% decrease in compliance vs. last week`
    } else {
      tone = 'flat'
      label = 'No change in meeting compliance vs. last week'
    }
  } else if (!hasCurrent) {
    label = 'No compliance data for this week yet'
  }
  return {
    anchorDate,
    current,
    prior,
    hasCurrent,
    hasPrior,
    delta,
    tone,
    label,
    subline:
      hasCurrent && hasPrior
        ? `This week ${current.pct}% · Last week ${prior.pct}%`
        : hasCurrent
          ? `This week ${current.pct}% · Last week unavailable`
          : 'Compliance uses live PA ratios and 3.20 PPD',
  }
}
