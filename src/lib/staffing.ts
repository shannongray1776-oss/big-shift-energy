import { namesLikelySame, pickDisplayName } from './names'
import type {
  Assignment,
  CallOffRecord,
  DayMetrics,
  Floor,
  FloorCoverage,
  GroupedCallOff,
  HoursSplit,
  Role,
  RoleCounts,
  ShiftHoursRow,
  ShiftId,
  ShiftLength,
} from './types'

export const FACILITY_NAME = 'Oakridge Meadows Skilled Nursing & Rehab'
export const FACILITY_BEDS = 96
export const STARTING_CENSUS = 84
export const FULL_SHIFT_HOURS = 8
export const SAMPLE_PPD_MINIMUM = 3.48
export const PA_PPD_MINIMUM = 3.2
export const SAMPLE_RN_PPD_MINIMUM = 0.55

export const HALF_SHIFT_WINDOWS: Record<ShiftId, [string, string]> = {
  '1': ['7a–11a', '11a–3p'],
  '2': ['3p–7p', '7p–11p'],
  '3': ['11p–3a', '3a–7a'],
}

export function ppdGaugeTone(ppd: number): 'green' | 'amber' | 'red' {
  if (ppd + 1e-9 >= PA_PPD_MINIMUM) return 'green'
  if (ppd + 1e-9 >= PA_PPD_MINIMUM - 0.15) return 'amber'
  return 'red'
}

export function halfShiftWindow(shift: ShiftId, index: number): string {
  return HALF_SHIFT_WINDOWS[shift][index % 2]
}

export const FLOORS: Floor[] = ['1st Floor', '2nd Floor']
export const SHIFTS: { id: ShiftId; label: string; hours: string }[] = [
  { id: '1', label: '1st Shift', hours: '7:00 AM – 3:00 PM' },
  { id: '2', label: '2nd Shift', hours: '3:00 PM – 11:00 PM' },
  { id: '3', label: '3rd Shift', hours: '11:00 PM – 7:00 AM' },
]
export const ROLES: Role[] = ['RN', 'LPN', 'CNA']

export const CNA_RATIO_BY_SHIFT: Record<ShiftId, number> = {
  '1': 8,
  '2': 10,
  '3': 15,
}

export function hoursForLength(length: ShiftLength): number {
  return length * FULL_SHIFT_HOURS
}

export function formatCount(value: number): string {
  return Number.isInteger(value) ? value.toFixed(0) : value.toFixed(1)
}

export function formatHours(value: number): string {
  return value.toFixed(1).replace(/\.0$/, '')
}

export function formatPpd(value: number): string {
  return value.toFixed(2)
}

export function splitCensus(census: number): Record<Floor, number> {
  const first = Math.ceil(census / 2)
  return {
    '1st Floor': first,
    '2nd Floor': census - first,
  }
}

export function requiredForFloor(floorCensus: number, shift: ShiftId): RoleCounts {
  return {
    RN: 1,
    LPN: 1,
    CNA: Math.ceil(floorCensus / CNA_RATIO_BY_SHIFT[shift]),
  }
}

export function emptyCounts(): RoleCounts {
  return { RN: 0, LPN: 0, CNA: 0 }
}

export function activeAssignments(
  assignments: Assignment[],
  date: string,
  shift?: ShiftId,
  floor?: Floor,
): Assignment[] {
  return assignments.filter((assignment) => {
    if (assignment.calledOff) return false
    if (assignment.date !== date) return false
    if (shift && assignment.shift !== shift) return false
    if (floor && assignment.floor !== floor) return false
    return true
  })
}

export function countStaff(assignments: Assignment[]): RoleCounts {
  const counts = emptyCounts()
  for (const assignment of assignments) {
    counts[assignment.role] += assignment.length
  }
  return counts
}

export function needCounts(required: RoleCounts, scheduled: RoleCounts): RoleCounts {
  return {
    RN: Math.max(0, required.RN - scheduled.RN),
    LPN: Math.max(0, required.LPN - scheduled.LPN),
    CNA: Math.max(0, Number((required.CNA - scheduled.CNA).toFixed(1))),
  }
}

export function floorCoverage(
  assignments: Assignment[],
  date: string,
  shift: ShiftId,
  census: number,
): FloorCoverage[] {
  const split = splitCensus(census)
  return FLOORS.map((floor) => {
    const scheduled = countStaff(activeAssignments(assignments, date, shift, floor))
    const required = requiredForFloor(split[floor], shift)
    return {
      floor,
      census: split[floor],
      scheduled,
      required,
      need: needCounts(required, scheduled),
    }
  })
}

