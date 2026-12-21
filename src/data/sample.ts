import { kindForTag, STARTING_CENSUS } from '../lib/staffing'
import type {
  Assignment,
  CallOffRecord,
  CoverageTag,
  DemoState,
  Floor,
  Role,
  SampleDate,
  ShiftId,
  ShiftLength,
  ShiftWindow,
  StaffKind,
} from '../lib/types'

export const SAMPLE_DATES: SampleDate[] = [
  { iso: '2026-12-21', label: 'Mon Dec 21', weekday: 'Monday' },
  { iso: '2026-12-22', label: 'Tue Dec 22', weekday: 'Tuesday' },
  { iso: '2026-12-23', label: 'Wed Dec 23', weekday: 'Wednesday' },
]

export const DEMO_STORAGE_KEY = 'bse-demo-state-v2'

export interface FloatCandidate {
  name: string
  tag: CoverageTag
}

export const DEMO_FLOAT_POOL: FloatCandidate[] = [
  { name: 'Rowan Blake', tag: 'Float' },
  { name: 'Paloma Reyes', tag: 'Float' },
  { name: 'Gideon Frost', tag: 'PRN' },
  { name: 'Nia Okeke', tag: 'PRN' },
  { name: 'Hugo Lang', tag: 'PRN' },
  { name: 'Maren Vogel', tag: 'Agency' },
  { name: 'Elliot Shaw', tag: 'Agency' },
  { name: 'Amara Whitfield', tag: 'Agency' },
]

export function floatKind(tag: CoverageTag): StaffKind {
  return kindForTag(tag)
}

export function describeDate(iso: string): SampleDate {
  const known = SAMPLE_DATES.find((item) => item.iso === iso)
  if (known) return known
  const [year, month, day] = iso.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  const weekday = date.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })
  const label = date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
  return { iso, label, weekday }
}

let assignmentSeq = 0
let callOffSeq = 0

function assignment(
  date: string,
  shift: ShiftId,
  floor: Floor,
  role: Role,
  name: string,
  length: ShiftLength = 1,
  kind: StaffKind = 'regular',
  window?: ShiftWindow,
): Assignment {
  assignmentSeq += 1
  return {
    id: `asg-${assignmentSeq}`,
    name,
    role,
    floor,
    shift,
    date,
    length,
    kind,
    calledOff: false,
    canceled: false,
    window: length === 1 ? 'full' : window,
  }
}

function historyCallOff(
  name: string,
  role: Role,
  date: string,
  shift: ShiftId,
  floor: Floor,
): CallOffRecord {
  callOffSeq += 1
  return {
    id: `co-${callOffSeq}`,
    name,
    role,
    date,
    shift,
    floor,
    source: 'history',
  }
}

function dayRoster(date: string, variant: 'mon' | 'tue' | 'wed'): Assignment[] {
  const rows: Assignment[] = []

  const eveningAgency = variant === 'mon'

  rows.push(
    assignment(date, '1', '1st Floor', 'RN', 'Maya Chen'),
    assignment(date, '1', '1st Floor', 'LPN', 'Dana Ruiz'),
    assignment(date, '1', '1st Floor', 'CNA', 'Tasha Nguyen'),
    assignment(date, '1', '1st Floor', 'CNA', 'Luis Ortega'),
    assignment(date, '1', '1st Floor', 'CNA', variant === 'tue' ? 'Imani Brooks' : 'Keisha Brown'),
    assignment(date, '1', '1st Floor', 'CNA', 'Omar Haddad', 0.5, 'regular', 'early'),
    assignment(date, '1', '1st Floor', 'CNA', 'Sable Quinn', 0.5, 'regular', 'late'),
    assignment(date, '1', '1st Floor', 'CNA', 'Nina Kowalski', 0.5, 'regular', 'early'),
    assignment(date, '1', '1st Floor', 'CNA', 'Morgan Ellis', 1, 'agency'),
    assignment(date, '1', '2nd Floor', 'RN', 'Jordan Hale'),
    assignment(date, '1', '2nd Floor', 'LPN', 'Chris Okonkwo'),
    assignment(date, '1', '2nd Floor', 'CNA', 'Devon Price'),
    assignment(date, '1', '2nd Floor', 'CNA', 'Aisha Rahman'),
    assignment(date, '1', '2nd Floor', 'CNA', 'Caleb Foster'),
    assignment(date, '1', '2nd Floor', 'CNA', 'Rosa Delgado'),
    assignment(date, '1', '2nd Floor', 'CNA', 'Jamal Wright'),
    assignment(date, '1', '2nd Floor', 'CNA', 'Harper Quinn', 0.5, 'regular', 'early'),
    assignment(date, '2', '1st Floor', 'RN', 'Priya Nandakumar'),
    assignment(date, '2', '1st Floor', 'LPN', 'Samira Patel'),
    assignment(date, '2', '1st Floor', 'CNA', 'Sofia Alvarez'),
    assignment(date, '2', '1st Floor', 'CNA', 'Malik Johnson'),
    assignment(date, '2', '1st Floor', 'CNA', 'Grace Kim'),
    assignment(date, '2', '1st Floor', 'CNA', 'Andre Baptiste'),
    assignment(date, '2', '1st Floor', 'CNA', 'Lila Moretti', 0.5, 'regular', 'early'),
    assignment(date, '2', '2nd Floor', 'RN', 'Elena Vasquez'),
    assignment(date, '2', '2nd Floor', 'LPN', 'Avery Brooks'),
    assignment(date, '2', '2nd Floor', 'CNA', 'Benito Cruz'),
    assignment(date, '2', '2nd Floor', 'CNA', 'Paige Ellison'),
    assignment(date, '2', '2nd Floor', 'CNA', 'Yusuf Demir'),
    assignment(date, '2', '2nd Floor', 'CNA', 'Clara Bennett'),
    assignment(date, '2', '2nd Floor', 'CNA', 'Theo Marsh', 0.5, 'regular', 'early'),
    assignment(date, '3', '1st Floor', 'RN', 'Marcus Webb'),
    assignment(date, '3', '1st Floor', 'LPN', 'Noah Feldman'),
    assignment(date, '3', '1st Floor', 'CNA', 'Amira Solis'),
    assignment(date, '3', '1st Floor', 'CNA', 'Jonah Pell'),
    assignment(date, '3', '1st Floor', 'CNA', 'Ruth Calder', 0.5, 'regular', 'early'),
    assignment(date, '3', '2nd Floor', 'RN', 'Helen Okada'),
    assignment(date, '3', '2nd Floor', 'LPN', 'Irene Cho'),
    assignment(date, '3', '2nd Floor', 'CNA', 'Simon Adeyemi'),
    assignment(date, '3', '2nd Floor', 'CNA', 'Willa Hart'),
    assignment(date, '3', '2nd Floor', 'CNA', 'Felix Navarro'),
  )

  if (eveningAgency) {
    // Agency covers 1st Floor. 2nd Floor keeps an open LPN line and Theo's unpaired 2P-6P half.
    const openLpn = rows.findIndex(
      (row) => row.name === 'Avery Brooks' && row.shift === '2' && row.floor === '2nd Floor',
    )
    if (openLpn >= 0) rows.splice(openLpn, 1)
    rows.push(assignment(date, '2', '1st Floor', 'CNA', 'Casey Bloom', 1, 'agency', 'full'))
    const casey = rows[rows.length - 1]
    casey.tag = 'Agency'
  }

  if (variant === 'wed') {
    rows.push(assignment(date, '3', '1st Floor', 'RN', 'Taylor Singh', 1, 'agency'))
    const webb = rows.find((row) => row.name === 'Marcus Webb' && row.shift === '3')
    if (webb) webb.calledOff = true
  }

  return rows
}

