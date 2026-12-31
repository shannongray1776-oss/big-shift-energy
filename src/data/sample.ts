import { normalizeChatMessage, personaAccount } from '../lib/chat'
import { defaultCoverageState } from '../lib/coverage'
import { applySeededApprovedPto, SEEDED_PTO_REQUESTS } from '../lib/pto'
import { SEEDED_SHIFT_REQUESTS } from '../lib/shiftRequests'
import { kindForTag, STARTING_CENSUS, zoneForRole } from '../lib/staffing'
import type {
  Assignment,
  CallOffRecord,
  ChatMessage,
  CoverageTag,
  DemoState,
  Floor,
  PtoRequest,
  Role,
  SampleDate,
  ShiftId,
  ShiftLength,
  ShiftWindow,
  StaffKind,
  Zone,
} from '../lib/types'

export const SAMPLE_DATES: SampleDate[] = [
  { iso: '2026-12-21', label: 'Mon Dec 21', weekday: 'Monday', short: 'Mon 21' },
  { iso: '2026-12-22', label: 'Tue Dec 22', weekday: 'Tuesday', short: 'Tue 22' },
  { iso: '2026-12-23', label: 'Wed Dec 23', weekday: 'Wednesday', short: 'Wed 23' },
  { iso: '2026-12-24', label: 'Thu Dec 24', weekday: 'Thursday', short: 'Thu 24' },
  { iso: '2026-12-25', label: 'Fri Dec 25', weekday: 'Friday', short: 'Fri 25' },
  { iso: '2026-12-26', label: 'Sat Dec 26', weekday: 'Saturday', short: 'Sat 26' },
  { iso: '2026-12-27', label: 'Sun Dec 27', weekday: 'Sunday', short: 'Sun 27' },
]

export const DEMO_STORAGE_KEY = 'bse-demo-state-v7'
export const CHAT_STORAGE_KEY = 'bse-demo-chat-v2'
export const CHAT_SEEN_KEY = 'bse-demo-chat-seen-v1'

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
  const short = date.toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
  return { iso, label, weekday, short }
}

export function printSheetDate(iso: string): string {
  const described = describeDate(iso)
  const monthDay = new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
  return `${described.weekday}, ${monthDay}, ${iso.slice(0, 4)}`
}

let assignmentSeq = 0
let callOffSeq = 0

function assignment(
  date: string,
  shift: ShiftId,
  floor: Floor | 'House',
  role: Role,
  name: string,
  length: ShiftLength = 1,
  kind: StaffKind = 'regular',
  window?: ShiftWindow,
): Assignment {
  assignmentSeq += 1
  const zone: Zone = role === 'RN' ? 'House' : zoneForRole(role, floor === 'House' ? '1st Floor' : floor)
  return {
    id: `asg-${assignmentSeq}`,
    name,
    role,
    zone,
    shift,
    date,
    length,
    kind,
    calledOff: false,
    ncns: false,
    canceled: false,
    window: length === 1 ? 'full' : window,
    pto: false,
    tag: kind === 'agency' ? 'Agency' : undefined,
  }
}

function historyCallOff(
  name: string,
  role: Role,
  date: string,
  shift: ShiftId,
  zone: Zone,
): CallOffRecord {
  callOffSeq += 1
  return {
    id: `co-${callOffSeq}`,
    name,
    role,
    date,
    shift,
    zone,
    source: 'history',
  }
}

