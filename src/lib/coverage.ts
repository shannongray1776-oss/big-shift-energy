import { fillZoneForNeed, kindForTag, windowLabel } from './staffing'
import type {
  AgencyName,
  AgencyPost,
  AgencySyncEvent,
  Assignment,
  CoverageTag,
  DemoState,
  NeedSlot,
  Role,
  ShiftBufferConfig,
  ShiftId,
  UrgentNeed,
} from './types'

export const AGENCIES: AgencyName[] = ['AllShifts', 'Eshyft']

const AGENCY_PORTAL_LABELS: Record<AgencyName, string> = {
  AllShifts: 'Agency portal 1',
  Eshyft: 'Agency portal 2',
}

export function agencyPortalLabel(agency: string): string {
  if (agency === 'AllShifts' || agency === 'Eshyft') return AGENCY_PORTAL_LABELS[agency]
  return agency
}

export function agencyPortalList(agencies: readonly string[]): string {
  return agencies.map(agencyPortalLabel).join(' + ')
}

export const DEFAULT_BUFFERS: Record<ShiftId, ShiftBufferConfig> = {
  '1': { enabled: true, lpn: 1, cna: 2 },
  '2': { enabled: true, lpn: 1, cna: 2 },
  '3': { enabled: true, lpn: 1, cna: 2 },
}

export const INTERNAL_PICKUP_POOL: { name: string; tag: CoverageTag }[] = [
  { name: 'Rowan Blake', tag: 'Float' },
  { name: 'Paloma Reyes', tag: 'Float' },
  { name: 'Gideon Frost', tag: 'PRN' },
  { name: 'Nia Okeke', tag: 'PRN' },
  { name: 'Hugo Lang', tag: 'PRN' },
]

export const AGENCY_PICKUP_POOL: Record<AgencyName, string[]> = {
  AllShifts: ['Maren Vogel', 'Soren Hale', 'Ivy Calder'],
  Eshyft: ['Elliot Shaw', 'Amara Whitfield', 'Jonah Ellis'],
}

export function defaultCoverageState(): Pick<
  DemoState,
  'urgentNeeds' | 'agencyPosts' | 'buffersByShift' | 'syncLog'
> {
  return {
    urgentNeeds: [],
    agencyPosts: [],
    buffersByShift: {
      '1': { ...DEFAULT_BUFFERS['1'] },
      '2': { ...DEFAULT_BUFFERS['2'] },
      '3': { ...DEFAULT_BUFFERS['3'] },
    },
    syncLog: [
      {
        id: 'sync-seed-1',
        at: '2026-12-21T13:00:00.000Z',
        kind: 'sync',
        message: 'Hourly agency portal sync ready. Standing buffers default to +1 LPN and +2 CNAs per shift.',
      },
    ],
  }
}

export function slotKey(input: {
  date: string
  shift: ShiftId
  role: Role
  zone: string
  window: string
}): string {
  return `${input.date}|${input.shift}|${input.role}|${input.zone}|${input.window}`
}

export function stampNow(): string {
  return new Date().toISOString()
}

export function stampForDate(isoDate: string): string {
  const now = new Date()
  const [year, month, day] = isoDate.split('-').map(Number)
  const minutes = 14 * 60 + (now.getUTCMinutes() % 45)
  return new Date(
    Date.UTC(year, month - 1, day, Math.floor(minutes / 60), minutes % 60, now.getUTCSeconds()),
  ).toISOString()
}

