import { namesLikelySame, pickDisplayName } from './names'
import type {
  Assignment,
  CallOffRecord,
  DayMetrics,
  Floor,
  FloorCoverage,
  GroupedCallOff,
  HoursSplit,
  NeedSlot,
  NeedSummary,
  Role,
  RoleCounts,
  ShiftHoursRow,
  ShiftId,
  ShiftLength,
  ShiftWindow,
  CoverageTag,
  StaffKind,
  UnitRoleSheet,
  UnitSheet,
  UnitSheetRow,
} from './types'

export const FACILITY_NAME = 'Oakridge Meadows Skilled Nursing & Rehab'
export const FACILITY_BEDS = 96
export const STARTING_CENSUS = 84
export const FULL_SHIFT_HOURS = 8
export const SAMPLE_PPD_MINIMUM = 3.48
export const PA_PPD_MINIMUM = 3.2
export const SAMPLE_RN_PPD_MINIMUM = 0.55

/** Oakridge Meadows runs 6–2 / 2–10 / 10–6. Halves are the 4-hour splits. */
export const SHIFT_WINDOWS: Record<ShiftId, Record<ShiftWindow, string>> = {
  '1': { full: '6A-2P', early: '6A-10A', late: '10A-2P' },
  '2': { full: '2P-10P', early: '2P-6P', late: '6P-10P' },
  '3': { full: '10P-6A', early: '10P-2A', late: '2A-6A' },
}

export const HALF_SHIFT_WINDOWS: Record<ShiftId, [string, string]> = {
  '1': [SHIFT_WINDOWS['1'].early, SHIFT_WINDOWS['1'].late],
  '2': [SHIFT_WINDOWS['2'].early, SHIFT_WINDOWS['2'].late],
  '3': [SHIFT_WINDOWS['3'].early, SHIFT_WINDOWS['3'].late],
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
  { id: '1', label: '1st Shift', hours: '6:00 AM – 2:00 PM' },
  { id: '2', label: '2nd Shift', hours: '2:00 PM – 10:00 PM' },
  { id: '3', label: '3rd Shift', hours: '10:00 PM – 6:00 AM' },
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

export function windowLabel(shift: ShiftId, window: ShiftWindow): string {
  return SHIFT_WINDOWS[shift][window]
}

export function windowHours(window: ShiftWindow): number {
  return window === 'full' ? FULL_SHIFT_HOURS : FULL_SHIFT_HOURS / 2
}

export function formatNeedHours(window: ShiftWindow): string {
  return `${windowHours(window).toFixed(1)}h`
}

export function complementWindow(window: ShiftWindow): ShiftWindow | null {
  if (window === 'early') return 'late'
  if (window === 'late') return 'early'
  return null
}

export function assignmentWindow(assignment: Assignment, implicitHalfIndex: number): ShiftWindow {
  if (assignment.length === 1) return 'full'
  if (assignment.window === 'early' || assignment.window === 'late') return assignment.window
  return implicitHalfIndex % 2 === 0 ? 'early' : 'late'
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

export function kindForTag(tag: CoverageTag): StaffKind {
  return tag === 'Agency' ? 'agency' : 'regular'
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
    if (assignment.calledOff || assignment.canceled) return false
    if (assignment.date !== date) return false
    if (shift && assignment.shift !== shift) return false
    if (floor && assignment.floor !== floor) return false
    return true
  })
}