function dayRoster(date: string, variant: 'mon' | 'tue' | 'wed' | 'other'): Assignment[] {
  const rows: Assignment[] = []

  rows.push(
    assignment(date, '1', 'House', 'RN', 'Maya Chen'),
    assignment(date, '1', '1st Floor', 'LPN', 'Dana Ruiz'),
    assignment(date, '1', '1st Floor', 'LPN', 'Chris Okonkwo'),
    assignment(date, '1', '1st Floor', 'CNA', 'Tasha Nguyen'),
    assignment(date, '1', '1st Floor', 'CNA', 'Luis Ortega'),
    assignment(date, '1', '1st Floor', 'CNA', variant === 'tue' ? 'Imani Brooks' : 'Keisha Brown'),
    assignment(date, '1', '1st Floor', 'CNA', 'Omar Haddad', 0.5, 'regular', 'early'),
    assignment(date, '1', '1st Floor', 'CNA', 'Sable Quinn', 0.5, 'regular', 'late'),
    assignment(date, '1', '1st Floor', 'CNA', 'Nina Kowalski'),
    assignment(date, '1', '1st Floor', 'CNA', 'Morgan Ellis', 1, 'agency'),
    assignment(date, '1', '2nd Floor', 'LPN', 'Samira Patel'),
    assignment(date, '1', '2nd Floor', 'LPN', 'Avery Brooks'),
    assignment(date, '1', '2nd Floor', 'CNA', 'Devon Price'),
    assignment(date, '1', '2nd Floor', 'CNA', 'Aisha Rahman'),
    assignment(date, '1', '2nd Floor', 'CNA', 'Caleb Foster'),
    assignment(date, '1', '2nd Floor', 'CNA', 'Rosa Delgado'),
    assignment(date, '1', '2nd Floor', 'CNA', 'Harper Quinn', 0.5, 'regular', 'early'),
    assignment(date, '1', '2nd Floor', 'CNA', 'Jamal Wright', 0.5, 'regular', 'late'),

    assignment(date, '2', 'House', 'RN', 'Priya Nandakumar'),
    assignment(date, '2', '1st Floor', 'LPN', 'Jordan Hale'),
    assignment(date, '2', '1st Floor', 'LPN', 'Noah Feldman'),
    assignment(date, '2', '1st Floor', 'CNA', 'Sofia Alvarez'),
    assignment(date, '2', '1st Floor', 'CNA', 'Malik Johnson'),
    assignment(date, '2', '1st Floor', 'CNA', 'Grace Kim'),
    assignment(date, '2', '1st Floor', 'CNA', 'Andre Baptiste'),
    assignment(date, '2', '1st Floor', 'CNA', 'Lila Moretti', 0.5, 'regular', 'early'),
    assignment(date, '2', '1st Floor', 'CNA', 'Casey Bloom', 0.5, 'agency', 'late'),
    assignment(date, '2', '2nd Floor', 'LPN', 'Irene Cho'),
    assignment(date, '2', '2nd Floor', 'CNA', 'Benito Cruz'),
    assignment(date, '2', '2nd Floor', 'CNA', 'Paige Ellison'),
    assignment(date, '2', '2nd Floor', 'CNA', 'Yusuf Demir'),
    assignment(date, '2', '2nd Floor', 'CNA', 'Clara Bennett'),
    assignment(date, '2', '2nd Floor', 'CNA', 'Theo Marsh', 0.5, 'regular', 'early'),

    assignment(date, '3', 'House', 'RN', 'Marcus Webb'),
    assignment(date, '3', '1st Floor', 'LPN', 'Helen Okada'),
    assignment(date, '3', '1st Floor', 'CNA', 'Amira Solis'),
    assignment(date, '3', '1st Floor', 'CNA', 'Jonah Pell'),
    assignment(date, '3', '2nd Floor', 'LPN', 'Elena Vasquez'),
    assignment(date, '3', '2nd Floor', 'CNA', 'Simon Adeyemi'),
    assignment(date, '3', '2nd Floor', 'CNA', 'Willa Hart'),
  )

  if (variant !== 'mon') {
    rows.push(assignment(date, '2', '2nd Floor', 'LPN', 'Felix Navarro'))
  }

  if (variant === 'tue') {
    // Night LPN hours meet the 17-hour ratio with a half-shift.
    rows.push(assignment(date, '3', '1st Floor', 'LPN', 'Ruth Calder', 0.5, 'regular', 'late'))
  }

  if (variant === 'wed') {
    rows.push(assignment(date, '3', 'House', 'RN', 'Taylor Singh', 1, 'agency'))
    const webb = rows.find((row) => row.name === 'Marcus Webb' && row.shift === '3')
    if (webb) webb.calledOff = true
  }

  if (variant === 'other') {
    rows.push(assignment(date, '3', '2nd Floor', 'LPN', 'Ruth Calder', 0.5, 'regular', 'early'))
  }

  return rows
}

function variantFor(iso: string): 'mon' | 'tue' | 'wed' | 'other' {
  if (iso === '2026-12-21') return 'mon'
  if (iso === '2026-12-22') return 'tue'
  if (iso === '2026-12-23') return 'wed'
  return 'other'
}

export function rosterForDate(date: string): Assignment[] {
  return dayRoster(date, variantFor(date))
}

export function createSeedState(): DemoState {
  assignmentSeq = 0
  callOffSeq = 0

  const monthDates = Array.from({ length: 31 }, (_, index) => `2026-12-${String(index + 1).padStart(2, '0')}`)
  const ptoRequests: PtoRequest[] = SEEDED_PTO_REQUESTS.map((item) => ({ ...item }))
  const assignments = applySeededApprovedPto(
    monthDates.flatMap((iso) => dayRoster(iso, variantFor(iso))),
    ptoRequests,
  )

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
      zone: 'House',
      source: 'live',
    })
  }

  const censusByDate: Record<string, number> = {}
  for (let day = 1; day <= 31; day += 1) {
    censusByDate[`2026-12-${String(day).padStart(2, '0')}`] = STARTING_CENSUS
  }

  return {
    assignments,
    callOffs,
    censusByDate,
    extraHours: [],
    ...defaultCoverageState(),
    shiftRequests: SEEDED_SHIFT_REQUESTS.map((item) => ({ ...item })),
    ptoRequests,
  }
}

