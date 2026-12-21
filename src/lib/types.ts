export type Role = 'RN' | 'LPN' | 'CNA'
export type Floor = '1st Floor' | '2nd Floor'
export type ShiftId = '1' | '2' | '3'
export type StaffKind = 'regular' | 'agency'
export type ShiftLength = 1 | 0.5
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

export interface LeadRequest {
  id: string
  name: string
  role: string
  facilityName: string
  bedCount: string
  contact: string
  createdAt: string
}