export function visibleAssignments(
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

function byName(a: Assignment, b: Assignment): number {
  return a.name.localeCompare(b.name) || a.id.localeCompare(b.id)
}

function windowsFor(staff: Assignment[]): Map<string, ShiftWindow> {
  const windows = new Map<string, ShiftWindow>()
  const implicit = staff
    .filter((person) => person.length === 0.5 && person.window !== 'early' && person.window !== 'late')
    .sort(byName)
  implicit.forEach((person, index) => {
    windows.set(person.id, index % 2 === 0 ? 'early' : 'late')
  })
  for (const person of staff) {
    if (windows.has(person.id)) continue
    windows.set(person.id, assignmentWindow(person, 0))
  }
  return windows
}

function needSummary(slots: NeedSlot[]): NeedSummary[] {
  const grouped = new Map<string, NeedSummary>()
  for (const slot of slots) {
    const key = `${slot.role}-${slot.window}`
    const existing = grouped.get(key)
    if (existing) existing.count += 1
    else {
      grouped.set(key, {
        role: slot.role,
        window: slot.window,
        timeLabel: slot.timeLabel,
        count: 1,
      })
    }
  }
  const windowOrder: ShiftWindow[] = ['full', 'early', 'late']
  return [...grouped.values()].sort((a, b) => {
    const roleDelta = ROLES.indexOf(a.role) - ROLES.indexOf(b.role)
    if (roleDelta !== 0) return roleDelta
    return windowOrder.indexOf(a.window) - windowOrder.indexOf(b.window)
  })
}

function buildRoleSheet(
  staff: Assignment[],
  required: number,
  floor: Floor,
  role: Role,
  shift: ShiftId,
  date: string,
): UnitRoleSheet {
  const windows = windowsFor(staff)
  const active = staff.filter((person) => !person.canceled)
  const scheduled = countStaff(active)[role]
  const shortageHalves = Math.max(0, Math.round((required - scheduled) * 2))

  const early = active.filter((person) => windows.get(person.id) === 'early').sort(byName)
  const late = active.filter((person) => windows.get(person.id) === 'late').sort(byName)
  const paired = Math.min(early.length, late.length)
  const unpaired = early.length > late.length ? early.slice(paired) : late.slice(paired)
  const complement: ShiftWindow = early.length > late.length ? 'late' : 'early'
  const halfNeeds = Math.min(unpaired.length, shortageHalves)
  const fullNeeds = Math.floor((shortageHalves - halfNeeds) / 2)
  const orphanHalf = shortageHalves - halfNeeds - fullNeeds * 2 > 0
  const attached = new Set(unpaired.slice(0, halfNeeds).map((person) => person.id))

  const slots: NeedSlot[] = []
  const rows: UnitSheetRow[] = []

  const pushStaff = (person: Assignment) => {
    const window = windows.get(person.id) ?? 'full'
    rows.push({
      key: person.id,
      kind: 'staff',
      assignment: person,
      timeLabel: windowLabel(shift, window),
      hours: windowHours(window),
      paired: false,
    })
    if (!attached.has(person.id)) return
    const slot: NeedSlot = {
      id: `${floor}-${role}-${shift}-half-${person.id}`,
      floor,
      role,
      shift,
      date,
      window: complement,
      hours: windowHours(complement),
      timeLabel: windowLabel(shift, complement),
      pairedAssignmentId: person.id,
    }
    slots.push(slot)
    rows.push({
      key: slot.id,
      kind: 'need',
      need: slot,
      timeLabel: slot.timeLabel,
      hours: slot.hours,
      paired: true,
    })
  }

  const fullStaff = staff.filter((person) => windows.get(person.id) === 'full').sort(byName)
  const pairedEarly = early.slice(0, paired)
  const pairedLate = late.slice(0, paired)
  const canceledHalves = staff
    .filter((person) => person.canceled && windows.get(person.id) !== 'full')
    .sort(byName)

  for (const person of fullStaff) pushStaff(person)
  for (let index = 0; index < paired; index += 1) {
    pushStaff(pairedEarly[index])
    pushStaff(pairedLate[index])
  }
  for (const person of unpaired) pushStaff(person)
  for (const person of canceledHalves) pushStaff(person)

  if (orphanHalf) {
    const orphanWindow: ShiftWindow = unpaired.length > 0 ? complement : 'early'
    const slot: NeedSlot = {
      id: `${floor}-${role}-${shift}-half-open`,
      floor,
      role,
      shift,
      date,
      window: orphanWindow,
      hours: windowHours(orphanWindow),
      timeLabel: windowLabel(shift, orphanWindow),
    }
    slots.push(slot)
    rows.push({
      key: slot.id,
      kind: 'need',
      need: slot,
      timeLabel: slot.timeLabel,
      hours: slot.hours,
      paired: false,
    })
  }

  for (let index = 0; index < fullNeeds; index += 1) {
    const slot: NeedSlot = {
      id: `${floor}-${role}-${shift}-full-${index}`,
      floor,
      role,
      shift,
      date,
      window: 'full',
      hours: windowHours('full'),
      timeLabel: windowLabel(shift, 'full'),
    }
    slots.push(slot)
    rows.push({
      key: slot.id,
      kind: 'need',
      need: slot,
      timeLabel: slot.timeLabel,
      hours: slot.hours,
      paired: false,
    })
  }

  return {
    role,
    scheduled,
    required,
    rows,
    summaries: needSummary(slots),
  }
}

export function buildUnitSheets(
  assignments: Assignment[],
  date: string,
  shift: ShiftId,
  census: number,
): UnitSheet[] {
  const split = splitCensus(census)
  return FLOORS.map((floor) => {
    const visible = visibleAssignments(assignments, date, shift, floor)
    const required = requiredForFloor(split[floor], shift)
    const roles = ROLES.map((role) =>
      buildRoleSheet(
        visible.filter((person) => person.role === role),
        required[role],
        floor,
        role,
        shift,
        date,
      ),
    )
    return {
      floor,
      census: split[floor],
      roles,
      summaries: roles.flatMap((role) => role.summaries),
    }
  })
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
  const sheets = buildUnitSheets(assignments, date, shift, census)
  const rows = [
    ['Facility', FACILITY_NAME],
    ['Date', date],
    ['Shift', shiftLabel(shift)],
    ['Census', String(census)],
    [],
    ['Floor', 'Role', 'Name', 'Time', 'Hours', 'Type', 'Need'],
  ]

  for (const floor of sheets) {
    for (const roleSheet of floor.roles) {
      for (const row of roleSheet.rows) {
        if (row.kind === 'staff' && row.assignment) {
          const person = row.assignment
          if (person.canceled) continue
          rows.push([
            floor.floor,
            person.role,
            person.name,
            row.timeLabel,
            row.hours.toFixed(1),
            person.kind,
            '',
          ])
        } else if (row.need) {
          rows.push([
            floor.floor,
            row.need.role,
            'NEED',
            row.need.timeLabel,
            row.need.hours.toFixed(1),
            '',
            'SHORT',
          ])
        }
      }
    }
  }

  return rows.map((row) => row.map(csvEscape).join(',')).join('\n')
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}