export const SEEDED_CHAT: ChatMessage[] = [
  {
    id: 'chat-1',
    threadId: 'call-offs-coverage',
    channel: 'call-offs-coverage',
    persona: 'supervisor',
    sender: personaAccount('supervisor'),
    body: '2nd shift 2nd Floor: Irene Cho is the only LPN on the unit. We still need a second LPN for 3P–11P.',
    createdAt: '2026-12-21T14:42:00.000Z',
    shiftTag: '2nd Shift · 3P–11P',
  },
  {
    id: 'chat-2',
    threadId: 'call-offs-coverage',
    channel: 'call-offs-coverage',
    persona: 'scheduler',
    sender: personaAccount('scheduler'),
    body: 'Working the 2nd Floor LPN hole now. Maren Vogel from agency can take 3P–11P if we confirm by 2:15.',
    createdAt: '2026-12-21T14:51:00.000Z',
    shiftTag: '2nd Shift · 3P–11P',
  },
  {
    id: 'chat-3',
    threadId: 'shift-handoff',
    channel: 'shift-handoff',
    persona: 'adon',
    sender: personaAccount('adon'),
    body: 'House RN Maya Chen is covering days. Please keep night LPN hours on the radar — Monday night is sitting at 16h, one hour short of 17.',
    createdAt: '2026-12-21T15:08:00.000Z',
    shiftTag: 'Night Shift · 11P–7A',
  },
  {
    id: 'chat-4',
    threadId: 'all-staffing',
    channel: 'all-staffing',
    persona: 'regional',
    sender: personaAccount('regional'),
    body: 'Checking live PPD before dinner pass. Census is 84. If agency fills the evening LPN, confirm the hours land on today only.',
    createdAt: '2026-12-21T16:20:00.000Z',
  },
  {
    id: 'chat-5',
    threadId: 'shift-handoff',
    channel: 'shift-handoff',
    persona: 'supervisor',
    sender: personaAccount('supervisor'),
    body: 'Theo Marsh is unpaired on 3P–7P for 2nd Floor aides. If we cannot fill 7P–11P, that half stays a NEED.',
    createdAt: '2026-12-21T16:36:00.000Z',
    shiftTag: '2nd Shift · 3P–11P',
  },
  {
    id: 'chat-6',
    threadId: 'all-staffing',
    channel: 'all-staffing',
    persona: 'scheduler',
    sender: personaAccount('scheduler'),
    body: 'Casey Bloom is already on 1st Floor 7P–11P as agency. I will not double-book her for the LPN hole.',
    createdAt: '2026-12-21T16:44:00.000Z',
    shiftTag: '2nd Shift · 3P–11P',
  },
  {
    id: 'chat-7',
    threadId: 'group-rns',
    sender: { id: 'maya-chen', name: 'Maya Chen', role: 'RN' },
    body: 'House RN coverage is set for days. Night still needs a clean handoff on census and PPD.',
    createdAt: '2026-12-21T17:02:00.000Z',
  },
  {
    id: 'chat-8',
    threadId: 'group-lpns',
    sender: { id: 'dana-ruiz', name: 'Dana Ruiz', role: 'LPN' },
    body: '1st Floor LPNs are paired. 2nd Floor evening still needs a second LPN if Irene stays solo.',
    createdAt: '2026-12-21T17:10:00.000Z',
  },
  {
    id: 'chat-9',
    threadId: 'group-cnas',
    sender: { id: 'keisha-brown', name: 'Keisha Brown', role: 'CNA' },
    body: 'Aide halves on 1st Floor days are covered. Night aides should confirm the 11P–7A board before dinner.',
    createdAt: '2026-12-21T17:18:00.000Z',
  },
  {
    id: 'chat-10',
    threadId: 'group-1st-day',
    sender: { id: 'chris-okonkwo', name: 'Chris Okonkwo', role: 'LPN' },
    body: '1st Floor 1st Shift is staffed. Please flag any late call-off before 6:45 AM.',
    createdAt: '2026-12-21T11:20:00.000Z',
  },
  {
    id: 'chat-11',
    threadId: 'group-2nd-eve',
    sender: { id: 'avery-brooks', name: 'Avery Brooks', role: 'LPN' },
    body: '2nd Floor 2nd Shift still has the LPN NEED. I can stay late if coverage is confirmed.',
    createdAt: '2026-12-21T18:05:00.000Z',
  },
  {
    id: 'chat-12',
    threadId: 'dm-maya-chen',
    sender: { id: 'maya-chen', name: 'Maya Chen', role: 'RN' },
    body: 'Can you confirm House RN coverage for tomorrow night before I leave?',
    createdAt: '2026-12-21T18:22:00.000Z',
  },
  {
    id: 'chat-13',
    threadId: 'dm-dana-ruiz',
    sender: { id: 'dana-ruiz', name: 'Dana Ruiz', role: 'LPN' },
    body: 'I submitted PTO for Thursday 1st shift. Please let me know once it is reviewed.',
    createdAt: '2026-12-21T18:30:00.000Z',
  },
  {
    id: 'chat-14',
    threadId: 'dm-keisha-brown',
    sender: { id: 'keisha-brown', name: 'Keisha Brown', role: 'CNA' },
    body: 'I can pick up the unpaired 11A–3P aide half if the NEED is still open.',
    createdAt: '2026-12-21T18:36:00.000Z',
  },
  {
    id: 'chat-15',
    threadId: 'dm-casey-bloom',
    sender: { id: 'casey-bloom', name: 'Casey Bloom', role: 'Agency' },
    body: 'My agency portal confirmed me for 1st Floor 7P–11P. I will not double-book the LPN hole.',
    createdAt: '2026-12-21T18:41:00.000Z',
  },
]

