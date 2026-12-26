import { kindForTag, STARTING_CENSUS, countDayNeeds, countDayNeedsByRole, zoneForRole } from './staffing'
import type {
  Assignment,
  CoverageTag,
  Floor,
  Role,
  ShiftId,
  ShiftWindow,
  StaffKind,
  Zone,
} from './types'
import { xlsxToRows } from './xlsxLite'

export const DEMO_MONTH = '2026-12'
export const ROTATION_ANCHOR = '2026-12-06'

export type WeekId = 'WEEK ONE' | 'WEEK TWO'

export interface RotationShift {
  shift: ShiftId
  window: ShiftWindow
}

export interface RotationPerson {
  week: WeekId
  name: string
  role: Role
  zone: Zone
  tag: CoverageTag
  days: Array<RotationShift | null>
  rawDays: string[]
}

export interface SkippedRotationRow {
  week: WeekId
  name: string
  role: string
  floor: string
  reason: 'OPEN' | 'PTO' | 'PRN'
  rawDays: string[]
}

export interface ScheduleParseResult {
  staff: RotationPerson[]
  skipped: SkippedRotationRow[]
  warnings: string[]
  error?: string
}

const SHIFT_CODES: Record<string, RotationShift> = {
  '6A-2P': { shift: '1', window: 'full' },
  '6-2': { shift: '1', window: 'full' },
  '7A-3P': { shift: '1', window: 'full' },
  '7-3': { shift: '1', window: 'full' },
  '6A-10A': { shift: '1', window: 'early' },
  '7A-11A': { shift: '1', window: 'early' },
  '10A-2P': { shift: '1', window: 'late' },
  '11A-3P': { shift: '1', window: 'late' },
  '2P-10P': { shift: '2', window: 'full' },
  '2-10': { shift: '2', window: 'full' },
  '3P-11P': { shift: '2', window: 'full' },
  '3-11': { shift: '2', window: 'full' },
  '2P-6P': { shift: '2', window: 'early' },
  '3P-7P': { shift: '2', window: 'early' },
  '6P-10P': { shift: '2', window: 'late' },
  '7P-11P': { shift: '2', window: 'late' },
  '10P-6A': { shift: '3', window: 'full' },
  '10-6': { shift: '3', window: 'full' },
  '11P-7A': { shift: '3', window: 'full' },
  '11-7': { shift: '3', window: 'full' },
  '10P-2A': { shift: '3', window: 'early' },
  '11P-3A': { shift: '3', window: 'early' },
  '2A-6A': { shift: '3', window: 'late' },
  '3A-7A': { shift: '3', window: 'late' },
  D: { shift: '1', window: 'full' },
  DAY: { shift: '1', window: 'full' },
  '1ST': { shift: '1', window: 'full' },
  E: { shift: '2', window: 'full' },
  EVE: { shift: '2', window: 'full' },
  '2ND': { shift: '2', window: 'full' },
  N: { shift: '3', window: 'full' },
  NOC: { shift: '3', window: 'full' },
  '3RD': { shift: '3', window: 'full' },
}

const OFF_CODES = new Set([
  '',
  'OFF',
  'X',
  '-',
  '—',
  '–',
  'PTO',
  'VAC',
  'VACATION',
  'OPEN',
  'PRN',
  'SICK',
  'LOA',
  'NA',
  'N/A',
  '0',
  'NONE',
  'RDO',
])

const DAY_INDEX: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  weds: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
}

interface HeaderMap {
  week?: number
  name: number
  role: number
  floor?: number
  type?: number
  days: Array<number | undefined>
}

function headerToken(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z]/g, '')
}

function parseWeek(value: string): WeekId | null {
  const key = value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (['WEEKONE', 'WEEK1', 'WK1', 'W1', 'ONE', '1'].includes(key)) return 'WEEK ONE'
  if (['WEEKTWO', 'WEEK2', 'WK2', 'W2', 'TWO', '2'].includes(key)) return 'WEEK TWO'
  return null
}

