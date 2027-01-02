export type Role = 'RN' | 'LPN' | 'CNA'
export type Floor = '1st Floor' | '2nd Floor'
export type Zone = 'House' | Floor
export type ShiftId = '1' | '2' | '3'
export type StaffKind = 'regular' | 'agency'
export type ShiftLength = 1 | 0.5
export type ShiftWindow = 'full' | 'early' | 'late'
export type CoverageTag = 'Regular' | 'Float' | 'PRN' | 'Agency'
export type DemoTab =
  | 'board'
  | 'calendar'
  | 'dashboard'
  | 'calloffs'
  | 'myschedule'
  | 'openshifts'
  | 'chat'
  | 'pto'
  | 'accounts'
  | 'requests'
  | 'announcements'
  | 'review'
export type FloorFilter = 'all' | Floor
export type CensusScope = 'day' | 'following'
export type AbsenceKind = 'calloff' | 'ncns'
export type ExtraHourKind = 'regular' | 'agency' | 'facility'
export type ChatChannel = 'all-staffing' | 'shift-handoff' | 'call-offs-coverage'
export type ChatPersona = 'adon' | 'scheduler' | 'regional' | 'supervisor'
export type ChatCategory = 'facility' | 'position' | 'direct'
export type ChatRoleBadge = 'Admin' | 'RN' | 'LPN' | 'CNA' | 'Agency'
export type ChatFilter = 'all' | 'groups' | 'positions' | 'direct'
export type DemoView = 'admin' | 'supervisor' | 'inhouse' | 'agency'
export type PtoKind = 'PTO' | 'Unpaid Time Off'
export type PtoStatus = 'pending' | 'approved' | 'declined'
export type AgencyName = 'AllShifts' | 'Eshyft'
export type AgencyPostStatus = 'open' | 'filled' | 'canceled'
export type UrgentNeedStatus = 'open' | 'filled' | 'closed'
export type SyncEventKind = 'post' | 'pickup' | 'cancel' | 'sync' | 'buffer'
export type ShiftRequestKind = 'pickup' | 'swap' | 'extra'
export type ShiftRequestStatus = 'pending' | 'approved' | 'declined'

export interface Assignment {
  id: string
  name: string
  staffId?: string
  role: Role
  /** House for RNs; 1st Floor or 2nd Floor for LPNs and CNAs. */
  zone: Zone
  shift: ShiftId
  date: string
  length: ShiftLength
  kind: StaffKind
  calledOff: boolean
  /** No-call / no-show. Distinct from a call-off; still logged in the call-off log. */
  ncns?: boolean
  /** Which part of the shift this person is covering. Full shifts omit it. */
  window?: ShiftWindow
  /** DON canceled the shift. Distinct from a call-off: still visible, not in the call-off log. */
  canceled?: boolean
  /** Approved PTO or Unpaid Time Off. Off duty on the live board; not a call-off. */
  pto?: boolean
  ptoKind?: PtoKind
  tag?: CoverageTag
  /** Live buildings can store HP-style entered hours, including 7.5h full shifts. */
  hours?: number
  agencyName?: string
  customTag?: string
}

export interface CallOffRecord {
  id: string
  name: string
  staffId?: string
  role: Role
  date: string
  shift: ShiftId
  zone: Zone
  source: 'history' | 'live'
  kind?: AbsenceKind
  reason?: string
  hrNote?: string
  agencyName?: string
  hours?: number
}

export interface ExtraHoursEntry {
  id: string
  date: string
  kind: ExtraHourKind
  hours: number
  note?: string
}

export interface ChatAccount {
  id: string
  name: string
  role: ChatRoleBadge
}

export interface ChatThread {
  id: string
  category: ChatCategory
  name: string
  memberCount: number
  peer?: ChatAccount
}

export interface ChatMessage {
  id: string
  threadId: string
  channel?: ChatChannel
  persona?: ChatPersona
  sender: ChatAccount
  body: string
  createdAt: string
  shiftTag?: string
  attachment?: { name: string; mime: string; dataUrl: string }
}

export interface UrgentNeed {
  id: string
  date: string
  shift: ShiftId
  role: Role
  zone: Zone
  window: ShiftWindow
  timeLabel: string
  hours: number
  needId?: string
  message: string
  createdAt: string
  status: UrgentNeedStatus
  filledBy?: string
}

