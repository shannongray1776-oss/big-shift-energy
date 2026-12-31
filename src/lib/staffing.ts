import { namesLikelySame, pickDisplayName } from './names'
import type {
  Assignment,
  BoardRow,
  CallOffRecord,
  DayMetrics,
  ExtraHoursEntry,
  Floor,
  FloorFilter,
  GroupedCallOff,
  HoursSplit,
  NeedSlot,
  NeedSummary,
  Role,
  RoleBlock,
  RoleCounts,
  ShiftBoard,
  ShiftHoursRow,
  ShiftId,
  ShiftLength,
  ShiftWindow,
  CoverageTag,
  StaffKind,
  Zone,
  ZoneBlock,
} from './types'

export const FACILITY_NAME = 'Oakridge Meadows Skilled Nursing & Rehab'
export const FACILITY_BEDS = 96
export const STARTING_CENSUS = 84
export const FULL_SHIFT_HOURS = 8
export const SAMPLE_PPD_MINIMUM = 3.48
export const PA_PPD_MINIMUM = 3.2
export const SAMPLE_RN_PPD_MINIMUM = 0.55
export const NIGHT_LPN_HOUR_MINIMUM = 17

/** Building runs 7A–3P / 3P–11P / 11P–7A. Halves are the 4-hour splits. */
export const SHIFT_WINDOWS: Record<ShiftId, Record<ShiftWindow, string>> = {
  '1': { full: '7A–3P', early: '7A–11A', late: '11A–3P' },
  '2': { full: '3P–11P', early: '3P–7P', late: '7P–11P' },
  '3': { full: '11P–7A', early: '11P–3A', late: '3A–7A' },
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
export const ZONES: Zone[] = ['House', '1st Floor', '2nd Floor']
export const SHIFTS: { id: ShiftId; label: string; short: string; hours: string }[] = [
  { id: '1', label: '1st Shift', short: '1st Shift · 7A–3P', hours: '7A–3P' },
  { id: '2', label: '2nd Shift', short: '2nd Shift · 3P–11P', hours: '3P–11P' },
  { id: '3', label: 'Night Shift', short: 'Night Shift · 11P–7A', hours: '11P–7A' },
]
export const ROLES: Role[] = ['RN', 'LPN', 'CNA']

export function hoursForLength(length: ShiftLength, hours?: number): number {
  if (typeof hours === 'number' && Number.isFinite(hours)) return hours
  return length * FULL_SHIFT_HOURS
}

export function assignmentHours(assignment: Pick<Assignment, 'length' | 'hours'>): number {
  return hoursForLength(assignment.length, assignment.hours)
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

export function zoneForRole(role: Role, floor: Floor): Zone {
  return role === 'RN' ? 'House' : floor
}

export function isFloor(zone: Zone): zone is Floor {
  return zone === '1st Floor' || zone === '2nd Floor'
}

export function splitCensus(census: number): Record<Floor, number> {
  const first = Math.ceil(census / 2)
  return {
    '1st Floor': first,
    '2nd Floor': census - first,
  }
}

export function requiredLpnPerUnit(shift: ShiftId): number {
  return shift === '3' ? 1 : 2
}

export function requiredCnaPerUnit(shift: ShiftId): number {
  return shift === '3' ? 2 : 4
}

export function requiredHouseRn(): number {
  return 1
}

export function emptyCounts(): RoleCounts {
  return { RN: 0, LPN: 0, CNA: 0 }
}

export function isOffDuty(assignment: Assignment): boolean {
  return Boolean(assignment.calledOff || assignment.canceled || assignment.ncns || assignment.pto)
}

export function activeAssignments(
  assignments: Assignment[],
  date: string,
  shift?: ShiftId,
  zone?: Zone,
): Assignment[] {
  return assignments.filter((assignment) => {
    if (isOffDuty(assignment)) return false
    if (assignment.date !== date) return false
    if (shift && assignment.shift !== shift) return false
    if (zone && assignment.zone !== zone) return false
    return true
  })
}

export function visibleAssignments(
  assignments: Assignment[],
  date: string,
  shift?: ShiftId,
  zone?: Zone,
): Assignment[] {
  return assignments.filter((assignment) => {
    if (assignment.date !== date) return false
    if (shift && assignment.shift !== shift) return false
    if (zone && assignment.zone !== zone) return false
    return true
  })
}

export function extraHoursForDate(entries: ExtraHoursEntry[] | undefined, date: string): ExtraHoursEntry[] {
  return (entries ?? []).filter((entry) => entry.date === date)
}

export function sumExtraHours(entries: ExtraHoursEntry[]): { regular: number; agency: number; facility: number; total: number } {
  const totals = { regular: 0, agency: 0, facility: 0, total: 0 }
  for (const entry of entries) {
    totals[entry.kind] += entry.hours
    totals.total += entry.hours
  }
  return totals
}

export function countStaff(assignments: Assignment[]): RoleCounts {
  const counts = emptyCounts()
  for (const assignment of assignments) {
    counts[assignment.role] += assignment.length
  }
  return counts
}

export function hoursForRole(assignments: Assignment[], role: Role): number {
  return assignments
    .filter((assignment) => assignment.role === role)
    .reduce((sum, assignment) => sum + assignmentHours(assignment), 0)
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
      const hours = assignmentHours(assignment)
      byShift[assignment.shift][assignment.kind] += hours
      total[assignment.kind] += hours
    }

    return { role, byShift, total }
  })
}