function parseRole(value: string): Role | null {
  const key = value.toUpperCase().replace(/[^A-Z]/g, '')
  if (key === 'RN' || key === 'REGISTEREDNURSE') return 'RN'
  if (key === 'LPN' || key === 'LVN') return 'LPN'
  if (key === 'CNA' || key === 'NURSEAIDE' || key === 'AIDE') return 'CNA'
  return null
}

function parseFloor(value: string): Floor | null {
  const key = value.toLowerCase()
  if (!key.trim()) return null
  if (/2|second/.test(key)) return '2nd Floor'
  if (/1|first/.test(key)) return '1st Floor'
  return null
}

function parseTag(value: string): CoverageTag {
  const key = value.trim().toLowerCase()
  if (key.startsWith('agenc')) return 'Agency'
  if (key === 'prn' || key.includes('per diem')) return 'PRN'
  if (key.startsWith('float')) return 'Float'
  return 'Regular'
}

function skipReason(name: string): 'OPEN' | 'PTO' | 'PRN' | null {
  const key = name.trim().toUpperCase()
  if (/^OPEN\b/.test(key)) return 'OPEN'
  if (/^PTO\b/.test(key)) return 'PTO'
  if (/^PRN\b/.test(key)) return 'PRN'
  return null
}

function normalizeCode(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, '').replace(/[–—]/g, '-')
}

export function parseShiftCode(value: string): RotationShift | null {
  const code = normalizeCode(value)
  if (OFF_CODES.has(code)) return null
  return SHIFT_CODES[code] ?? null
}

function looksLikeHeader(row: string[]): boolean {
  const tokens = row.map(headerToken)
  const hasName = tokens.some((token) => ['name', 'employee', 'staff', 'caregiver', 'nurse'].includes(token))
  const dayCount = tokens.filter((token) => DAY_INDEX[token] !== undefined).length
  return hasName && dayCount >= 3
}

function mapHeader(row: string[]): HeaderMap | null {
  const header: HeaderMap = { name: -1, role: -1, days: Array.from({ length: 7 }, () => undefined) }
  row.forEach((cell, index) => {
    const token = headerToken(cell)
    if (['name', 'employee', 'staff', 'caregiver', 'nurse'].includes(token)) header.name = index
    else if (['role', 'position', 'license', 'discipline', 'title'].includes(token)) header.role = index
    else if (['floor', 'unit', 'wing', 'hall'].includes(token)) header.floor = index
    else if (['type', 'kind', 'status', 'class', 'employment'].includes(token)) header.type = index
    else if (['week', 'rotation', 'pattern'].includes(token)) header.week = index
    else if (DAY_INDEX[token] !== undefined) header.days[DAY_INDEX[token]] = index
  })
  if (header.name < 0 || header.role < 0) return null
  return header
}

function bannerWeek(row: string[]): WeekId | null {
  const cells = row.map((cell) => cell.trim()).filter(Boolean)
  if (cells.length === 0 || cells.length > 2) return null
  return parseWeek(cells[0])
}

export function parseCsv(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, '')
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index]
    if (quoted) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          cell += '"'
          index += 1
        } else quoted = false
      } else cell += char
      continue
    }
    if (char === '"') quoted = true
    else if (char === ',') {
      row.push(cell)
      cell = ''
    } else if (char === '\n') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else if (char !== '\r') cell += char
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((entry) => entry.some((value) => value.trim()))
}

