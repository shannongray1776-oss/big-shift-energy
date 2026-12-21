export type Role = 'RN' | 'LPN' | 'CNA'
export type Floor = '1st Floor' | '2nd Floor'
export type ShiftId = '1' | '2' | '3'
export type StaffKind = 'regular' | 'agency'
export type ShiftLength = 1 | 0.5
export type ShiftWindow = 'full' | 'early' | 'late'
export type CoverageTag = 'Regular' | 'Float' | 'PRN' | 'Agency'
export type ViewerRole = 'admin' | 'supervisor'
export type DemoTab = 'board' | 'calloffs'
export type CensusScope = 'day' | 'following'

export interface Assignment {
  id: string
  name: string
  role: Role
  floor: Floor
  shift: ShiftId
  date: string
  length: ShiftLength
  kind: StaffKind
  calledOff: boolean
  /** Which part of the shift this person is covering. Full shifts omit it. */
  window?: ShiftWindow
  /** DON canceled the shift. Distinct from a call-off: still visible, not in the tracker. */
  canceled?: boolean
  tag?: CoverageTag
}

export interface CallOffRecord {
  id: string
  name: string
  role: Role
  date: string
  shift: ShiftId
  floor: Floor
  source: 'history' | 'live'
}

export interface DemoState {
  assignments: Assignment[]
  callOffs: CallOffRecord[]
  censusByDate: Record<string, number>
  /** When set, the demo date control is this month's calendar (YYYY-MM). */
  calendarMonth?: string
  scheduleLabel?: string
}

export interface NeedSlot {
  id: string
  floor: Floor
  role: Role
  shift: ShiftId
  date: string
  window: ShiftWindow
  hours: number
  timeLabel: string
  /** Set when this hole is the open half directly under an unpaired teammate. */
  pairedAssignmentId?: string
}

export interface NeedSummary {
  role: Role
  window: ShiftWindow
  timeLabel: string
  count: number
}

export interface UnitSheetRow {
  key: string
  kind: 'staff' | 'need'
  assignment?: Assignment
  need?: NeedSlot
  timeLabel: string
  hours: number
  paired: boolean
}

export interface UnitRoleSheet {
  role: Role
  scheduled: number
  required: number
  rows: UnitSheetRow[]
  summaries: NeedSummary[]
}

export interface UnitSheet {
  floor: Floor
  census: number
  roles: UnitRoleSheet[]
  summaries: NeedSummary[]
}

export interface SampleDate {
  iso: string
  label: string
  weekday: string
}

export interface RoleCounts {
  RN: number
  LPN: number
  CNA: number
}

export interface HoursSplit {
  regular: number
  agency: number
}

export interface ShiftHoursRow {
  role: Role
  byShift: Record<ShiftId, HoursSplit>
  total: HoursSplit
}

export interface FloorCoverage {
  floor: Floor
  census: number
  scheduled: RoleCounts
  required: RoleCounts
  need: RoleCounts
}

export interface DayMetrics {
  census: number
  totalHours: number
  rnHours: number
  licensedHours: number
  ppd: number
  rnPpd: number
  licensedPpd: number
  regularHours: number
  agencyHours: number
  floors: FloorCoverage[]
  hoursTable: ShiftHoursRow[]
  meetsPpd: boolean
  meetsRnPpd: boolean
}

export interface GroupedCallOff {
  key: string
  displayName: string
  role: Role
  count: number
  variants: string[]
  records: CallOffRecord[]
}