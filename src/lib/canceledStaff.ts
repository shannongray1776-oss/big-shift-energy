import type { Assignment } from './types'

export const CANCELED_BADGE = 'CANCELED'
export const UNDO_CANCEL_LABEL = 'Undo Cancel'

export function isCanceledAssignment(person: Pick<Assignment, 'canceled'> | null | undefined): boolean {
  return Boolean(person?.canceled)
}

export function canceledRowClass(person: Pick<Assignment, 'canceled'> | null | undefined): string {
  return isCanceledAssignment(person) ? ' is-canceled' : ''
}

export function canceledBadgeLabel(person: Pick<Assignment, 'canceled'> | null | undefined): string | null {
  return isCanceledAssignment(person) ? CANCELED_BADGE : null
}

export function restoreActionLabel(person: Assignment): string {
  if (person.canceled) return UNDO_CANCEL_LABEL
  if (person.ncns) return 'Undo NCNS'
  if (person.calledOff) return 'Undo Call-Off'
  return 'Restore'
}