export function parseScheduleRows(grid: string[][]): ScheduleParseResult {
  const staff: RotationPerson[] = []
  const skipped: SkippedRotationRow[] = []
  const warnings: string[] = []
  let header: HeaderMap | null = null
  let currentWeek: WeekId = 'WEEK ONE'
  let assumedFloor = false

  for (const source of grid) {
    const row = source.map((cell) => cell ?? '')
    if (row.every((cell) => !cell.trim())) continue
    if (!looksLikeHeader(row)) {
      const banner = bannerWeek(row)
      if (banner) {
        currentWeek = banner
        continue
      }
    }
    if (looksLikeHeader(row)) {
      const mapped = mapHeader(row)
      if (!mapped) {
        warnings.push('A header row is missing a Role column.')
        continue
      }
      header = mapped
      continue
    }
    if (!header) continue

    const weekToken = header.week === undefined ? '' : (row[header.week] ?? '')
    const explicitWeek = parseWeek(weekToken)
    if (explicitWeek) currentWeek = explicitWeek
    const week = explicitWeek ?? currentWeek
    const name = (row[header.name] ?? '').trim()
    const roleText = (row[header.role] ?? '').trim()
    const floorText = header.floor === undefined ? '' : (row[header.floor] ?? '').trim()
    const rawDays = header.days.map((index) => (index === undefined ? '' : (row[index] ?? '').trim()))
    if (!name) continue

    const reason = skipReason(name)
    if (reason) {
      skipped.push({
        week,
        name: name.toUpperCase(),
        role: roleText || '—',
        floor: floorText || '—',
        reason,
        rawDays,
      })
      continue
    }

    const role = parseRole(roleText)
    if (!role) {
      warnings.push(`Skipped ${name}: role "${roleText || 'blank'}" is not RN, LPN, or CNA.`)
      continue
    }
    let floor = parseFloor(floorText)
    if (!floor) {
      floor = '1st Floor'
      if (!assumedFloor) {
        warnings.push('Rows without a floor were placed on 1st Floor.')
        assumedFloor = true
      }
    }
    const zone = role === 'RN' || /house/i.test(floorText) ? 'House' : zoneForRole(role, floor)
    const tag = parseTag(header.type === undefined ? '' : (row[header.type] ?? ''))
    const days = rawDays.map((value, index) => {
      if (!value.trim() || parseShiftCode(value)) return parseShiftCode(value)
      const code = normalizeCode(value)
      if (OFF_CODES.has(code)) return null
      if (warnings.length < 6) warnings.push(`Did not recognize "${value}" for ${name} (${dayName(index)}). That day was left off.`)
      return null
    })
    staff.push({ week, name, role, zone, tag, days, rawDays })
  }

  if (!header) {
    return {
      staff,
      skipped,
      warnings,
      error: 'No header row found. Include Name, Role, and the days of the week.',
    }
  }
  if (staff.length === 0) {
    return {
      staff,
      skipped,
      warnings,
      error: 'No staff rows were read. OPEN, PTO, and PRN rows are skipped on purpose.',
    }
  }
  return { staff, skipped, warnings }
}

function dayName(index: number): string {
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][index] ?? 'day'
}

export function isoToUtc(iso: string): number {
  const [year, month, day] = iso.split('-').map(Number)
  return Date.UTC(year, month - 1, day)
}