export interface AgencyPost {
  id: string
  agency: AgencyName
  date: string
  shift: ShiftId
  role: Role
  zone: Zone
  window: ShiftWindow
  timeLabel: string
  hours: number
  needId?: string
  buffer: boolean
  status: AgencyPostStatus
  postedAt: string
  filledBy?: string
  canceledReason?: string
}

export interface ShiftBufferConfig {
  enabled: boolean
  lpn: number
  cna: number
}

export interface AgencySyncEvent {
  id: string
  at: string
  kind: SyncEventKind
  agency?: AgencyName
  message: string
}

export interface PtoRequest {
  id: string
  kind: PtoKind
  status: PtoStatus
  staffName: string
  staffId?: string
  role: Role
  startDate: string
  endDate: string
  shift: ShiftId
  zone: Zone
  note: string
  decisionNote?: string
  staffEmail?: string
  approvedBy?: string
  approvedByTitle?: string
  approvedAt?: string
  adminSignature?: string
  adminSignerName?: string
  adminSignerTitle?: string
  adminSignedAt?: string
  adminSignatureVoid?: boolean
  adminSignatureVoidReason?: string
  employeeSignature?: string
  employeeSignedAt?: string
  signedEmailSentAt?: string
  signedEmailRecipient?: string
  amendments?: PtoAmendment[]
}

export interface PtoAmendment {
  editedBy: string
  editedAt: string
  oldStartDate: string
  oldEndDate: string
  oldShift: ShiftId
  oldKind: PtoKind
  newStartDate: string
  newEndDate: string
  newShift: ShiftId
  newKind: PtoKind
  note: string
  restoredShifts: boolean
}

export interface ShiftRequest {
  id: string
  kind: ShiftRequestKind
  status: ShiftRequestStatus
  staffName: string
  role: Role
  date: string
  shift: ShiftId
  zone: Zone
  window: ShiftWindow
  timeLabel: string
  tag?: CoverageTag
  note: string
  fromShift?: ShiftId
  fromZone?: Zone
}

export interface DemoState {
  assignments: Assignment[]
  callOffs: CallOffRecord[]
  censusByDate: Record<string, number>
  extraHours: ExtraHoursEntry[]
  /** When set, the demo date control is this month's calendar (YYYY-MM). */
  calendarMonth?: string
  scheduleLabel?: string
  urgentNeeds: UrgentNeed[]
  agencyPosts: AgencyPost[]
  buffersByShift: Record<ShiftId, ShiftBufferConfig>
  syncLog: AgencySyncEvent[]
  shiftRequests: ShiftRequest[]
  ptoRequests: PtoRequest[]
}

export interface NeedSlot {
  id: string
  zone: Zone
  role: Role
  shift: ShiftId
  date: string
  window: ShiftWindow
  hours: number
  timeLabel: string
  /** Set when this hole is the open half directly under an unpaired teammate. */
  pairedAssignmentId?: string
  /** Night-shift building LPN hour ratio, distinct from a per-unit LPN hole. */
  reason?: 'minimum' | 'night-lpn-hours'
  detail?: string
}

export interface NeedSummary {
  role: Role
  window: ShiftWindow
  timeLabel: string
  count: number
  detail?: string
}

export interface BoardRow {
  key: string
  kind: 'staff' | 'need'
  assignment?: Assignment
  need?: NeedSlot
  timeLabel: string
  hours: number
  paired: boolean
  groupId?: string
}

export interface RoleBlock {
  role: Role
  scheduled: number
  required: number
  hours: number
  rows: BoardRow[]
  summaries: NeedSummary[]
}

export interface ZoneBlock {
  zone: Zone
  roles: RoleBlock[]
}

export interface ShiftHeaderCounts {
  rnScheduled: number
  rnRequired: number
  lpnScheduled: number
  lpnRequired: number
  lpnHours: number
  lpnRequiredHours: number | null
  cnaScheduled: number
  cnaRequired: number
  short: boolean
  summary: string
}

export interface ShiftBoard {
  shift: ShiftId
  house: ZoneBlock
  floors: ZoneBlock[]
  header: ShiftHeaderCounts
  needs: NeedSlot[]
}

export interface SampleDate {
  iso: string
  label: string
  weekday: string
  short: string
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
  extraHours: number
  hoursTable: ShiftHoursRow[]
  meetsPpd: boolean
  meetsRnPpd: boolean
  boards: ShiftBoard[]
}

export interface GroupedCallOff {
  key: string
  displayName: string
  role: Role
  count: number
  variants: string[]
  records: CallOffRecord[]
}
