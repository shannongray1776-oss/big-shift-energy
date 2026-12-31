import { evaluatePaShift } from './paRatios'
import {
  FLOORS,
  NIGHT_LPN_HOUR_MINIMUM,
  activeAssignments,
  buildShiftBoard,
  countStaff,
  hoursForRole,
} from './staffing'
import type { Assignment, NeedSlot, Role, ShiftBoard, ShiftId } from './types'

export interface CustomMinimums {
  houseRn?: number
  lpn?: Partial<Record<ShiftId, number>>
  cna?: Partial<Record<ShiftId, number>>
  nightLpnHours?: number
  ppd?: number
}

export interface FacilityRules {
  rulesMode: 'pa' | 'custom'
  customMinimums?: CustomMinimums
}

function roleShort(assignments: Assignment[], date: string, shift: ShiftId, census: number, role: Role, rules: FacilityRules): boolean {
  if (rules.rulesMode !== 'custom') {
    const pa = evaluatePaShift(assignments, date, shift, census)
    if (shift === '3' && role === 'LPN') return !pa.nightLpn?.met || pa.short.LPN > 1e-9
    return pa.short[role] > 1e-9
  }
  const staffed = countStaff(activeAssignments(assignments, date, shift))
  if (role === 'RN') return staffed.RN + 1e-9 < (rules.customMinimums?.houseRn ?? 1)
  if (role === 'LPN') {
    const need = rules.customMinimums?.lpn?.[shift] ?? (shift === '3' ? 2 : 4)
    const hoursOk =
      shift !== '3' ||
      hoursForRole(activeAssignments(assignments, date, '3').filter((person) => person.role === 'LPN'), 'LPN') + 1e-9 >=
        (rules.customMinimums?.nightLpnHours ?? NIGHT_LPN_HOUR_MINIMUM)
    return staffed.LPN + 1e-9 < need || !hoursOk
  }
  const need = rules.customMinimums?.cna?.[shift] ?? (shift === '3' ? 4 : 8)
  return staffed.CNA + 1e-9 < need
}

function stripRoleNeeds(board: ShiftBoard, role: Role): ShiftBoard {
  const strip = (rows: ShiftBoard['house']['roles'][number]['rows']) => rows.filter((row) => row.kind !== 'need' || row.need?.role !== role)
  return {
    ...board,
    house: {
      ...board.house,
      roles: board.house.roles.map((block) => (block.role === role ? { ...block, rows: strip(block.rows) } : block)),
    },
    floors: board.floors.map((floor) => ({
      ...floor,
      roles: floor.roles.map((block) => (block.role === role ? { ...block, rows: strip(block.rows) } : block)),
    })),
    needs: board.needs.filter((need) => need.role !== role),
  }
}

function addDeficitNeed(board: ShiftBoard, date: string, shift: ShiftId, role: Role, census: number, assignments: Assignment[], rules: FacilityRules): ShiftBoard {
  const required =
    rules.rulesMode === 'custom'
      ? role === 'RN'
        ? (rules.customMinimums?.houseRn ?? 1)
        : role === 'LPN'
          ? (rules.customMinimums?.lpn?.[shift] ?? (shift === '3' ? 2 : 4))
          : (rules.customMinimums?.cna?.[shift] ?? (shift === '3' ? 4 : 8))
      : evaluatePaShift(assignments, date, shift, census).required[role]
  const staffed = countStaff(activeAssignments(assignments, date, shift))[role]
  const generated = board.needs.filter((need) => need.role === role).reduce((sum, need) => sum + (need.window === 'full' ? 1 : 0.5), 0)
  let remaining = Math.max(0, required - staffed - generated)
  if (remaining <= 0.001) return board
  const extra: NeedSlot[] = []
  let index = 0
  while (remaining > 0.001) {
    const full = remaining + 1e-9 >= 1
    extra.push({
      id: `shift-ratio-${shift}-${role}-${index}`,
      zone: role === 'RN' ? 'House' : '1st Floor',
      role,
      shift,
      date,
      window: full ? 'full' : 'early',
      hours: full ? 7.5 : 4,
      timeLabel: full ? 'Full shift' : 'First half',
      reason: 'minimum',
      detail: `NEED ${role} · census ratio`,
    })
    remaining -= full ? 1 : 0.5
    index += 1
  }
  return { ...board, needs: [...board.needs, ...extra] }
}

export function applyLiveNeedPolicy(
  assignments: Assignment[],
  date: string,
  census: number,
  rules: FacilityRules,
  filter: 'all' | '1st Floor' | '2nd Floor' = 'all',
): ShiftBoard[] {
  return (['1', '2', '3'] as ShiftId[]).map((shift) => {
    let board = buildShiftBoard(assignments, date, shift, filter)
    for (const role of ['RN', 'LPN', 'CNA'] as Role[]) {
      if (!roleShort(assignments, date, shift, census, role, rules)) {
        board = stripRoleNeeds(board, role)
      } else {
        board = addDeficitNeed(board, date, shift, role, census, assignments, rules)
      }
    }
    if (filter !== 'all') {
      board = { ...board, floors: board.floors.filter((floor) => floor.zone === filter || FLOORS.includes(floor.zone as '1st Floor')) }
    }
    return board
  })
}