export function ensureDateRoster(state: DemoState, date: string): DemoState {
  if (state.assignments.some((assignment) => assignment.date === date)) {
    if (state.censusByDate[date] === undefined) {
      return { ...state, censusByDate: { ...state.censusByDate, [date]: STARTING_CENSUS } }
    }
    return state
  }
  if (state.calendarMonth && date.startsWith(`${state.calendarMonth}-`) && state.censusByDate[date] !== undefined) {
    return state
  }
  assignmentSeq = state.assignments.length + 1000
  const cloned = rosterForDate(date).map((assignment, index) => ({
    ...assignment,
    id: `asg-ensure-${date}-${index}`,
  }))
  return {
    ...state,
    assignments: [...state.assignments, ...cloned],
    censusByDate: { ...state.censusByDate, [date]: state.censusByDate[date] ?? STARTING_CENSUS },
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
    if (parsed.assignments.some((assignment) => !assignment.zone)) {
      return createSeedState()
    }
    const coverage = defaultCoverageState()
    return {
      ...parsed,
      extraHours: parsed.extraHours ?? [],
      urgentNeeds: parsed.urgentNeeds ?? coverage.urgentNeeds,
      agencyPosts: parsed.agencyPosts ?? coverage.agencyPosts,
      buffersByShift: parsed.buffersByShift ?? coverage.buffersByShift,
      syncLog: parsed.syncLog ?? coverage.syncLog,
      shiftRequests: parsed.shiftRequests ?? SEEDED_SHIFT_REQUESTS.map((item) => ({ ...item })),
      ptoRequests: parsed.ptoRequests ?? SEEDED_PTO_REQUESTS.map((item) => ({ ...item })),
    }
  } catch {
    return createSeedState()
  }
}

export function saveDemoState(state: DemoState): void {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state))
}

export function clearDemoState(): void {
  localStorage.removeItem(DEMO_STORAGE_KEY)
  localStorage.removeItem(CHAT_STORAGE_KEY)
  localStorage.removeItem(CHAT_SEEN_KEY)
  localStorage.removeItem('bse-demo-announcements-v1')
  localStorage.removeItem('bse-demo-email-alerts-v1')
  localStorage.removeItem('bse-demo-email-log-v1')
  localStorage.removeItem('bse-demo-email-sends-v1')
  localStorage.removeItem('bse-join-codes-v1')
}

export function loadChatMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY)
    if (!raw) return SEEDED_CHAT.map((item) => ({ ...item, sender: { ...item.sender } }))
    const parsed = JSON.parse(raw) as Array<Partial<ChatMessage>>
    if (!Array.isArray(parsed) || parsed.length === 0) return SEEDED_CHAT.map((item) => ({ ...item, sender: { ...item.sender } }))
    const normalized = parsed.map((item) => normalizeChatMessage(item)).filter((item): item is ChatMessage => Boolean(item))
    return normalized.length ? normalized : SEEDED_CHAT.map((item) => ({ ...item, sender: { ...item.sender } }))
  } catch {
    return SEEDED_CHAT.map((item) => ({ ...item, sender: { ...item.sender } }))
  }
}

export function loadSeenChatIds(): string[] {
  try {
    const raw = localStorage.getItem(CHAT_SEEN_KEY)
    if (!raw) return SEEDED_CHAT.slice(0, 6).map((item) => item.id)
    const parsed = JSON.parse(raw) as string[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveSeenChatIds(ids: string[]): void {
  localStorage.setItem(CHAT_SEEN_KEY, JSON.stringify(ids))
}

export function saveChatMessages(messages: ChatMessage[]): void {
  localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages))
}