function emptySplit(): HoursSplit {
  return { regular: 0, agency: 0 }
}

export function hoursTable(assignments: Assignment[], date: string): ShiftHoursRow[] {
  return ROLES.map((role) => {
    const byShift: Record<ShiftId, HoursSplit> = {
      '1': emptySplit(),
      '2': emptySplit(),
      '3': emptySplit(),
    }
    const total = emptySplit()

    for (const assignment of activeAssignments(assignments, date)) {
      if (assignment.role !== role) continue
      const hours = hoursForLength(assignment.length)
      byShift[assignment.shift][assignment.kind] += hours
      total[assignment.kind] += hours
    }

    return { role, byShift, total }
  })
}

export function dayMetrics(assignments: Assignment[], date: string, census: number, shift: ShiftId): DayMetrics {
  const dayStaff = activeAssignments(assignments, date)
  const table = hoursTable(assignments, date)
  let totalHours = 0
  let rnHours = 0
  let licensedHours = 0
  let regularHours = 0
  let agencyHours = 0

  for (const assignment of dayStaff) {
    const hours = hoursForLength(assignment.length)
    totalHours += hours
    if (assignment.role === 'RN') rnHours += hours
    if (assignment.role === 'RN' || assignment.role === 'LPN') licensedHours += hours
    if (assignment.kind === 'agency') agencyHours += hours
    else regularHours += hours
  }

  const safeCensus = Math.max(census, 1)
  const ppd = totalHours / safeCensus
  const rnPpd = rnHours / safeCensus
  const licensedPpd = licensedHours / safeCensus

  return {
    census,
    totalHours,
    rnHours,
    licensedHours,
    ppd,
    rnPpd,
    licensedPpd,
    regularHours,
    agencyHours,
    floors: floorCoverage(assignments, date, shift, census),
    hoursTable: table,
    meetsPpd: ppd + 1e-9 >= SAMPLE_PPD_MINIMUM,
    meetsRnPpd: rnPpd + 1e-9 >= SAMPLE_RN_PPD_MINIMUM,
  }
}

export function groupCallOffs(records: CallOffRecord[]): GroupedCallOff[] {
  const groups: CallOffRecord[][] = []

  for (const record of records) {
    const existing = groups.find((group) => group.some((item) => namesLikelySame(item.name, record.name)))
    if (existing) existing.push(record)
    else groups.push([record])
  }

  return groups
    .map((group) => {
      const names = group.map((item) => item.name)
      const variants = [...new Set(names)].sort((a, b) => a.localeCompare(b))
      const displayName = pickDisplayName(names)
      const role = group[0].role
      return {
        key: displayName.toLowerCase(),
        displayName,
        role,
        count: group.length,
        variants,
        records: [...group].sort((a, b) => b.date.localeCompare(a.date) || a.shift.localeCompare(b.shift)),
      }
    })
    .sort((a, b) => b.count - a.count || a.displayName.localeCompare(b.displayName))
}

export function shiftLabel(shift: ShiftId): string {
  return SHIFTS.find((item) => item.id === shift)?.label ?? `Shift ${shift}`
}

export function nextSampleDate(current: string, dates: string[]): string | null {
  const index = dates.indexOf(current)
  if (index < 0 || index === dates.length - 1) return null
  return dates[index + 1]
}

export function downloadTextFile(filename: string, contents: string, mime: string): void {
  const blob = new Blob([contents], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function zoneSheetCsv(
  assignments: Assignment[],
  date: string,
  shift: ShiftId,
  census: number,
): string {
  const coverage = floorCoverage(assignments, date, shift, census)
  const rows = [
    ['Facility', FACILITY_NAME],
    ['Date', date],
    ['Shift', shiftLabel(shift)],
    ['Census', String(census)],
    [],
    ['Floor', 'Role', 'Name', 'Shift length', 'Hours', 'Type', 'Need'],
  ]

  for (const floor of coverage) {
    const staff = activeAssignments(assignments, date, shift, floor.floor).sort((a, b) => {
      if (a.role !== b.role) return ROLES.indexOf(a.role) - ROLES.indexOf(b.role)
      return a.name.localeCompare(b.name)
    })
    for (const person of staff) {
      rows.push([
        floor.floor,
        person.role,
        person.name,
        person.length.toFixed(1),
        String(hoursForLength(person.length)),
        person.kind,
        '',
      ])
    }
    for (const role of ROLES) {
      if (floor.need[role] > 0) {
        rows.push([floor.floor, role, 'NEED', floor.need[role].toFixed(1), '', '', 'SHORT'])
      }
    }
  }

  return rows.map((row) => row.map(csvEscape).join(',')).join('\n')
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}