export function dayMetrics(
  assignments: Assignment[],
  date: string,
  census: number,
  extraHours: ExtraHoursEntry[] = [],
): DayMetrics {
  const dayStaff = activeAssignments(assignments, date)
  const table = hoursTable(assignments, date)
  const extras = sumExtraHours(extraHoursForDate(extraHours, date))
  let totalHours = extras.total
  let rnHours = 0
  let licensedHours = 0
  let regularHours = extras.regular + extras.facility
  let agencyHours = extras.agency

  for (const assignment of dayStaff) {
    const hours = assignmentHours(assignment)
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
    extraHours: extras.total,
    hoursTable: table,
    meetsPpd: ppd + 1e-9 >= SAMPLE_PPD_MINIMUM,
    meetsRnPpd: rnPpd + 1e-9 >= SAMPLE_RN_PPD_MINIMUM,
    boards: SHIFTS.map((item) => buildShiftBoard(assignments, date, item.id)),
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
    const key = `${slot.role}-${slot.window}-${slot.reason ?? 'minimum'}-${slot.detail ?? ''}`
    const existing = grouped.get(key)
    if (existing) existing.count += 1
    else {
      grouped.set(key, {
        role: slot.role,
        window: slot.window,
        timeLabel: slot.timeLabel,
        count: 1,
        detail: slot.detail,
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

function buildRoleBlock(
  staff: Assignment[],
  required: number,
  zone: Zone,
  role: Role,
  shift: ShiftId,
  date: string,
): RoleBlock {
  const windows = windowsFor(staff)
  const active = staff.filter((person) => !isOffDuty(person))
  const scheduled = countStaff(active)[role]
  const hours = hoursForRole(active, role)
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
  const rows: BoardRow[] = []

  const pushStaff = (person: Assignment, groupId?: string) => {
    const window = windows.get(person.id) ?? 'full'
    rows.push({
      key: person.id,
      kind: 'staff',
      assignment: person,
      timeLabel: windowLabel(shift, window),
      hours: windowHours(window),
      paired: Boolean(groupId),
      groupId,
    })
    if (!attached.has(person.id)) return
    const slot: NeedSlot = {
      id: `${zone}-${role}-${shift}-half-${person.id}`,
      zone,
      role,
      shift,
      date,
      window: complement,
      hours: windowHours(complement),
      timeLabel: windowLabel(shift, complement),
      pairedAssignmentId: person.id,
      reason: 'minimum',
    }
    slots.push(slot)
    rows.push({
      key: slot.id,
      kind: 'need',
      need: slot,
      timeLabel: slot.timeLabel,
      hours: slot.hours,
      paired: true,
      groupId: groupId ?? person.id,
    })
  }

  const fullStaff = active.filter((person) => windows.get(person.id) === 'full').sort(byName)
  const pairedEarly = early.slice(0, paired)
  const pairedLate = late.slice(0, paired)
  const inactive = staff.filter((person) => isOffDuty(person)).sort(byName)

  for (const person of fullStaff) pushStaff(person)
  for (let index = 0; index < paired; index += 1) {
    const groupId = `pair-${pairedEarly[index].id}-${pairedLate[index].id}`
    pushStaff(pairedEarly[index], groupId)
    pushStaff(pairedLate[index], groupId)
  }
  for (const person of unpaired) pushStaff(person, `unpaired-${person.id}`)
  for (const person of inactive) pushStaff(person)

  if (orphanHalf) {
    const orphanWindow: ShiftWindow = unpaired.length > 0 ? complement : 'early'
    const slot: NeedSlot = {
      id: `${zone}-${role}-${shift}-half-open`,
      zone,
      role,
      shift,
      date,
      window: orphanWindow,
      hours: windowHours(orphanWindow),
      timeLabel: windowLabel(shift, orphanWindow),
      reason: 'minimum',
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
      id: `${zone}-${role}-${shift}-full-${index}`,
      zone,
      role,
      shift,
      date,
      window: 'full',
      hours: windowHours('full'),
      timeLabel: windowLabel(shift, 'full'),
      reason: 'minimum',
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
    hours,
    rows,
    summaries: needSummary(slots),
  }
}

function nightLpnHourNeed(
  assignments: Assignment[],
  date: string,
  unitNeeds: NeedSlot[],
): NeedSlot | null {
  const nightLpns = activeAssignments(assignments, date, '3').filter((person) => person.role === 'LPN')
  const scheduledHours = hoursForRole(nightLpns, 'LPN')
  const pendingHours = unitNeeds
    .filter((slot) => slot.shift === '3' && slot.role === 'LPN' && slot.reason !== 'night-lpn-hours')
    .reduce((sum, slot) => sum + slot.hours, 0)
  const projected = scheduledHours + pendingHours
  if (scheduledHours + 1e-9 >= NIGHT_LPN_HOUR_MINIMUM) return null
  if (projected + 1e-9 >= NIGHT_LPN_HOUR_MINIMUM) return null

  const missing = Number((NIGHT_LPN_HOUR_MINIMUM - scheduledHours).toFixed(1))
  return {
    id: `House-LPN-3-hours-${date}`,
    zone: 'House',
    role: 'LPN',
    shift: '3',
    date,
    window: missing <= 4 ? 'early' : 'full',
    hours: missing <= 4 ? 4 : 8,
    timeLabel: missing <= 4 ? windowLabel('3', 'early') : windowLabel('3', 'full'),
    reason: 'night-lpn-hours',
    detail: `NEED · LPN (17-hr ratio: +${formatHours(missing)} hr / 0.5–1 LPN)`,
  }
}

export function floorsForFilter(filter: FloorFilter): Floor[] {
  if (filter === 'all') return FLOORS
  return [filter]
}

export function buildShiftBoard(
  assignments: Assignment[],
  date: string,
  shift: ShiftId,
  filter: FloorFilter = 'all',
): ShiftBoard {
  const visibleFloors = floorsForFilter(filter)
  const houseStaff = visibleAssignments(assignments, date, shift, 'House').filter((person) => person.role === 'RN')
  const houseRn = buildRoleBlock(houseStaff, requiredHouseRn(), 'House', 'RN', shift, date)
  const house: ZoneBlock = { zone: 'House', roles: [houseRn] }

  const floors: ZoneBlock[] = visibleFloors.map((floor) => {
    const visible = visibleAssignments(assignments, date, shift, floor)
    const lpn = buildRoleBlock(
      visible.filter((person) => person.role === 'LPN'),
      requiredLpnPerUnit(shift),
      floor,
      'LPN',
      shift,
      date,
    )
    const cna = buildRoleBlock(
      visible.filter((person) => person.role === 'CNA'),
      requiredCnaPerUnit(shift),
      floor,
      'CNA',
      shift,
      date,
    )
    return { zone: floor, roles: [lpn, cna] }
  })

  const allFloorBlocks: ZoneBlock[] = FLOORS.map((floor) => {
    const visible = visibleAssignments(assignments, date, shift, floor)
    return {
      zone: floor,
      roles: [
        buildRoleBlock(
          visible.filter((person) => person.role === 'LPN'),
          requiredLpnPerUnit(shift),
          floor,
          'LPN',
          shift,
          date,
        ),
        buildRoleBlock(
          visible.filter((person) => person.role === 'CNA'),
          requiredCnaPerUnit(shift),
          floor,
          'CNA',
          shift,
          date,
        ),
      ],
    }
  })

  const unitNeeds = [
    ...houseRn.rows.filter((row) => row.need).map((row) => row.need!),
    ...allFloorBlocks.flatMap((floor) =>
      floor.roles.flatMap((role) => role.rows.filter((row) => row.need).map((row) => row.need!)),
    ),
  ]

  const hourNeed = shift === '3' ? nightLpnHourNeed(assignments, date, unitNeeds) : null
  if (hourNeed) {
    house.roles.push({
      role: 'LPN',
      scheduled: countStaff(activeAssignments(assignments, date, shift).filter((person) => person.role === 'LPN')).LPN,
      required: 0,
      hours: hoursForRole(
        activeAssignments(assignments, date, shift).filter((person) => person.role === 'LPN'),
        'LPN',
      ),
      rows: [
        {
          key: hourNeed.id,
          kind: 'need',
          need: hourNeed,
          timeLabel: hourNeed.timeLabel,
          hours: hourNeed.hours,
          paired: false,
        },
      ],
      summaries: needSummary([hourNeed]),
    })
  }

  const active = activeAssignments(assignments, date, shift)
  const rnScheduled = countStaff(active.filter((person) => person.role === 'RN')).RN
  const lpnScheduled = countStaff(active.filter((person) => person.role === 'LPN')).LPN
  const cnaScheduled = countStaff(active.filter((person) => person.role === 'CNA')).CNA
  const lpnHours = hoursForRole(
    active.filter((person) => person.role === 'LPN'),
    'LPN',
  )
  const lpnRequired = requiredLpnPerUnit(shift) * FLOORS.length
  const cnaRequired = requiredCnaPerUnit(shift) * FLOORS.length
  const lpnRequiredHours = shift === '3' ? NIGHT_LPN_HOUR_MINIMUM : null
  const short =
    rnScheduled + 1e-9 < requiredHouseRn() ||
    allFloorBlocks.some((floor) => floor.roles.some((role) => role.scheduled + 1e-9 < role.required)) ||
    Boolean(hourNeed)

  const lpnLabel =
    shift === '3'
      ? `LPN ${formatCount(lpnScheduled)}/${lpnRequired} · ${formatHours(lpnHours)}/${NIGHT_LPN_HOUR_MINIMUM}h`
      : `LPN ${formatCount(lpnScheduled)}/${lpnRequired}`

  return {
    shift,
    house,
    floors,
    header: {
      rnScheduled,
      rnRequired: requiredHouseRn(),
      lpnScheduled,
      lpnRequired,
      lpnHours,
      lpnRequiredHours,
      cnaScheduled,
      cnaRequired,
      short,
      summary: `House RN ${formatCount(rnScheduled)}/${requiredHouseRn()} · ${lpnLabel} · CNA ${formatCount(cnaScheduled)}/${cnaRequired}`,
    },
    needs: hourNeed ? [...unitNeeds, hourNeed] : unitNeeds,
  }
}

export function buildDayBoards(
  assignments: Assignment[],
  date: string,
  filter: FloorFilter = 'all',
): ShiftBoard[] {
  return SHIFTS.map((item) => buildShiftBoard(assignments, date, item.id, filter))
}

export function countDayNeeds(assignments: Assignment[], date: string): number {
  return SHIFTS.reduce((sum, item) => sum + buildShiftBoard(assignments, date, item.id).needs.length, 0)
}

export function countDayNeedsByRole(assignments: Assignment[], date: string): Record<Role, number> {
  const byRole: Record<Role, number> = { RN: 0, LPN: 0, CNA: 0 }
  for (const item of SHIFTS) {
    for (const need of buildShiftBoard(assignments, date, item.id).needs) {
      byRole[need.role] += 1
    }
  }
  return byRole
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

export function previousSampleDate(current: string, dates: string[]): string | null {
  const index = dates.indexOf(current)
  if (index <= 0) return null
  return dates[index - 1]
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

export function lastName(name: string): string {
  const parts = name.trim().split(/\s+/)
  return (parts[parts.length - 1] ?? name).toUpperCase()
}

export function zoneSheetCsv(
  assignments: Assignment[],
  date: string,
  census: number,
  extraHours: ExtraHoursEntry[] = [],
  facilityName = FACILITY_NAME,
): string {
  const metrics = dayMetrics(assignments, date, census, extraHours)
  const rows: string[][] = [
    ['Facility', facilityName],
    ['Date', date],
    ['Census', String(census)],
    ['Nursing Hours', formatHours(metrics.totalHours)],
    ['Agency Hours', formatHours(metrics.agencyHours)],
    ['Regular Hours', formatHours(metrics.regularHours)],
    ['Whole House PPD', formatPpd(metrics.ppd)],
    [],
    ['Zone', 'Shift', 'Role', 'Name', 'Time', 'Hours', 'Type', 'Need'],
  ]

  for (const board of metrics.boards) {
    const blocks = [board.house, ...FLOORS.map((floor) => buildShiftBoard(assignments, date, board.shift).floors.find((item) => item.zone === floor)!)]
    for (const block of blocks) {
      for (const role of block.roles) {
        for (const row of role.rows) {
          if (row.kind === 'staff' && row.assignment) {
            const person = row.assignment
            if (person.canceled) continue
            rows.push([
              block.zone,
              shiftLabel(board.shift),
              person.role,
              person.name,
              row.timeLabel,
              row.hours.toFixed(1),
              person.kind,
              '',
            ])
          } else if (row.need) {
            rows.push([
              row.need.zone,
              shiftLabel(board.shift),
              row.need.role,
              row.need.detail ?? 'NEED',
              row.need.timeLabel,
              row.need.hours.toFixed(1),
              '',
              'SHORT',
            ])
          }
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

export function fillZoneForNeed(slot: NeedSlot, assignments: Assignment[]): Zone {
  if (slot.reason !== 'night-lpn-hours') return slot.zone
  const hoursByFloor = FLOORS.map((floor) => ({
    floor,
    hours: hoursForRole(
      activeAssignments(assignments, slot.date, '3', floor).filter((person) => person.role === 'LPN'),
      'LPN',
    ),
  }))
  hoursByFloor.sort((a, b) => a.hours - b.hours)
  return hoursByFloor[0]?.floor ?? '1st Floor'
}
