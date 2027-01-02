export type MatchRole = 'RN' | 'LPN' | 'CNA'
export type MatchShift = '1' | '2' | '3'

export interface MatchAssignment {
  id: string
  name: string
  role: string
  zone: string
  shift: string
  date: string
  length: number
  kind: string
  calledOff?: boolean
  ncns?: boolean
  canceled?: boolean
  pto?: boolean
  hours?: number | null
  agencyName?: string | null
}

export interface MatchNeed {
  date: string
  shift: MatchShift
  role: MatchRole
  zone: string
}

export interface ParsedMatchInput {
  type: 'confirmation' | 'cancellation' | 'other'
  workerName: string | null
  credential: MatchRole | null
  date: string | null
  shift: MatchShift | null
  unit: string | null
}

function isoDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return String(value).slice(0, 10)
}

export function isActive(assignment: MatchAssignment): boolean {
  return !assignment.calledOff && !assignment.canceled && !assignment.ncns && !assignment.pto
}

function countRole(assignments: MatchAssignment[], date: string, shift: string, role: string, zone?: string): number {
  return assignments
    .filter((item) => isActive(item) && isoDate(item.date) === date && item.shift === shift && item.role === role)
    .filter((item) => (zone ? item.zone === zone : true))
    .reduce((sum, item) => sum + (Number(item.length) === 0.5 ? 0.5 : 1), 0)
}

function nightLpnHours(assignments: MatchAssignment[], date: string): number {
  return assignments
    .filter((item) => isActive(item) && isoDate(item.date) === date && item.shift === '3' && item.role === 'LPN')
    .reduce((sum, item) => sum + (item.hours != null ? Number(item.hours) : (Number(item.length) === 0.5 ? 4 : 8)), 0)
}

export function openNeedForSlot(
  assignments: MatchAssignment[],
  slot: { date: string; shift: MatchShift; role: MatchRole; zone: string },
): boolean {
  if (slot.role === 'RN') return countRole(assignments, slot.date, slot.shift, 'RN') < 1
  if (slot.role === 'LPN') {
    const unitNeed = slot.shift === '3' ? 1 : 2
    const unitShort = countRole(assignments, slot.date, slot.shift, 'LPN', slot.zone) < unitNeed
    if (slot.shift === '3') return unitShort || nightLpnHours(assignments, slot.date) + 1e-9 < 17
    return unitShort
  }
  const unitNeed = slot.shift === '3' ? 2 : 4
  return countRole(assignments, slot.date, slot.shift, 'CNA', slot.zone) < unitNeed
}

export function namesLikelySame(left: string, right: string): boolean {
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z\s]/g, '').replace(/\s+/g, ' ').trim()
  return normalize(left) === normalize(right)
}

export function matchConfirmation(
  parsed: ParsedMatchInput,
  assignments: MatchAssignment[],
): { matchedNeed: boolean; matchedAssignmentId: string | null; zone: string | null } {
  if (!parsed.date || !parsed.shift || !parsed.credential) {
    return { matchedNeed: false, matchedAssignmentId: null, zone: parsed.unit }
  }
  const zone = parsed.credential === 'RN' ? 'House' : parsed.unit || '1st Floor'
  if (parsed.type === 'cancellation') {
    const found = assignments.find(
      (item) =>
        isActive(item) &&
        isoDate(item.date) === parsed.date &&
        item.shift === parsed.shift &&
        item.role === parsed.credential &&
        (parsed.credential === 'RN' || item.zone === zone) &&
        item.kind === 'agency' &&
        (!parsed.workerName || namesLikelySame(item.name, parsed.workerName)),
    )
    return { matchedNeed: false, matchedAssignmentId: found?.id ?? null, zone }
  }
  return {
    matchedNeed: openNeedForSlot(assignments, {
      date: parsed.date,
      shift: parsed.shift,
      role: parsed.credential,
      zone,
    }),
    matchedAssignmentId: null,
    zone,
  }
}

export function assignmentFromConfirmation(input: {
  id: string
  workerName: string
  credential: MatchRole
  date: string
  shift: MatchShift
  unit: string
  agencyName?: string | null
  window?: string | null
}): MatchAssignment & { tag: string; window?: string } {
  const half = input.window === 'early' || input.window === 'late'
  return {
    id: input.id,
    name: input.workerName,
    role: input.credential,
    zone: input.credential === 'RN' ? 'House' : input.unit,
    shift: input.shift,
    date: input.date,
    length: half ? 0.5 : 1,
    kind: 'agency',
    tag: 'Agency',
    hours: half ? 4 : 7.5,
    agencyName: input.agencyName ?? null,
    window: half ? input.window ?? undefined : 'full',
  }
}

export function wouldDropBelowMinimum(
  assignments: MatchAssignment[],
  assignmentId: string,
): boolean {
  const target = assignments.find((item) => item.id === assignmentId)
  if (!target) return false
  const remaining = assignments.map((item) => (item.id === assignmentId ? { ...item, canceled: true } : item))
  return openNeedForSlot(remaining, {
    date: isoDate(target.date),
    shift: (target.shift as MatchShift) || '1',
    role: (target.role as MatchRole) || 'CNA',
    zone: target.zone,
  })
}
