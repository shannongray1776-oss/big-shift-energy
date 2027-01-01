import { datesInMonth, nextMonthKey } from './masterSchedule'
import { datesForRotationMonth, weekIndexForDate, type MasterRotation, type RotationDay } from './masterRotation'
import type { Assignment, PtoRequest, Role, ShiftId, ShiftRequest } from './types'

export interface RotationPreview {
  staffName: string
  added: Assignment[]
  removed: Assignment[]
  keptPickups: Assignment[]
  ptoSkipped: string[]
  review: Assignment[]
}

function approvedPtoDates(requests: PtoRequest[], staffName: string): Set<string> {
  const dates = new Set<string>()
  for (const request of requests) {
    if (request.status !== 'approved') continue
    if (request.staffName.trim().toLowerCase() !== staffName.trim().toLowerCase()) continue
    const start = request.startDate <= request.endDate ? request.startDate : request.endDate
    const end = request.startDate <= request.endDate ? request.endDate : request.startDate
    const cursor = new Date(`${start}T00:00:00Z`)
    const last = new Date(`${end}T00:00:00Z`)
    while (cursor.getTime() <= last.getTime()) {
      dates.add(cursor.toISOString().slice(0, 10))
      cursor.setUTCDate(cursor.getUTCDate() + 1)
    }
  }
  return dates
}

function shiftFromTimeRange(timeRange: string): ShiftId {
  const start = timeRange.toUpperCase()
  if (start.startsWith('10P') || start.startsWith('11P') || start.startsWith('6P')) return '3'
  if (start.startsWith('2P') || start.startsWith('3P')) return '2'
  return '1'
}

function rotationDayForDate(rotation: MasterRotation, date: string, week1Sunday: string): RotationDay | undefined {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay()
  const week = weekIndexForDate(date, week1Sunday)
  const pattern = week === 1 ? rotation.week1 : rotation.week2
  return pattern.find((item) => item.weekday === weekday)
}

function isPickup(assignment: Assignment, requests: ShiftRequest[]): boolean {
  return requests.some(
    (request) =>
      request.status === 'approved' &&
      request.staffName.trim().toLowerCase() === assignment.name.trim().toLowerCase() &&
      request.date === assignment.date,
  )
}

export function previewRotationApply(input: {
  rotation: MasterRotation
  assignments: Assignment[]
  ptoRequests: PtoRequest[]
  shiftRequests: ShiftRequest[]
  month: string
  today: string
  week1Sunday: string
}): RotationPreview {
  const months = [input.month, nextMonthKey(input.month)]
  const pto = approvedPtoDates(input.ptoRequests, input.rotation.staffName)
  const added: Assignment[] = []
  const removed: Assignment[] = []
  const keptPickups: Assignment[] = []
  const review: Assignment[] = []
  const ptoSkipped: string[] = []

  for (const month of months) {
    const workDates = new Set(datesForRotationMonth(input.rotation, month, input.week1Sunday))
    for (const date of datesInMonth(month)) {
      if (date < input.today) continue
      if (pto.has(date)) {
        if (workDates.has(date)) ptoSkipped.push(date)
        continue
      }
      const dayRows = input.assignments.filter(
        (item) => item.date === date && item.name.trim().toLowerCase() === input.rotation.staffName.trim().toLowerCase(),
      )
      if (workDates.has(date) && !dayRows.some((item) => !item.pto && !item.canceled)) {
        const day = rotationDayForDate(input.rotation, date, input.week1Sunday)
        const role = (['RN', 'LPN', 'CNA'].includes(input.rotation.role) ? input.rotation.role : 'CNA') as Role
        added.push({
          id: `rot-${input.rotation.staffName}-${date}`,
          name: input.rotation.staffName,
          role,
          zone: role === 'RN' ? 'House' : '1st Floor',
          shift: shiftFromTimeRange(day?.timeRange ?? '6A-2P'),
          date,
          length: 1,
          kind: 'regular',
          calledOff: false,
          hours: day?.hours ?? 7.5,
        })
      }
      for (const row of dayRows) {
        if (row.kind === 'agency' || row.calledOff || row.ncns || row.canceled || row.pto) continue
        if (workDates.has(date)) continue
        if (isPickup(row, input.shiftRequests)) {
          keptPickups.push(row)
          continue
        }
        removed.push(row)
      }
    }
  }

  return { staffName: input.rotation.staffName, added, removed, keptPickups, ptoSkipped, review }
}

export function applyRotationPreview(assignments: Assignment[], preview: RotationPreview): Assignment[] {
  const removeIds = new Set(preview.removed.map((item) => item.id))
  return [...assignments.filter((item) => !removeIds.has(item.id)), ...preview.added]
}