export function nextMonthKey(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number)
  const next = new Date(Date.UTC(year, monthNumber, 1))
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}`
}

export function monthLabel(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number)
  return new Date(Date.UTC(year, monthNumber - 1, 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function weekdayFor(iso: string): number {
  return new Date(`${iso}T12:00:00Z`).getUTCDay()
}

function matchWeekdaySource(targetDate: string, sourceDates: string[]): string {
  const weekday = weekdayFor(targetDate)
  const matches = sourceDates.filter((date) => weekdayFor(date) === weekday)
  return matches[matches.length - 1] || sourceDates[sourceDates.length - 1] || targetDate
}

export function rolloverDemoMonth(
  assignments: Assignment[],
  censusByDate: Record<string, number>,
  sourceMonth: string,
  options: { mode?: 'carry' | 'blank'; excludeAgency?: boolean } = {},
): {
  targetMonth: string
  assignments: Assignment[]
  censusByDate: Record<string, number>
  dates: string[]
} {
  const mode = options.mode === 'blank' ? 'blank' : 'carry'
  const excludeAgency = options.excludeAgency !== false
  const sourceDates = datesInMonth(sourceMonth)
  const targetMonth = nextMonthKey(sourceMonth)
  const targetDates = datesInMonth(targetMonth)
  const latestCensus = censusByDate[sourceDates[sourceDates.length - 1] ?? ''] ?? STARTING_CENSUS
  const nextCensus = { ...censusByDate }
  const kept = assignments.filter((assignment) => !assignment.date.startsWith(`${targetMonth}-`))
  const carried: Assignment[] = []
  for (const date of targetDates) {
    nextCensus[date] = latestCensus
    if (mode === 'blank') continue
    const sourceDate = matchWeekdaySource(date, sourceDates)
    const sourceRows = assignments.filter((assignment) => assignment.date === sourceDate)
    sourceRows.forEach((assignment, index) => {
      if (excludeAgency && (assignment.kind === 'agency' || assignment.tag === 'Agency')) return
      carried.push({
        ...assignment,
        id: `asg-roll-${date}-${index}`,
        date,
        calledOff: false,
        ncns: false,
        canceled: false,
        pto: false,
        ptoKind: undefined,
      })
    })
  }
  return {
    targetMonth,
    assignments: [...kept, ...carried],
    censusByDate: nextCensus,
    dates: targetDates,
  }
}

export function datesInMonth(month: string): string[] {
  const [year, monthNumber] = month.split('-').map(Number)
  const dates: string[] = []
  const cursor = new Date(Date.UTC(year, monthNumber - 1, 1))
  while (cursor.getUTCMonth() === monthNumber - 1) {
    dates.push(cursor.toISOString().slice(0, 10))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return dates
}

export function rotationWeekFor(iso: string): WeekId {
  const weeks = Math.floor((isoToUtc(iso) - isoToUtc(ROTATION_ANCHOR)) / 86400000 / 7)
  return ((weeks % 2) + 2) % 2 === 0 ? 'WEEK ONE' : 'WEEK TWO'
}

export function weekdayIndex(iso: string): number {
  return new Date(isoToUtc(iso)).getUTCDay()
}

export function projectRotation(staff: RotationPerson[], month = DEMO_MONTH): Assignment[] {
  const assignments: Assignment[] = []
  for (const iso of datesInMonth(month)) {
    const week = rotationWeekFor(iso)
    const weekday = weekdayIndex(iso)
    for (const person of staff) {
      if (person.week !== week) continue
      const worked = person.days[weekday]
      if (!worked) continue
      const kind: StaffKind = kindForTag(person.tag)
      assignments.push({
        id: `asg-ms-${iso}-${assignments.length}`,
        name: person.name,
        role: person.role,
        zone: person.zone,
        shift: worked.shift,
        date: iso,
        length: worked.window === 'full' ? 1 : 0.5,
        window: worked.window,
        kind,
        tag: person.tag,
        calledOff: false,
        ncns: false,
        canceled: false,
      })
    }
  }
  return assignments
}

export function countMonthNeeds(
  assignments: Assignment[],
  dates: string[],
  censusByDate: Record<string, number>,
  fallbackCensus = STARTING_CENSUS,
): {
  total: number
  byDate: Record<string, number>
  byRole: Record<Role, number>
  byDateRole: Record<string, Record<Role, number>>
} {
  void censusByDate
  void fallbackCensus
  const byDate: Record<string, number> = {}
  const byRole: Record<Role, number> = { RN: 0, LPN: 0, CNA: 0 }
  const byDateRole: Record<string, Record<Role, number>> = {}
  let total = 0
  for (const iso of dates) {
    const dayTotal = countDayNeeds(assignments, iso)
    const roles = countDayNeedsByRole(assignments, iso)
    byDate[iso] = dayTotal
    byDateRole[iso] = roles
    byRole.RN += roles.RN
    byRole.LPN += roles.LPN
    byRole.CNA += roles.CNA
    total += dayTotal
  }
  return { total, byDate, byRole, byDateRole }
}

type SampleRow = {
  week: WeekId | 'BOTH'
  name: string
  role: string
  floor: string
  type?: string
  days: Array<string | null>
}

const off = null
const weekdays = (code: string): Array<string | null> => [off, code, code, code, code, code, off]
const weekend = (code: string): Array<string | null> => [code, off, off, off, off, off, code]
const everyDay = (code: string): Array<string | null> => [code, code, code, code, code, code, code]

const SAMPLE_ROWS: SampleRow[] = [
  { week: 'BOTH', name: 'Maya Chen', role: 'RN', floor: 'House', days: weekdays('7A-3P') },
  { week: 'BOTH', name: 'Priya Nandakumar', role: 'RN', floor: 'House', days: weekend('7A-3P') },
  { week: 'BOTH', name: 'Dana Ruiz', role: 'LPN', floor: '1st Floor', days: weekdays('7A-3P') },
  { week: 'BOTH', name: 'Chris Okonkwo', role: 'LPN', floor: '1st Floor', days: weekdays('7A-3P') },
  { week: 'BOTH', name: 'Samira Patel', role: 'LPN', floor: '1st Floor', days: weekend('7A-3P') },
  { week: 'BOTH', name: 'Noah Feldman', role: 'LPN', floor: '1st Floor', days: weekend('7A-3P') },
  { week: 'BOTH', name: 'Tasha Nguyen', role: 'CNA', floor: '1st Floor', days: weekdays('7A-3P') },
  { week: 'BOTH', name: 'Luis Ortega', role: 'CNA', floor: '1st Floor', days: weekdays('7A-3P') },
  { week: 'BOTH', name: 'Keisha Brown', role: 'CNA', floor: '1st Floor', days: weekdays('7A-3P') },
  { week: 'BOTH', name: 'Nina Kowalski', role: 'CNA', floor: '1st Floor', days: weekdays('7A-3P') },
  { week: 'BOTH', name: 'Morgan Ellis', role: 'CNA', floor: '1st Floor', type: 'Agency', days: weekdays('7A-3P') },
  { week: 'BOTH', name: 'Omar Haddad', role: 'CNA', floor: '1st Floor', days: weekdays('7A-11A') },
  { week: 'BOTH', name: 'Sable Quinn', role: 'CNA', floor: '1st Floor', days: weekdays('11A-3P') },
  { week: 'BOTH', name: 'Imani Brooks', role: 'CNA', floor: '1st Floor', days: weekend('7A-3P') },
  { week: 'BOTH', name: 'Jamal Wright', role: 'CNA', floor: '1st Floor', days: weekend('7A-3P') },
  { week: 'BOTH', name: 'Caleb Foster', role: 'CNA', floor: '1st Floor', days: weekend('7A-3P') },
  { week: 'BOTH', name: 'Rosa Delgado', role: 'CNA', floor: '1st Floor', days: weekend('7A-3P') },

  { week: 'BOTH', name: 'Avery Brooks', role: 'LPN', floor: '2nd Floor', days: weekdays('7A-3P') },
  { week: 'BOTH', name: 'Irene Cho', role: 'LPN', floor: '2nd Floor', days: weekdays('7A-3P') },
  { week: 'BOTH', name: 'Devon Price', role: 'CNA', floor: '2nd Floor', days: weekdays('7A-3P') },
  { week: 'BOTH', name: 'Aisha Rahman', role: 'CNA', floor: '2nd Floor', days: weekdays('7A-3P') },
  { week: 'BOTH', name: 'Harper Quinn', role: 'CNA', floor: '2nd Floor', days: weekdays('7A-3P') },
  { week: 'BOTH', name: 'Amira Solis', role: 'CNA', floor: '2nd Floor', days: weekdays('7A-3P') },
  { week: 'BOTH', name: 'Jonah Pell', role: 'CNA', floor: '2nd Floor', days: weekdays('7A-11A') },
  { week: 'BOTH', name: 'Ruth Calder', role: 'CNA', floor: '2nd Floor', days: weekdays('11A-3P') },
  { week: 'BOTH', name: 'Sofia Alvarez', role: 'CNA', floor: '2nd Floor', days: weekend('7A-3P') },
  { week: 'BOTH', name: 'Malik Johnson', role: 'CNA', floor: '2nd Floor', days: weekend('7A-3P') },
  { week: 'BOTH', name: 'Grace Kim', role: 'CNA', floor: '2nd Floor', days: weekend('7A-3P') },
  { week: 'BOTH', name: 'Andre Baptiste', role: 'CNA', floor: '2nd Floor', days: weekend('7A-3P') },

  { week: 'BOTH', name: 'Elena Vasquez', role: 'RN', floor: 'House', days: weekdays('3P-11P') },
  { week: 'BOTH', name: 'Marcus Webb', role: 'RN', floor: 'House', days: weekend('3P-11P') },
  { week: 'BOTH', name: 'Jordan Hale', role: 'LPN', floor: '1st Floor', days: weekdays('3P-11P') },
  { week: 'BOTH', name: 'Helen Okada', role: 'LPN', floor: '1st Floor', days: weekdays('3P-11P') },
  { week: 'BOTH', name: 'Benito Cruz', role: 'CNA', floor: '1st Floor', days: weekdays('3P-11P') },
  { week: 'BOTH', name: 'Paige Ellison', role: 'CNA', floor: '1st Floor', days: weekdays('3P-11P') },
  { week: 'BOTH', name: 'Yusuf Demir', role: 'CNA', floor: '1st Floor', days: weekdays('3P-11P') },
  { week: 'BOTH', name: 'Willa Hart', role: 'CNA', floor: '1st Floor', days: weekdays('3P-11P') },
  { week: 'BOTH', name: 'Lila Moretti', role: 'CNA', floor: '1st Floor', days: weekdays('3P-7P') },
  { week: 'BOTH', name: 'Casey Bloom', role: 'CNA', floor: '1st Floor', type: 'Agency', days: weekdays('7P-11P') },
  { week: 'BOTH', name: 'Felix Navarro', role: 'CNA', floor: '1st Floor', days: weekend('3P-11P') },
  { week: 'BOTH', name: 'Clara Bennett', role: 'CNA', floor: '1st Floor', days: weekend('3P-11P') },
  { week: 'BOTH', name: 'Theo Marsh', role: 'CNA', floor: '1st Floor', days: weekend('3P-11P') },

  { week: 'WEEK TWO', name: 'Leona Gallagher', role: 'LPN', floor: '2nd Floor', days: everyDay('3P-11P') },
  { week: 'BOTH', name: 'Simon Adeyemi', role: 'LPN', floor: '2nd Floor', days: weekdays('3P-11P') },
  { week: 'WEEK ONE', name: 'OPEN', role: 'LPN', floor: '2nd Floor', days: weekdays('3P-11P') },
  { week: 'BOTH', name: 'Ruby Santana', role: 'CNA', floor: '2nd Floor', days: weekdays('3P-11P') },
  { week: 'BOTH', name: 'Nico Vargas', role: 'CNA', floor: '2nd Floor', days: weekdays('3P-11P') },
  { week: 'BOTH', name: 'Esther Holm', role: 'CNA', floor: '2nd Floor', days: weekdays('3P-11P') },
  { week: 'BOTH', name: 'Idris Cole', role: 'CNA', floor: '2nd Floor', days: weekdays('3P-11P') },
  { week: 'BOTH', name: 'Theo Marsh', role: 'CNA', floor: '2nd Floor', days: weekdays('3P-7P') },
  { week: 'WEEK TWO', name: 'Adaeze Nwosu', role: 'CNA', floor: '2nd Floor', days: weekdays('7P-11P') },

  { week: 'BOTH', name: 'Owen Briggs', role: 'RN', floor: 'House', days: weekdays('11P-7A') },
  { week: 'BOTH', name: 'Mina Doyle', role: 'LPN', floor: '1st Floor', days: weekdays('11P-7A') },
  { week: 'BOTH', name: 'Harvey Pettit', role: 'CNA', floor: '1st Floor', days: weekdays('11P-7A') },
  { week: 'BOTH', name: 'Carmen Pettit', role: 'CNA', floor: '1st Floor', days: weekdays('11P-7A') },
  { week: 'BOTH', name: 'Patrick Ibarra', role: 'RN', floor: 'House', days: weekend('11P-7A') },
  { week: 'BOTH', name: 'Paulina Cho', role: 'LPN', floor: '2nd Floor', days: weekdays('11P-7A') },
  { week: 'BOTH', name: 'June Navarro', role: 'LPN', floor: '1st Floor', days: weekdays('11P-3A') },
  { week: 'BOTH', name: 'Bea Solano', role: 'CNA', floor: '2nd Floor', days: weekdays('11P-7A') },
  { week: 'BOTH', name: 'Lena Ortiz', role: 'CNA', floor: '2nd Floor', days: weekdays('11P-7A') },

  { week: 'WEEK ONE', name: 'PTO', role: 'CNA', floor: '1st Floor', days: everyDay('PTO') },
  { week: 'WEEK ONE', name: 'PRN', role: 'CNA', floor: '2nd Floor', days: everyDay('PRN') },
  { week: 'WEEK TWO', name: 'PRN', role: 'CNA', floor: '1st Floor', days: everyDay('PRN') },
]

function csvCell(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

export function sampleRotationCsv(): string {
  const header = ['Week', 'Name', 'Role', 'Floor', 'Type', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const lines = [header.join(',')]
  for (const row of SAMPLE_ROWS) {
    const weeks: WeekId[] = row.week === 'BOTH' ? ['WEEK ONE', 'WEEK TWO'] : [row.week]
    for (const week of weeks) {
      const cells = [
        week,
        row.name,
        row.role,
        row.floor,
        row.type ?? 'Regular',
        ...row.days.map((day) => day ?? 'OFF'),
      ]
      lines.push(cells.map(csvCell).join(','))
    }
  }
  return lines.join('\n')
}

export function parseSampleRotation(): ScheduleParseResult {
  return parseScheduleRows(parseCsv(sampleRotationCsv()))
}

export async function parseScheduleFile(file: File): Promise<ScheduleParseResult> {
  const name = file.name.toLowerCase()
  if (name.endsWith('.csv') || file.type.includes('csv') || file.type.startsWith('text/')) {
    return parseScheduleRows(parseCsv(await file.text()))
  }
  if (name.endsWith('.pdf') || file.type === 'application/pdf') {
    const { summarizePdf } = await import('./pdfLite')
    const pdf = await summarizePdf(await file.arrayBuffer())
    const guessed = pdf.lines.join('\n')
    const parsed = parseScheduleRows(parseCsv(guessed.includes(',') ? guessed : pdf.lines.map((line) => line.replace(/\s{2,}/g, ',')).join('\n')))
    if (!parsed.error) return parsed
    return {
      staff: [],
      skipped: [],
      warnings: pdf.staffHints,
      error: pdf.lines.length
        ? 'PDF text was read, but it did not match a Name / Role / weekday rotation. Upload CSV or XLSX, or start from the sample rotation.'
        : 'Could not read text from that PDF. Upload a .xlsx or .csv master rotation.',
    }
  }
  if (name.endsWith('.xls') && !name.endsWith('.xlsx')) {
    return {
      staff: [],
      skipped: [],
      warnings: [],
      error: 'Save the workbook as .xlsx or .csv, then upload it again.',
    }
  }
  try {
    const rows = await xlsxToRows(await file.arrayBuffer())
    return parseScheduleRows(rows)
  } catch {
    try {
      return parseScheduleRows(parseCsv(await file.text()))
    } catch {
      return {
        staff: [],
        skipped: [],
        warnings: [],
        error: 'Could not read that file. Upload a .xlsx or .csv master rotation.',
      }
    }
  }
}