export function makeSyncEvent(
  kind: AgencySyncEvent['kind'],
  message: string,
  agency?: AgencyName,
  at = stampNow(),
): AgencySyncEvent {
  return {
    id: `sync-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    at,
    kind,
    agency,
    message,
  }
}

export function assignmentFromNeed(
  slot: NeedSlot,
  assignments: Assignment[],
  person: { name: string; tag: CoverageTag },
  idPrefix: string,
): Assignment {
  const zone = fillZoneForNeed(slot, assignments)
  return {
    id: `${idPrefix}-${Date.now()}`,
    name: person.name.trim(),
    role: slot.role,
    zone: slot.role === 'RN' ? 'House' : zone,
    shift: slot.shift,
    date: slot.date,
    length: slot.window === 'full' ? 1 : 0.5,
    window: slot.window,
    kind: kindForTag(person.tag),
    tag: person.tag,
    calledOff: false,
    ncns: false,
    canceled: false,
  }
}

export function assignmentFromPost(
  post: AgencyPost,
  personName: string,
): Assignment {
  return {
    id: `asg-agency-${Date.now()}`,
    name: personName,
    role: post.role,
    zone: post.role === 'RN' ? 'House' : post.zone,
    shift: post.shift,
    date: post.date,
    length: post.window === 'full' ? 1 : 0.5,
    window: post.window,
    kind: 'agency',
    tag: 'Agency',
    calledOff: false,
    ncns: false,
    canceled: false,
  }
}

export function urgentFromNeed(slot: NeedSlot, message?: string): UrgentNeed {
  return {
    id: `urgent-${Date.now()}`,
    date: slot.date,
    shift: slot.shift,
    role: slot.role,
    zone: slot.zone,
    window: slot.window,
    timeLabel: slot.timeLabel,
    hours: slot.hours,
    needId: slot.id,
    message:
      message?.trim() ||
      `URGENT NEED · ${slot.role} · ${slot.zone} · ${slot.timeLabel}. Internal staff can pick up this open shift.`,
    createdAt: stampNow(),
    status: 'open',
  }
}

export function postsFromNeed(
  slot: NeedSlot,
  agencies: AgencyName[],
  postedAt = stampNow(),
): AgencyPost[] {
  return agencies.map((agency) => ({
    id: `post-${agency}-${slot.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    agency,
    date: slot.date,
    shift: slot.shift,
    role: slot.role,
    zone: slot.zone,
    window: slot.window,
    timeLabel: slot.timeLabel,
    hours: slot.hours,
    needId: slot.id,
    buffer: false,
    status: 'open' as const,
    postedAt,
  }))
}

export function bufferPostsForShift(
  date: string,
  shift: ShiftId,
  buffer: ShiftBufferConfig,
  agencies: AgencyName[],
  postedAt = stampNow(),
): AgencyPost[] {
  if (!buffer.enabled) return []
  const posts: AgencyPost[] = []
  const windows: { role: Role; count: number }[] = [
    { role: 'LPN', count: buffer.lpn },
    { role: 'CNA', count: buffer.cna },
  ]
  for (const agency of agencies) {
    for (const item of windows) {
      for (let index = 0; index < item.count; index += 1) {
        posts.push({
          id: `post-buffer-${agency}-${date}-${shift}-${item.role}-${index}-${Date.now()}`,
          agency,
          date,
          shift,
          role: item.role,
          zone: item.role === 'LPN' || item.role === 'CNA' ? '1st Floor' : 'House',
          window: 'full',
          timeLabel: windowLabel(shift, 'full'),
          hours: 8,
          needId: `buffer-${date}-${shift}-${item.role}-${index}`,
          buffer: true,
          status: 'open',
          postedAt,
        })
      }
    }
  }
  return posts
}

export function cancelDuplicatePosts(
  posts: AgencyPost[],
  filled: { date: string; shift: ShiftId; role: Role; zone: string; window: string; needId?: string },
  reason: string,
  exceptId?: string,
): { posts: AgencyPost[]; canceled: AgencyPost[] } {
  const canceled: AgencyPost[] = []
  const next = posts.map((post) => {
    if (post.status !== 'open') return post
    if (exceptId && post.id === exceptId) return post
    const sameNeed = Boolean(filled.needId && post.needId && post.needId === filled.needId)
    const sameSlot = !post.buffer && slotKey(post) === slotKey(filled)
    if (!sameNeed && !sameSlot) return post
    const updated = { ...post, status: 'canceled' as const, canceledReason: reason }
    canceled.push(updated)
    return updated
  })
  return { posts: next, canceled }
}

export function closeUrgentForSlot(
  alerts: UrgentNeed[],
  filled: { date: string; shift: ShiftId; role: Role; zone: string; window: string; needId?: string },
  filledBy: string,
): UrgentNeed[] {
  return alerts.map((alert) => {
    if (alert.status !== 'open') return alert
    const sameNeed = Boolean(filled.needId && alert.needId && alert.needId === filled.needId)
    const sameSlot = slotKey(alert) === slotKey(filled)
    if (!sameNeed && !sameSlot) return alert
    return { ...alert, status: 'filled', filledBy }
  })
}

export function openNeedStillPresent(slot: NeedSlot | UrgentNeed | AgencyPost, needs: NeedSlot[]): boolean {
  return needs.some((need) => {
    if ('needId' in slot && slot.needId && slot.needId === need.id) return true
    return slotKey(need) === slotKey(slot)
  })
}
