import { isOffDuty } from './staffing'
import type { Assignment, DemoState, PtoKind, PtoRequest, Role, ShiftId, Zone } from './types'

export const PTO_KINDS: PtoKind[] = ['PTO', 'Unpaid Time Off']

export const SEEDED_PTO_REQUESTS: PtoRequest[] = [
  {
    id: 'pto-pending-1',
    kind: 'PTO',
    status: 'pending',
    staffName: 'Dana Ruiz',
    role: 'LPN',
    startDate: '2026-12-24',
    endDate: '2026-12-24',
    shift: '1',
    zone: '1st Floor',
    note: 'Family appointment. Requesting paid time off for 1st shift.',
  },
  {
    id: 'pto-pending-2',
    kind: 'Unpaid Time Off',
    status: 'pending',
    staffName: 'Tasha Nguyen',
    role: 'CNA',
    startDate: '2026-12-26',
    endDate: '2026-12-26',
    shift: '1',
    zone: '1st Floor',
    note: 'Requesting unpaid time off for Saturday 1st shift.',
  },
  {
    id: 'pto-approved-1',
    kind: 'PTO',
    status: 'approved',
    staffName: 'Keisha Brown',
    role: 'CNA',
    startDate: '2026-12-21',
    endDate: '2026-12-21',
    shift: '1',
    zone: '1st Floor',
    note: 'Approved paid time off. Print the HR form for the personnel file.',
  },
]

export function pendingPtoRequests(requests: PtoRequest[] | undefined): PtoRequest[] {
  return (requests ?? []).filter((item) => item.status === 'pending')
}

export function datesInRange(startDate: string, endDate: string): string[] {
  const start = startDate <= endDate ? startDate : endDate
  const end = startDate <= endDate ? endDate : startDate
  const dates: string[] = []
  const cursor = new Date(`${start}T00:00:00Z`)
  const last = new Date(`${end}T00:00:00Z`)
  while (cursor.getTime() <= last.getTime()) {
    dates.push(cursor.toISOString().slice(0, 10))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return dates
}

export function ptoDateLabel(request: PtoRequest): string {
  if (request.startDate === request.endDate) return request.startDate
  return `${request.startDate} – ${request.endDate}`
}

function namesMatch(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase()
}

export function markAssignmentsForPto(assignments: Assignment[], request: PtoRequest): Assignment[] {
  const dates = new Set(datesInRange(request.startDate, request.endDate))
  return assignments.map((assignment) => {
    const samePerson = request.staffId && assignment.staffId
      ? assignment.staffId === request.staffId
      : namesMatch(assignment.name, request.staffName)
    if (!samePerson) return assignment
    if (!dates.has(assignment.date)) return assignment
    if (assignment.shift !== request.shift) return assignment
    if (assignment.kind === 'agency') return assignment
    if (isOffDuty(assignment) && !assignment.pto) return assignment
    return {
      ...assignment,
      pto: true,
      ptoKind: request.kind,
    }
  })
}

export function applyApprovedPto(state: DemoState, request: PtoRequest): DemoState {
  return {
    ...state,
    assignments: markAssignmentsForPto(state.assignments, request),
    ptoRequests: state.ptoRequests.map((item) =>
      item.id === request.id ? { ...item, status: 'approved' as const, decisionNote: request.decisionNote ?? item.decisionNote } : item,
    ),
  }
}

export function declinePtoRequest(state: DemoState, requestId: string): DemoState {
  return {
    ...state,
    ptoRequests: state.ptoRequests.map((item) =>
      item.id === requestId ? { ...item, status: 'declined' as const } : item,
    ),
  }
}

export function createPtoRequest(input: {
  kind: PtoKind
  staffName: string
  role: Role
  startDate: string
  endDate: string
  shift: ShiftId
  zone: Zone
  note: string
}): PtoRequest {
  return {
    id: `pto-live-${Date.now()}`,
    kind: input.kind,
    status: 'pending',
    staffName: input.staffName.trim(),
    role: input.role,
    startDate: input.startDate,
    endDate: input.endDate || input.startDate,
    shift: input.shift,
    zone: input.role === 'RN' ? 'House' : input.zone,
    note: input.note.trim(),
  }
}

export function applySeededApprovedPto(assignments: Assignment[], requests: PtoRequest[]): Assignment[] {
  let next = assignments
  for (const request of requests.filter((item) => item.status === 'approved')) {
    next = markAssignmentsForPto(next, request)
  }
  return next
}