export function createSeedState(): DemoState {
  assignmentSeq = 0
  callOffSeq = 0

  const assignments = [
    ...dayRoster('2026-12-21', 'mon'),
    ...dayRoster('2026-12-22', 'tue'),
    ...dayRoster('2026-12-23', 'wed'),
  ]

  const callOffs: CallOffRecord[] = [
    historyCallOff('Keisha Brown', 'CNA', '2026-12-04', '1', '1st Floor'),
    historyCallOff('Keisha Browne', 'CNA', '2026-12-09', '1', '1st Floor'),
    historyCallOff('Keshia Brown', 'CNA', '2026-12-15', '2', '1st Floor'),
    historyCallOff('Keisha Brown', 'CNA', '2026-12-18', '1', '1st Floor'),
    historyCallOff('Luis Ortega', 'CNA', '2026-12-07', '1', '1st Floor'),
    historyCallOff('Luis Ortegla', 'CNA', '2026-12-11', '1', '1st Floor'),
    historyCallOff('Luis Ortega', 'CNA', '2026-12-16', '2', '1st Floor'),
    historyCallOff('Devon Price', 'CNA', '2026-12-08', '2', '2nd Floor'),
    historyCallOff('Devon Price', 'CNA', '2026-12-19', '1', '2nd Floor'),
    historyCallOff('Nina Kowalski', 'CNA', '2026-12-14', '1', '1st Floor'),
    historyCallOff('Harper Quinn', 'CNA', '2026-12-10', '1', '2nd Floor'),
  ]

  const wednesdayWebb = assignments.find(
    (row) => row.date === '2026-12-23' && row.name === 'Marcus Webb' && row.shift === '3',
  )
  if (wednesdayWebb) {
    callOffSeq += 1
    callOffs.push({
      id: `co-${callOffSeq}`,
      name: 'Marcus Webb',
      role: 'RN',
      date: '2026-12-23',
      shift: '3',
      floor: '1st Floor',
      source: 'live',
    })
  }

  return {
    assignments,
    callOffs,
    censusByDate: {
      '2026-12-21': STARTING_CENSUS,
      '2026-12-22': STARTING_CENSUS,
      '2026-12-23': STARTING_CENSUS,
    },
  }
}

export function loadDemoState(): DemoState {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY)
    if (!raw) return createSeedState()
    const parsed = JSON.parse(raw) as DemoState
    if (!parsed?.assignments || !parsed?.callOffs || !parsed?.censusByDate) {
      return createSeedState()
    }
    return parsed
  } catch {
    return createSeedState()
  }
}

export function saveDemoState(state: DemoState): void {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state))
}

export function clearDemoState(): void {
  localStorage.removeItem(DEMO_STORAGE_KEY)
}
