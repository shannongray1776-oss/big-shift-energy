import { agencyPortalLabel, assignmentFromNeed, cancelDuplicatePosts, closeUrgentForSlot, makeSyncEvent, stampForDate } from './coverage'
import { isOffDuty } from './staffing'
import type { Assignment, CoverageTag, DemoState, NeedSlot, ShiftRequest } from './types'

export const SEEDED_SHIFT_REQUESTS: ShiftRequest[] = [
  {
    id: 'req-pickup-1',
    kind: 'pickup',
    status: 'pending',
    staffName: 'Rowan Blake',
    role: 'LPN',
    date: '2026-12-21',
    shift: '2',
    zone: '2nd Floor',
    window: 'full',
    timeLabel: '3P–11P',
    tag: 'Float',
    note: 'Can cover the open 2nd Floor LPN hole on 2nd shift.',
  },
  {
    id: 'req-swap-1',
    kind: 'swap',
    status: 'pending',
    staffName: 'Theo Marsh',
    role: 'CNA',
    date: '2026-12-21',
    shift: '2',
    zone: '1st Floor',
    window: 'late',
    timeLabel: '7P–11P',
    fromShift: '2',
    fromZone: '2nd Floor',
    tag: 'Regular',
    note: 'Asks to swap from 2nd Floor 3P–7P onto 1st Floor 7P–11P.',
  },
  {
    id: 'req-extra-1',
    kind: 'extra',
    status: 'pending',
    staffName: 'Gideon Frost',
    role: 'CNA',
    date: '2026-12-21',
    shift: '3',
    zone: '1st Floor',
    window: 'full',
    timeLabel: '11P–7A',
    tag: 'PRN',
    note: 'Offering an extra night aide shift on 1st Floor.',
  },
  {
    id: 'req-pickup-2',
    kind: 'pickup',
    status: 'pending',
    staffName: 'Nia Okeke',
    role: 'LPN',
    date: '2026-12-21',
    shift: '3',
    zone: '1st Floor',
    window: 'early',
    timeLabel: '11P–3A',
    tag: 'PRN',
    note: 'Can add a night LPN half-shift toward the 17-hour check.',
  },
]

export function pendingShiftRequests(requests: ShiftRequest[] | undefined): ShiftRequest[] {
  return (requests ?? []).filter((item) => item.status === 'pending')
}

export function requestKindLabel(kind: ShiftRequest['kind']): string {
  if (kind === 'pickup') return 'Shift pickup'
  if (kind === 'swap') return 'Shift swap'
  return 'Extra shift'
}

function matchingNeed(needs: NeedSlot[], request: ShiftRequest): NeedSlot | undefined {
  return (
    needs.find(
      (slot) =>
        slot.date === request.date &&
        slot.shift === request.shift &&
        slot.role === request.role &&
        (slot.zone === request.zone || slot.reason === 'night-lpn-hours') &&
        (slot.window === request.window || request.window === 'full' || slot.window === 'full'),
    ) ?? needs.find((slot) => slot.date === request.date && slot.shift === request.shift && slot.role === request.role)
  )
}

function assignmentFromRequest(request: ShiftRequest, assignments: Assignment[]): Assignment {
  const slot: NeedSlot = {
    id: request.id,
    zone: request.zone,
    role: request.role,
    shift: request.shift,
    date: request.date,
    window: request.window,
    hours: request.window === 'full' ? 8 : 4,
    timeLabel: request.timeLabel,
  }
  const tag: CoverageTag = request.tag ?? 'Regular'
  const assignment = assignmentFromNeed(slot, assignments, { name: request.staffName, tag }, 'asg-request')
  if (request.role !== 'RN' && request.zone !== 'House') {
    assignment.zone = request.zone
  }
  return assignment
}

export function applyApprovedRequest(state: DemoState, request: ShiftRequest, needs: NeedSlot[]): DemoState {
  const nextRequests = state.shiftRequests.map((item) =>
    item.id === request.id ? { ...item, status: 'approved' as const } : item,
  )

  if (request.kind === 'swap') {
    const person = state.assignments.find(
      (item) =>
        item.date === request.date &&
        item.name === request.staffName &&
        !isOffDuty(item),
    )
    if (!person) {
      const assignment = assignmentFromRequest(request, state.assignments)
      return { ...state, shiftRequests: nextRequests, assignments: [...state.assignments, assignment] }
    }
    return {
      ...state,
      shiftRequests: nextRequests,
      assignments: state.assignments.map((item) =>
        item.id === person.id
          ? {
              ...item,
              shift: request.shift,
              zone: request.role === 'RN' ? 'House' : request.zone,
              window: request.window,
              length: request.window === 'full' ? 1 : 0.5,
            }
          : item,
      ),
    }
  }

  const slot = matchingNeed(needs, request)
  const assignment = slot
    ? assignmentFromNeed(
        slot,
        state.assignments,
        { name: request.staffName, tag: request.tag ?? 'Regular' },
        'asg-request',
      )
    : assignmentFromRequest(request, state.assignments)
  if (!slot && request.role !== 'RN' && request.zone !== 'House') {
    assignment.zone = request.zone
  }

  const filled = slot ?? {
    date: request.date,
    shift: request.shift,
    role: request.role,
    zone: assignment.zone,
    window: request.window,
    needId: request.id,
  }
  const canceled = cancelDuplicatePosts(state.agencyPosts, filled, `${request.staffName} approved from shift requests`)
  const events = canceled.canceled.map((post) =>
    makeSyncEvent(
      'cancel',
      `${agencyPortalLabel(post.agency)} request canceled after internal approval.`,
      post.agency,
      stampForDate(request.date),
    ),
  )

  return {
    ...state,
    shiftRequests: nextRequests,
    assignments: [...state.assignments, assignment],
    agencyPosts: canceled.posts,
    urgentNeeds: closeUrgentForSlot(state.urgentNeeds, filled, request.staffName),
    syncLog: [...events, ...state.syncLog],
  }
}

export function declineShiftRequest(state: DemoState, requestId: string): DemoState {
  return {
    ...state,
    shiftRequests: state.shiftRequests.map((item) =>
      item.id === requestId ? { ...item, status: 'declined' as const } : item,
    ),
  }
}

export function requestHeadline(request: ShiftRequest): string {
  const unit = request.role === 'RN' ? 'House' : request.zone
  if (request.kind === 'swap') {
    return `${request.staffName} · swap to ${unit} · ${request.timeLabel}`
  }
  return `${request.staffName} · ${request.role} · ${unit} · ${request.timeLabel}`
}
