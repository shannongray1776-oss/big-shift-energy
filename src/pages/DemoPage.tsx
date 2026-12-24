import { useEffect, useMemo, useState, type FormEvent } from 'react'
import AccountsPanel from '../components/AccountsPanel'
import AgencySyncPanel from '../components/AgencySyncPanel'
import BrandMark from '../components/BrandMark'
import FillShiftModal from '../components/FillShiftModal'
import MasterScheduleModal, { type LoadedSchedule } from '../components/MasterScheduleModal'
import Modal from '../components/Modal'
import MonthCalendar from '../components/MonthCalendar'
import { PaPpdBadge } from '../components/PaRatioBadge'
import PtoApprovalForm from '../components/PtoApprovalForm'
import PtoPanel from '../components/PtoPanel'
import ThreeShiftBoard from '../components/ShiftBoard'
import ShiftRequestQueue from '../components/ShiftRequestQueue'
import SwitchRoleModal from '../components/SwitchRoleModal'
import TeamChat from '../components/TeamChat'
import UrgentNeedBanner from '../components/UrgentNeedBanner'
import ZonesSheet from '../components/ZonesSheet'
import {
  AGENCY_PICKUP_POOL,
  INTERNAL_PICKUP_POOL,
  assignmentFromNeed,
  assignmentFromPost,
  bufferPostsForShift,
  cancelDuplicatePosts,
  closeUrgentForSlot,
  makeSyncEvent,
  openNeedStillPresent,
  postsFromNeed,
  stampForDate,
  urgentFromNeed,
} from '../lib/coverage'
import { evaluatePaDay, evaluatePaPpd } from '../lib/paRatios'
import {
  applyApprovedPto,
  createPtoRequest,
  declinePtoRequest,
  pendingPtoRequests,
} from '../lib/pto'
import {
  applyApprovedRequest,
  declineShiftRequest,
  pendingShiftRequests,
} from '../lib/shiftRequests'
import {
  SAMPLE_DATES,
  clearDemoState,
  createSeedState,
  describeDate,
  ensureDateRoster,
  loadDemoState,
  saveDemoState,
} from '../data/sample'
import { DEMO_MONTH, countMonthNeeds, datesInMonth } from '../lib/masterSchedule'
import {
  FACILITY_BEDS,
  FACILITY_NAME,
  FLOORS,
  PA_PPD_MINIMUM,
  ROLES,
  SHIFTS,
  STARTING_CENSUS,
  buildDayBoards,
  dayMetrics,
  downloadTextFile,
  formatHours,
  formatPpd,
  groupCallOffs,
  kindForTag,
  nextSampleDate,
  ppdGaugeTone,
  previousSampleDate,
  shiftLabel,
  windowLabel,
  zoneForRole,
  zoneSheetCsv,
} from '../lib/staffing'
import type {
  AbsenceKind,
  AgencyName,
  Assignment,
  CallOffRecord,
  ChatPersona,
  CoverageTag,
  DemoState,
  DemoTab,
  DemoView,
  ExtraHourKind,
  Floor,
  FloorFilter,
  NeedSlot,
  PtoKind,
  PtoRequest,
  Role,
  ShiftId,
  ShiftLength,
  ShiftRequest,
  ShiftWindow,
  StaffKind,
  UrgentNeed,
  Zone,
} from '../lib/types'

type ModalKind =
  | 'add'
  | 'hours'
  | 'move'
  | 'edit'
  | 'absence'
  | 'census'
  | 'zone'
  | 'schedule'
  | 'agency'
  | 'urgent'
  | 'requests'
  | 'switch'
  | 'pto-form'
  | null

const DATE_IDS = SAMPLE_DATES.map((item) => item.iso)
const TABS: { id: DemoTab; label: string; views: DemoView[] }[] = [
  { id: 'board', label: 'Daily Schedule', views: ['admin', 'supervisor', 'inhouse', 'agency'] },
  { id: 'calendar', label: 'Monthly Calendar', views: ['admin', 'supervisor', 'inhouse', 'agency'] },
  { id: 'dashboard', label: 'Dashboard', views: ['admin'] },
  { id: 'calloffs', label: 'Call-Offs', views: ['admin'] },
  { id: 'pto', label: 'PTO', views: ['admin', 'supervisor', 'inhouse'] },
  { id: 'accounts', label: 'Accounts', views: ['admin'] },
  { id: 'chat', label: 'Team Chat', views: ['admin', 'supervisor'] },
]

const VIEW_OPTIONS: { id: DemoView; label: string; testId: string }[] = [
  { id: 'admin', label: 'Admin', testId: 'view-admin' },
  { id: 'supervisor', label: 'Supervisor', testId: 'view-supervisor' },
  { id: 'inhouse', label: 'In-House', testId: 'view-inhouse' },
  { id: 'agency', label: 'Agency', testId: 'view-agency' },
]

export default function DemoPage() {
  const [state, setState] = useState<DemoState>(() => loadDemoState())
  const [date, setDate] = useState(SAMPLE_DATES[0].iso)
  const [tab, setTab] = useState<DemoTab>('board')
  const [floorFilter, setFloorFilter] = useState<FloorFilter>('all')
  const [mobileShift, setMobileShift] = useState<ShiftId>('1')
  const [modal, setModal] = useState<ModalKind>(null)
  const [selected, setSelected] = useState<Assignment | null>(null)
  const [absenceKind, setAbsenceKind] = useState<AbsenceKind>('calloff')
  const [fillSlot, setFillSlot] = useState<NeedSlot | null>(null)
  const [addFloor, setAddFloor] = useState<Floor>('1st Floor')
  const [persona, setPersona] = useState<ChatPersona>('adon')
  const [view, setView] = useState<DemoView>('admin')
  const [toast, setToast] = useState('')
  const [chatSeen, setChatSeen] = useState(false)
  const [urgentDraft, setUrgentDraft] = useState<NeedSlot | null>(null)
  const [printPto, setPrintPto] = useState<PtoRequest | null>(null)

  const census = state.censusByDate[date] ?? STARTING_CENSUS
  const metrics = useMemo(
    () => dayMetrics(state.assignments, date, census, state.extraHours),
    [state.assignments, date, census, state.extraHours],
  )
  const boards = useMemo(
    () => buildDayBoards(state.assignments, date, floorFilter),
    [state.assignments, date, floorFilter],
  )
  const groupedCallOffs = useMemo(() => groupCallOffs(state.callOffs), [state.callOffs])
  const calendarMonth = state.calendarMonth ?? DEMO_MONTH
  const monthNeeds = useMemo(
    () => countMonthNeeds(state.assignments, datesInMonth(calendarMonth), state.censusByDate),
    [state.assignments, calendarMonth, state.censusByDate],
  )
  const paByShift = useMemo(
    () => evaluatePaDay(state.assignments, date, census),
    [state.assignments, date, census],
  )
  const paPpd = useMemo(
    () => evaluatePaPpd(metrics.ppd, census, metrics.totalHours),
    [metrics.ppd, census, metrics.totalHours],
  )
  const dayNeeds = useMemo(() => boards.flatMap((board) => board.needs), [boards])
  const pendingRequests = useMemo(() => pendingShiftRequests(state.shiftRequests), [state.shiftRequests])
  const pendingPto = useMemo(() => pendingPtoRequests(state.ptoRequests), [state.ptoRequests])
  const visibleTabs = TABS.filter((item) => item.views.includes(view))
  const canManageBoard = view === 'admin' || view === 'supervisor'
  const isAgencyView = view === 'agency'
  const selectedDate = describeDate(date)
  const staffingActions = {
    onFill: (slot: NeedSlot) => setFillSlot(slot),
    onMove: (person: Assignment) => {
      setSelected(person)
      openModal('move')
    },
    onCallOff: (person: Assignment) => {
      setSelected(person)
      setAbsenceKind('calloff')
      openModal('absence')
    },
    onNcns: (person: Assignment) => {
      setSelected(person)
      setAbsenceKind('ncns')
      openModal('absence')
    },
    onCancel: (person: Assignment) => cancelStaff(person),
    onRestore: (person: Assignment) => restoreStaff(person),
    onEdit: (person: Assignment) => {
      setSelected(person)
      openModal('edit')
    },
    onSwitchRole: canManageBoard
      ? (person: Assignment) => {
          setSelected(person)
          openModal('switch')
        }
      : undefined,
    hidePto: isAgencyView,
    readOnly: !canManageBoard,
    onUrgentNeed: (slot: NeedSlot) => {
      setUrgentDraft(slot)
      openModal('urgent')
    },
    onPostAgency: (slot: NeedSlot, agencies: AgencyName[]) => postNeedToAgencies(slot, agencies),
  }

  useEffect(() => {
    saveDemoState(state)
  }, [state])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 2400)
    return () => window.clearTimeout(timer)
  }, [toast])

  function showToast(message: string) {
    setToast(message)
  }

  function openModal(next: ModalKind) {
    setToast('')
    setModal(next)
  }

  function selectDate(next: string) {
    setDate(next)
    setState((current) => ensureDateRoster(current, next))
  }

  function resetDemo() {
    clearDemoState()
    setState(createSeedState())
    setDate(SAMPLE_DATES[0].iso)
    setTab('board')
    setFloorFilter('all')
    setMobileShift('1')
    setFillSlot(null)
    setAddFloor('1st Floor')
    setModal(null)
    setChatSeen(false)
    setView('admin')
    setUrgentDraft(null)
    setPrintPto(null)
    showToast('Demo data reset to the Oakridge Meadows sample.')
  }

  function approveShiftRequest(request: ShiftRequest) {
    const requestNeeds = buildDayBoards(state.assignments, request.date).flatMap((board) => board.needs)
    setState((current) => applyApprovedRequest(current, request, requestNeeds))
    if (request.date !== date) selectDate(request.date)
    setTab('board')
    showToast(`${request.staffName} approved. Board, PA ratios, open shifts, and live PPD updated.`)
  }

  function declineRequest(request: ShiftRequest) {
    setState((current) => declineShiftRequest(current, request.id))
    showToast(`${request.staffName} request declined.`)
  }

  function switchView(next: DemoView) {
    setView(next)
    const allowed = TABS.filter((item) => item.views.includes(next)).map((item) => item.id)
    if (!allowed.includes(tab)) setTab('board')
  }

  function submitPto(input: {
    kind: PtoKind
    staffName: string
    role: Role
    startDate: string
    endDate: string
    shift: ShiftId
    zone: Zone
    note: string
  }) {
    const request = createPtoRequest(input)
    setState((current) => ({ ...current, ptoRequests: [request, ...current.ptoRequests] }))
    showToast(`${request.kind} request submitted for ${request.staffName}.`)
  }

  function approvePto(request: PtoRequest) {
    setState((current) => applyApprovedPto(current, request))
    if (request.startDate !== date) selectDate(request.startDate)
    setTab('board')
    showToast(`${request.staffName} ${request.kind} approved. Board, PA ratios, open shifts, and live PPD updated.`)
  }

  function declinePto(request: PtoRequest) {
    setState((current) => declinePtoRequest(current, request.id))
    showToast(`${request.staffName} ${request.kind} declined.`)
  }

  function switchRole(assignmentId: string, role: Role, zone: Zone) {
    setState((current) => ({
      ...current,
      assignments: current.assignments.map((assignment) =>
        assignment.id === assignmentId
          ? { ...assignment, role, zone: role === 'RN' ? 'House' : zone === 'House' ? '1st Floor' : zone }
          : assignment,
      ),
    }))
    setModal(null)
    setSelected(null)
    showToast(`Working role switched to ${role}. Ratios, minimums, and live PPD updated.`)
  }

  function addStaff(input: {
    name: string
    role: Role
    floor: Floor
    shift: ShiftId
    length: ShiftLength
    kind: StaffKind
    window?: ShiftWindow
    tag?: CoverageTag
  }) {
    const tag = input.tag
    const zone = zoneForRole(input.role, input.floor)
    const assignment: Assignment = {
      id: `asg-live-${Date.now()}`,
      name: input.name.trim(),
      role: input.role,
      zone,
      shift: input.shift,
      date,
      length: input.length,
      kind: tag ? kindForTag(tag) : input.kind,
      window: input.length === 0.5 ? (input.window ?? 'early') : 'full',
      calledOff: false,
      ncns: false,
      canceled: false,
      tag,
    }
    setState((current) => ({ ...current, assignments: [...current.assignments, assignment] }))
    setModal(null)
    showToast(`${assignment.name} added to ${assignment.zone}.`)
  }

  function addHours(kind: ExtraHourKind, hours: number, note: string) {
    setState((current) => ({
      ...current,
      extraHours: [
        ...current.extraHours,
        { id: `hrs-${Date.now()}`, date, kind, hours, note: note.trim() || undefined },
      ],
    }))
    setModal(null)
    showToast(`${hours} extra ${kind} hours logged for this day. PPD updated.`)
  }

  function applyCoverageFill(
    current: DemoState,
    assignment: Assignment,
    slot: { date: string; shift: ShiftId; role: Role; zone: string; window: string; needId?: string },
    filledBy: string,
    reason: string,
  ): DemoState {
    const canceled = cancelDuplicatePosts(current.agencyPosts, slot, reason)
    const events = canceled.canceled.map((post) =>
      makeSyncEvent('cancel', `${post.agency} request canceled: ${reason}`, post.agency, stampForDate(slot.date)),
    )
    return {
      ...current,
      assignments: [...current.assignments, assignment],
      agencyPosts: canceled.posts,
      urgentNeeds: closeUrgentForSlot(current.urgentNeeds, slot, filledBy),
      syncLog: [...events, ...current.syncLog],
    }
  }

  function fillNeed(slot: NeedSlot, person: { name: string; tag: CoverageTag }) {
    const assignment = assignmentFromNeed(slot, state.assignments, person, 'asg-fill')
    setState((current) =>
      applyCoverageFill(
        current,
        assignment,
        { ...slot, needId: slot.id },
        assignment.name,
        `${assignment.name} filled the open shift`,
      ),
    )
    setFillSlot(null)
    showToast(`${assignment.name} filled ${slot.timeLabel} on ${assignment.zone}.`)
  }

  function postUrgentNeed(slot: NeedSlot, message?: string) {
    const alert = urgentFromNeed(slot, message)
    setState((current) => ({
      ...current,
      urgentNeeds: [alert, ...current.urgentNeeds.filter((item) => item.status !== 'open' || item.needId !== slot.id)],
    }))
    setUrgentDraft(null)
    setModal(null)
    setChatSeen(false)
    showToast(`Urgent Need posted for ${slot.role} · ${slot.timeLabel}.`)
  }

  function pickupUrgentNeed(alert: UrgentNeed, name: string) {
    const tag = INTERNAL_PICKUP_POOL.find((person) => person.name === name)?.tag ?? 'Regular'
    const matchingNeed =
      dayNeeds.find((slot) => slot.id === alert.needId) ??
      dayNeeds.find(
        (slot) =>
          slot.date === alert.date &&
          slot.shift === alert.shift &&
          slot.role === alert.role &&
          slot.zone === alert.zone &&
          slot.window === alert.window,
      )
    const slot: NeedSlot =
      matchingNeed ??
      ({
        id: alert.needId ?? alert.id,
        zone: alert.zone,
        role: alert.role,
        shift: alert.shift,
        date: alert.date,
        window: alert.window,
        hours: alert.hours,
        timeLabel: alert.timeLabel,
      } satisfies NeedSlot)
    const assignment = assignmentFromNeed(slot, state.assignments, { name, tag }, 'asg-pickup')
    setState((current) =>
      applyCoverageFill(
        current,
        assignment,
        { ...slot, needId: slot.id },
        name,
        `${name} picked up the internal Urgent Need`,
      ),
    )
    showToast(`${name} picked up ${alert.role} · ${alert.timeLabel}. Board, ratios, and PPD updated.`)
  }

  function postNeedToAgencies(slot: NeedSlot, agencies: AgencyName[]) {
    const postedAt = stampForDate(slot.date)
    const posts = postsFromNeed(slot, agencies, postedAt)
    setState((current) => {
      const existing = new Set(
        current.agencyPosts
          .filter((post) => post.status === 'open' && post.date === slot.date)
          .map((post) => `${post.agency}|${post.needId ?? ''}|${post.role}|${post.window}|${post.zone}`),
      )
      const fresh = posts.filter(
        (post) => !existing.has(`${post.agency}|${post.needId ?? ''}|${post.role}|${post.window}|${post.zone}`),
      )
      if (fresh.length === 0) return current
      return {
        ...current,
        agencyPosts: [...fresh, ...current.agencyPosts],
        syncLog: [
          makeSyncEvent(
            'post',
            `Posted ${slot.role} ${slot.timeLabel} to ${fresh.map((post) => post.agency).join(' + ')}.`,
            undefined,
            postedAt,
          ),
          ...current.syncLog,
        ],
      }
    })
    showToast(`Posted ${slot.role} · ${slot.timeLabel} to ${agencies.join(' + ')}.`)
  }

  function postOpenDay(agencies: AgencyName[]) {
    const postedAt = stampForDate(date)
    setState((current) => {
      const nextPosts = [...current.agencyPosts]
      const events = [...current.syncLog]
      for (const slot of dayNeeds) {
        const fresh = postsFromNeed(slot, agencies, postedAt).filter(
          (post) =>
            !nextPosts.some(
              (existing) =>
                existing.status === 'open' &&
                existing.agency === post.agency &&
                existing.needId === post.needId,
            ),
        )
        nextPosts.unshift(...fresh)
        if (fresh.length > 0) {
          events.unshift(
            makeSyncEvent(
              'post',
              `Posted ${slot.role} ${slot.timeLabel} to ${fresh.map((item) => item.agency).join(' + ')}.`,
              undefined,
              postedAt,
            ),
          )
        }
      }
      for (const shift of SHIFTS) {
        const buffer = current.buffersByShift[shift.id]
        if (!buffer.enabled) continue
        const already = nextPosts.some(
          (post) => post.status === 'open' && post.buffer && post.date === date && post.shift === shift.id,
        )
        if (already) continue
        const buffers = bufferPostsForShift(date, shift.id, buffer, agencies, postedAt)
        nextPosts.unshift(...buffers)
        if (buffers.length > 0) {
          events.unshift(
            makeSyncEvent(
              'buffer',
              `Standing buffer posted for ${shift.label}: +${buffer.lpn} LPN / +${buffer.cna} CNA on ${agencies.join(' + ')}.`,
              undefined,
              postedAt,
            ),
          )
        }
      }
      return { ...current, agencyPosts: nextPosts, syncLog: events }
    })
    showToast(`Open shifts posted to ${agencies.join(' + ')}.`)
  }

  function toggleBuffer(shift: ShiftId, enabled: boolean) {
    setState((current) => {
      const buffersByShift = {
        ...current.buffersByShift,
        [shift]: { ...current.buffersByShift[shift], enabled },
      }
      let agencyPosts = current.agencyPosts
      const events = [
        makeSyncEvent(
          'buffer',
          `${enabled ? 'Enabled' : 'Paused'} standing buffer for ${shiftLabel(shift)} (+1 LPN / +2 CNA).`,
          undefined,
          stampForDate(date),
        ),
        ...current.syncLog,
      ]
      if (!enabled) {
        agencyPosts = current.agencyPosts.map((post) =>
          post.status === 'open' && post.buffer && post.date === date && post.shift === shift
            ? { ...post, status: 'canceled', canceledReason: 'Standing buffer paused' }
            : post,
        )
      }
      return { ...current, buffersByShift, agencyPosts, syncLog: events }
    })
  }

  function simulateAgencyPickup(postId: string) {
    setState((current) => {
      const post = current.agencyPosts.find((item) => item.id === postId)
      if (!post || post.status !== 'open') return current
      const pool = AGENCY_PICKUP_POOL[post.agency]
      const busy = new Set(
        current.assignments
          .filter((item) => item.date === post.date && item.shift === post.shift && !item.calledOff && !item.canceled && !item.ncns && !item.pto)
          .map((item) => item.name),
      )
      const name = pool.find((item) => !busy.has(item)) ?? `${post.agency} pickup`
      const assignment = assignmentFromPost(post, name)
      const filledPosts = current.agencyPosts.map((item) =>
        item.id === post.id ? { ...item, status: 'filled' as const, filledBy: name } : item,
      )
      const canceled = post.buffer
        ? cancelDuplicatePosts(filledPosts, post, `${post.agency} buffer filled by ${name}`, post.id)
        : cancelDuplicatePosts(filledPosts, post, `${post.agency} filled by ${name}`, post.id)
      const at = stampForDate(post.date)
      return {
        ...current,
        assignments: [...current.assignments, assignment],
        agencyPosts: canceled.posts,
        urgentNeeds: post.buffer ? current.urgentNeeds : closeUrgentForSlot(current.urgentNeeds, post, name),
        syncLog: [
          makeSyncEvent(
            'pickup',
            post.buffer
              ? `${post.agency} buffer pickup: ${name} added extra ${post.role} coverage on ${post.timeLabel}.`
              : `${post.agency} pickup: ${name} covered ${post.role} ${post.timeLabel}.`,
            post.agency,
            at,
          ),
          ...canceled.canceled.map((item) =>
            makeSyncEvent('cancel', `${item.agency} duplicate canceled after ${post.agency} fill.`, item.agency, at),
          ),
          ...current.syncLog,
        ],
      }
    })
    showToast('Agency pickup synced. Duplicate open requests canceled.')
  }

  function cancelAgencyPost(postId: string) {
    setState((current) => ({
      ...current,
      agencyPosts: current.agencyPosts.map((post) =>
        post.id === postId ? { ...post, status: 'canceled', canceledReason: 'Canceled from Agency Sync' } : post,
      ),
      syncLog: [
        makeSyncEvent('cancel', 'Agency request canceled from Agency Sync.', undefined, stampForDate(date)),
        ...current.syncLog,
      ],
    }))
  }

  function runHourlySync() {
    setState((current) => {
      const needs = dayNeeds
      const at = stampForDate(date)
      const events = [makeSyncEvent('sync', `Hourly AllShifts + Eshyft sync ran for ${selectedDate.label}.`, undefined, at)]
      const agencyPosts = current.agencyPosts.map((post) => {
        if (post.status !== 'open' || post.date !== date) return post
        if (post.buffer) {
          if (!current.buffersByShift[post.shift].enabled) {
            events.push(
              makeSyncEvent('cancel', `${post.agency} buffer canceled; standing buffer is off.`, post.agency, at),
            )
            return { ...post, status: 'canceled' as const, canceledReason: 'Standing buffer paused' }
          }
          return post
        }
        if (!openNeedStillPresent(post, needs)) {
          events.push(
            makeSyncEvent('cancel', `${post.agency} open request canceled; the shift is already covered.`, post.agency, at),
          )
          return { ...post, status: 'canceled' as const, canceledReason: 'Shift covered on hourly sync' }
        }
        return post
      })
      const urgentNeeds = current.urgentNeeds.map((alert) => {
        if (alert.status !== 'open' || alert.date !== date) return alert
        if (!openNeedStillPresent(alert, needs)) return { ...alert, status: 'closed' as const }
        return alert
      })
      return { ...current, agencyPosts, urgentNeeds, syncLog: [...events, ...current.syncLog] }
    })
    showToast('Hourly agency sync complete.')
  }

  function cancelStaff(assignment: Assignment) {
    setState((current) => ({
      ...current,
      assignments: current.assignments.map((item) =>
        item.id === assignment.id ? { ...item, canceled: true } : item,
      ),
    }))
    showToast(`${assignment.name} canceled. Hours and PPD updated. Call-off log was not changed.`)
  }

  function restoreStaff(assignment: Assignment) {
    setState((current) => ({
      ...current,
      assignments: current.assignments.map((item) =>
        item.id === assignment.id ? { ...item, canceled: false, calledOff: false, ncns: false, pto: false, ptoKind: undefined } : item,
      ),
      callOffs: current.callOffs.filter(
        (record) =>
          !(
            record.source === 'live' &&
            record.name === assignment.name &&
            record.date === assignment.date &&
            record.shift === assignment.shift
          ),
      ),
    }))
    showToast(`${assignment.name} restored to the shift.`)
  }

  function applySchedule(loaded: LoadedSchedule) {
    setState((current) => {
      const censusByDate = { ...current.censusByDate }
      for (const iso of datesInMonth(DEMO_MONTH)) {
        if (censusByDate[iso] === undefined) censusByDate[iso] = STARTING_CENSUS
      }
      return {
        ...current,
        assignments: loaded.assignments,
        censusByDate,
        calendarMonth: DEMO_MONTH,
        scheduleLabel: loaded.label,
      }
    })
    setDate('2026-12-21')
    setTab('board')
    showToast('December calendar loaded from the master rotation.')
  }

  function moveStaff(assignmentId: string, zone: Zone, shift: ShiftId) {
    setState((current) => ({
      ...current,
      assignments: current.assignments.map((assignment) =>
        assignment.id === assignmentId
          ? { ...assignment, zone: assignment.role === 'RN' ? 'House' : zone, shift }
          : assignment,
      ),
    }))
    setModal(null)
    setSelected(null)
    showToast('Assignment moved. Counts updated.')
  }

  function editStaff(assignmentId: string, patch: Partial<Assignment>) {
    setState((current) => ({
      ...current,
      assignments: current.assignments.map((assignment) =>
        assignment.id === assignmentId
          ? {
              ...assignment,
              ...patch,
              zone: (patch.role ?? assignment.role) === 'RN' ? 'House' : (patch.zone ?? assignment.zone),
            }
          : assignment,
      ),
    }))
    setModal(null)
    setSelected(null)
    showToast('Assignment updated.')
  }

  function markAbsence(assignment: Assignment, kind: AbsenceKind) {
    const record: CallOffRecord = {
      id: `co-live-${Date.now()}`,
      name: assignment.name,
      role: assignment.role,
      date: assignment.date,
      shift: assignment.shift,
      zone: assignment.zone,
      source: 'live',
      kind,
    }
    setState((current) => ({
      ...current,
      assignments: current.assignments.map((item) =>
        item.id === assignment.id ? { ...item, calledOff: true, ncns: kind === 'ncns' } : item,
      ),
      callOffs: [record, ...current.callOffs],
    }))
    setModal(null)
    setSelected(null)
    showToast(
      kind === 'ncns'
        ? `${assignment.name} marked NCNS. NEED appears only if minimums are no longer met.`
        : `${assignment.name} marked called off. NEED appears only if minimums are no longer met.`,
    )
  }

  function updateCensus(nextCensus: number) {
    setState((current) => ({
      ...current,
      censusByDate: { ...current.censusByDate, [date]: nextCensus },
    }))
    setModal(null)
    showToast(`Census updated to ${nextCensus} for this day only. PPD recalculated.`)
  }

  function exportSheet() {
    const csv = zoneSheetCsv(state.assignments, date, census, state.extraHours)
    downloadTextFile(`oakridge-daily-staffing-sheet-${date}.csv`, csv, 'text/csv;charset=utf-8')
    showToast('Daily staffing sheet downloaded.')
  }

  const dateIds = state.calendarMonth ? datesInMonth(state.calendarMonth) : DATE_IDS
  const prevDate = previousSampleDate(date, dateIds.includes(date) ? dateIds : [...dateIds, date].sort())
  const nextDate = nextSampleDate(date, dateIds.includes(date) ? dateIds : [...dateIds, date].sort())

  return (
    <div className="demo-shell">
      <header className="demo-top">
        <div className="demo-top-inner">
          <div className="brand">
            <BrandMark size={27} />
            <span>Big Shift Energy</span>
            <span className="demo-tag">Demo</span>
          </div>
          {canManageBoard ? (
            <button
              className="request-badge"
              type="button"
              data-testid="open-shift-requests"
              onClick={() => openModal('requests')}
            >
              Requests
              <span className="request-count tabular">{pendingRequests.length}</span>
            </button>
          ) : null}
          <nav className="demo-view-tabs" aria-label="Demo views">
            {visibleTabs.map((item) => (
              <button
                key={item.id}
                className={`text-tab${tab === item.id ? ' active' : ''}`}
                type="button"
                onClick={() => {
                  setTab(item.id)
                  if (item.id === 'chat') setChatSeen(true)
                }}
              >
                {item.label}
                {item.id === 'chat' && !chatSeen ? <span className="unread-dot" aria-label="Unread" /> : null}
                {item.id === 'pto' && pendingPto.length > 0 ? (
                  <span className="request-count tabular">{pendingPto.length}</span>
                ) : null}
              </button>
            ))}
          </nav>
          <div className="demo-top-actions">
            <div className="view-switch" aria-label="Demo role views">
              {VIEW_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  className={`text-tab${view === item.id ? ' active' : ''}`}
                  type="button"
                  data-testid={item.testId}
                  onClick={() => switchView(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <button className="btn btn-ghost btn-small" type="button" onClick={resetDemo}>
              Reset Demo
            </button>
          </div>
        </div>
      </header>

      {tab !== 'chat' ? (
        <div className="demo-strip">
          <div className="demo-strip-inner">
            <div className="date-stepper">
              <button className="icon-btn" type="button" aria-label="Previous day" disabled={!prevDate} onClick={() => prevDate && selectDate(prevDate)}>
                ‹
              </button>
              <strong>{selectedDate.label}</strong>
              <button className="icon-btn" type="button" aria-label="Next day" disabled={!nextDate} onClick={() => nextDate && selectDate(nextDate)}>
                ›
              </button>
              <input
                className="date-input"
                type="date"
                value={date}
                onChange={(event) => event.target.value && selectDate(event.target.value)}
                aria-label="Schedule date"
              />
            </div>
            <div className="floor-filter" aria-label="Floor filter">
              {(['all', ...FLOORS] as FloorFilter[]).map((item) => (
                <button
                  key={item}
                  className={`text-tab${floorFilter === item ? ' active' : ''}`}
                  type="button"
                  onClick={() => setFloorFilter(item)}
                >
                  {item === 'all' ? 'All' : item}
                </button>
              ))}
            </div>
            <div className="kpi-readout tabular" aria-label="Live KPIs">
              <span>
                Census <strong>{census}</strong>
              </span>
              <span>
                Live PPD <strong>{formatPpd(metrics.ppd)}</strong>
              </span>
              <PaPpdBadge compliance={paPpd} />
              <span>
                Agency <strong>{formatHours(metrics.agencyHours)}h</strong>
              </span>
            </div>
            <div className="strip-actions">
              {canManageBoard ? (
                <button
                  className="btn btn-primary btn-small"
                  type="button"
                  data-testid="add-staff"
                  onClick={() => {
                    setAddFloor(floorFilter === 'all' ? '1st Floor' : floorFilter)
                    openModal('add')
                  }}
                >
                  + Add Staff
                </button>
              ) : null}
              {view === 'admin' ? (
                <>
                  <button className="btn btn-ghost btn-small" type="button" onClick={() => openModal('hours')}>
                    Add Hours
                  </button>
                  <button className="btn btn-ghost btn-small" type="button" onClick={() => openModal('census')}>
                    Update Census
                  </button>
                </>
              ) : null}
              {canManageBoard ? (
                <>
                  <button
                    className="btn btn-ghost btn-small"
                    type="button"
                    data-testid="open-urgent-need"
                    onClick={() => {
                      setUrgentDraft(dayNeeds[0] ?? null)
                      openModal('urgent')
                    }}
                  >
                    Urgent Need
                  </button>
                  <button
                    className="btn btn-ghost btn-small"
                    type="button"
                    data-testid="open-agency-sync"
                    onClick={() => openModal('agency')}
                  >
                    Agency Sync
                  </button>
                </>
              ) : null}
              {view === 'admin' ? (
                <>
                  <button className="btn btn-ghost btn-small" type="button" onClick={() => openModal('zone')}>
                    Generate PDF
                  </button>
                  <button className="btn btn-ghost btn-small" type="button" onClick={exportSheet}>
                    Export Sheet
                  </button>
                </>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      <main className="demo-main">
        <p className="demo-facility">
          {FACILITY_NAME} · {FACILITY_BEDS} beds · {selectedDate.weekday}
        </p>

        {tab === 'board' ? (
          <>
            <UrgentNeedBanner alerts={state.urgentNeeds.filter((alert) => alert.date === date)} onPickup={pickupUrgentNeed} />
            <ThreeShiftBoard
              boards={boards}
              mobileShift={mobileShift}
              onMobileShift={setMobileShift}
              actions={staffingActions}
              paByShift={paByShift}
            />
          </>
        ) : null}

        {tab === 'calendar' ? (
          <section className="panel calendar-panel">
            <div className="preview-top">
              <div>
                <h3>Monthly Calendar</h3>
                <p className="muted">
                  {state.scheduleLabel ? `${state.scheduleLabel} · ` : ''}
                  Full-month open shifts for DONs, ADONs, and schedulers. Click a day to open the live board.
                </p>
              </div>
              {view === 'admin' ? (
                <button className="btn btn-ghost btn-small" type="button" data-testid="upload-master-schedule" onClick={() => openModal('schedule')}>
                  Upload Schedule
                </button>
              ) : null}
            </div>
            <div className="month-open-strip" data-testid="month-open-strip">
              <div>
                <span>Open this month</span>
                <strong className="tabular">{monthNeeds.total}</strong>
              </div>
              <div>
                <span>RN</span>
                <strong className="tabular">{monthNeeds.byRole.RN}</strong>
              </div>
              <div>
                <span>LPN</span>
                <strong className="tabular">{monthNeeds.byRole.LPN}</strong>
              </div>
              <div>
                <span>CNA</span>
                <strong className="tabular">{monthNeeds.byRole.CNA}</strong>
              </div>
            </div>
            <MonthCalendar
              month={calendarMonth}
              selected={date}
              needByDate={monthNeeds.byDate}
              needByDateRole={monthNeeds.byDateRole}
              onSelect={(iso) => {
                selectDate(iso)
                setTab('board')
              }}
            />
          </section>
        ) : null}

        {tab === 'dashboard' ? (
          <section className="metric-grid" aria-label="Dashboard">
            <article className="metric-card">
              <div className="metric-top">
                <h3>Census</h3>
                <button className="btn btn-ghost btn-small" type="button" onClick={() => openModal('census')}>
                  Update Census
                </button>
              </div>
              <div className="big-number tabular">{census}</div>
            </article>
            <article className="metric-card">
              <h3>Whole House PPD</h3>
              <div className="big-number tabular">{formatPpd(metrics.ppd)}</div>
              <PpdGauge ppd={metrics.ppd} />
              <p className="muted tabular">{formatHours(metrics.totalHours)} nursing hours</p>
            </article>
            <article className="metric-card">
              <h3>Regular vs agency hours</h3>
              <HoursBars metrics={metrics} />
            </article>
            <article className="metric-card span-all">
              <h3>Shift coverage</h3>
              <div className="coverage-grid">
                {metrics.boards.map((board) => (
                  <div key={board.shift} className={`coverage-card${board.header.short ? ' short' : ''}`}>
                    <strong>{shiftLabel(board.shift)}</strong>
                    <p className="tabular">{board.header.summary}</p>
                  </div>
                ))}
              </div>
            </article>
          </section>
        ) : null}

        {tab === 'calloffs' ? (
          <section className="panel">
            <h3>Call-off log</h3>
            <p className="muted">Repeat and misspelled names are grouped automatically. A call-off or NCNS creates a NEED only when minimums drop.</p>
            <div className="calloff-list">
              {groupedCallOffs.map((group) => (
                <article className="calloff-card" key={group.key}>
                  <div className="preview-top">
                    <div>
                      <strong>
                        {group.displayName} · {group.role}
                      </strong>
                      <p className="muted">
                        {group.count} event{group.count === 1 ? '' : 's'}
                      </p>
                    </div>
                    {group.count >= 3 ? <span className="status-tag tag-need">Repeat pattern</span> : null}
                  </div>
                  {group.variants.length > 1 ? (
                    <p className="variant-note">Grouped spellings: {group.variants.join(', ')}</p>
                  ) : null}
                  <ul>
                    {group.records.map((record) => (
                      <li key={record.id}>
                        {record.date} · {shiftLabel(record.shift)} · {record.zone}
                        {record.kind === 'ncns' ? ' · NCNS' : ' · Call-Off'}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {tab === 'pto' && !isAgencyView ? (
          <PtoPanel
            requests={state.ptoRequests}
            view={view}
            defaultDate={date}
            onSubmit={submitPto}
            onApprove={approvePto}
            onDecline={declinePto}
            onPrint={(request) => {
              setPrintPto(request)
              openModal('pto-form')
            }}
          />
        ) : null}

        {tab === 'accounts' && view === 'admin' ? <AccountsPanel onCopied={showToast} /> : null}

        {tab === 'chat' ? (
          <TeamChat
            persona={persona}
            onPersona={setPersona}
            urgentNeeds={state.urgentNeeds}
            onPickup={pickupUrgentNeed}
          />
        ) : null}
      </main>

      {modal === 'add' ? (
        <AddStaffModal defaultFloor={addFloor} defaultShift={mobileShift} onClose={() => setModal(null)} onSave={addStaff} />
      ) : null}

      {modal === 'hours' ? <AddHoursModal onClose={() => setModal(null)} onSave={addHours} /> : null}

      {modal === 'move' && selected ? (
        <MoveStaffModal person={selected} onClose={() => setModal(null)} onSave={moveStaff} />
      ) : null}

      {modal === 'edit' && selected ? (
        <EditStaffModal person={selected} onClose={() => setModal(null)} onSave={editStaff} />
      ) : null}

      {modal === 'switch' && selected ? (
        <SwitchRoleModal person={selected} onClose={() => setModal(null)} onSave={switchRole} />
      ) : null}

      {modal === 'pto-form' && printPto ? (
        <Modal
          title="PTO Request Approval Form"
          onClose={() => {
            setModal(null)
            setPrintPto(null)
          }}
          wide
          actions={
            <button className="btn btn-primary btn-small no-print" type="button" data-testid="print-pto-pdf" onClick={() => window.print()}>
              Print / Save PDF
            </button>
          }
        >
          <PtoApprovalForm request={printPto} />
        </Modal>
      ) : null}

      {modal === 'absence' && selected ? (
        <Modal title={absenceKind === 'ncns' ? `Mark ${selected.name} NCNS` : `Mark ${selected.name} called off`} onClose={() => setModal(null)}>
          <p className="muted" style={{ margin: '12px 0' }}>
            The row stays on the sheet with a status tag. Hours drop immediately. A NEED is flagged only if the shift falls below minimum staffing.
          </p>
          <div className="form-actions">
            <button className="btn btn-coral" type="button" onClick={() => markAbsence(selected, absenceKind)}>
              {absenceKind === 'ncns' ? 'Confirm NCNS' : 'Confirm call-off'}
            </button>
          </div>
        </Modal>
      ) : null}

      {modal === 'census' ? <CensusModal current={census} onClose={() => setModal(null)} onSave={updateCensus} /> : null}

      {modal === 'zone' ? (
        <Modal
          title="Daily Staffing Sheet"
          onClose={() => setModal(null)}
          wide
          actions={
            <button className="btn btn-primary btn-small no-print" type="button" onClick={() => window.print()}>
              Print / Save PDF
            </button>
          }
        >
          <ZonesSheet
            assignments={state.assignments}
            date={date}
            dateLabel={selectedDate.label}
            weekday={selectedDate.weekday}
            census={census}
            extraHours={state.extraHours}
          />
        </Modal>
      ) : null}

      {modal === 'schedule' ? (
        <MasterScheduleModal
          censusByDate={state.censusByDate}
          selectedDate={date}
          onClose={() => setModal(null)}
          onApply={applySchedule}
          onSelectDate={(iso) => {
            selectDate(iso)
            setTab('board')
          }}
        />
      ) : null}

      {fillSlot ? (
        <FillShiftModal
          slot={fillSlot}
          assignments={state.assignments}
          onClose={() => setFillSlot(null)}
          onSave={(person) => fillNeed(fillSlot, person)}
        />
      ) : null}

      {modal === 'agency' ? (
        <AgencySyncPanel
          date={date}
          needs={dayNeeds}
          posts={state.agencyPosts}
          buffers={state.buffersByShift}
          log={state.syncLog}
          onClose={() => setModal(null)}
          onToggleBuffer={toggleBuffer}
          onPostNeed={postNeedToAgencies}
          onPostOpenDay={postOpenDay}
          onRunSync={runHourlySync}
          onSimulatePickup={simulateAgencyPickup}
          onCancelPost={cancelAgencyPost}
        />
      ) : null}

      {modal === 'requests' ? (
        <Modal title="Rapid-Fire Shift Request Approvals" onClose={() => setModal(null)} wide>
          <ShiftRequestQueue
            requests={state.shiftRequests}
            onApprove={approveShiftRequest}
            onDecline={declineRequest}
          />
        </Modal>
      ) : null}

      {modal === 'urgent' ? (
        <UrgentNeedModal
          needs={dayNeeds}
          draft={urgentDraft}
          onClose={() => {
            setModal(null)
            setUrgentDraft(null)
          }}
          onPost={postUrgentNeed}
        />
      ) : null}

      {toast && !modal ? <div className="toast">{toast}</div> : null}
    </div>
  )
}

function AddStaffModal({
  defaultFloor,
  defaultShift,
  onClose,
  onSave,
}: {
  defaultFloor: Floor
  defaultShift: ShiftId
  onClose: () => void
  onSave: (input: {
    name: string
    role: Role
    floor: Floor
    shift: ShiftId
    length: ShiftLength
    kind: StaffKind
    window?: ShiftWindow
  }) => void
}) {
  const [name, setName] = useState('')
  const [role, setRole] = useState<Role>('CNA')
  const [floor, setFloor] = useState<Floor>(defaultFloor)
  const [shift, setShift] = useState<ShiftId>(defaultShift)
  const [length, setLength] = useState<ShiftLength>(1)
  const [window, setWindow] = useState<ShiftWindow>('early')
  const [kind, setKind] = useState<StaffKind>('regular')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim()) return
    onSave({ name, role, floor, shift, length, kind, window: length === 0.5 ? window : 'full' })
  }

  return (
    <Modal title="Add Staff" onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ marginTop: 16 }}>
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="staff-name">Name</label>
            <input id="staff-name" required value={name} onChange={(event) => setName(event.target.value)} />
          </div>
        </div>
        <div className="picker-block">
          <span className="picker-label">Shift</span>
          <div className="picker-row" role="group" aria-label="Shift" data-testid="add-staff-shift">
            {SHIFTS.map((item) => (
              <button
                key={item.id}
                className={`picker-btn${shift === item.id ? ' is-selected' : ''}`}
                type="button"
                onClick={() => setShift(item.id)}
              >
                {item.short}
              </button>
            ))}
          </div>
        </div>
        <div className="picker-block">
          <span className="picker-label">Role</span>
          <div className="picker-row" role="group" aria-label="Role" data-testid="add-staff-role">
            {ROLES.map((item) => (
              <button
                key={item}
                className={`picker-btn${role === item ? ' is-selected' : ''}`}
                type="button"
                onClick={() => setRole(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <div className="picker-block">
          <span className="picker-label">Unit / Floor</span>
          {role === 'RN' ? (
            <p className="muted" data-testid="add-staff-unit">
              House (Whole Building)
            </p>
          ) : (
            <div className="picker-row" role="group" aria-label="Unit or floor" data-testid="add-staff-unit">
              {FLOORS.map((item) => (
                <button
                  key={item}
                  className={`picker-btn${floor === item ? ' is-selected' : ''}`}
                  type="button"
                  onClick={() => setFloor(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="staff-length">Shift length</label>
            <select
              id="staff-length"
              value={String(length)}
              onChange={(event) => setLength(event.target.value === '0.5' ? 0.5 : 1)}
            >
              <option value="1">Full shift · {windowLabel(shift, 'full')}</option>
              <option value="0.5">Half shift · 4.0h</option>
            </select>
          </div>
          {length === 0.5 ? (
            <div className="field">
              <label htmlFor="staff-window">Time</label>
              <select id="staff-window" value={window} onChange={(event) => setWindow(event.target.value as ShiftWindow)}>
                <option value="early">{windowLabel(shift, 'early')}</option>
                <option value="late">{windowLabel(shift, 'late')}</option>
              </select>
            </div>
          ) : null}
          <div className="field full">
            <label htmlFor="staff-kind">Regular or agency</label>
            <select id="staff-kind" value={kind} onChange={(event) => setKind(event.target.value as StaffKind)}>
              <option value="regular">Regular</option>
              <option value="agency">Agency</option>
            </select>
          </div>
        </div>
        <div className="form-actions">
          <button className="btn btn-primary" type="submit">
            Add to board
          </button>
        </div>
      </form>
    </Modal>
  )
}

function AddHoursModal({
  onClose,
  onSave,
}: {
  onClose: () => void
  onSave: (kind: ExtraHourKind, hours: number, note: string) => void
}) {
  const [kind, setKind] = useState<ExtraHourKind>('regular')
  const [hours, setHours] = useState('4')
  const [note, setNote] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next = Number(hours)
    if (!Number.isFinite(next) || next <= 0) return
    onSave(kind, Number(next.toFixed(1)), note)
  }

  return (
    <Modal title="Add Hours" onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ marginTop: 16 }}>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="hours-kind">Hour type</label>
            <select id="hours-kind" value={kind} onChange={(event) => setKind(event.target.value as ExtraHourKind)}>
              <option value="regular">Regular</option>
              <option value="agency">Agency</option>
              <option value="facility">Facility</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="hours-value">Hours</label>
            <input id="hours-value" inputMode="decimal" value={hours} onChange={(event) => setHours(event.target.value)} />
          </div>
          <div className="field full">
            <label htmlFor="hours-note">Note</label>
            <input id="hours-note" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Orientation, sitters, or extra agency coverage" />
          </div>
        </div>
        <p className="muted" style={{ marginTop: 10 }}>
          Extra hours apply to today only and recalculate live PPD.
        </p>
        <div className="form-actions">
          <button className="btn btn-primary" type="submit">
            Log hours
          </button>
        </div>
      </form>
    </Modal>
  )
}

function MoveStaffModal({
  person,
  onClose,
  onSave,
}: {
  person: Assignment
  onClose: () => void
  onSave: (id: string, zone: Zone, shift: ShiftId) => void
}) {
  const [zone, setZone] = useState<Zone>(person.zone)
  const [shift, setShift] = useState<ShiftId>(person.shift)

  return (
    <Modal title={`Move ${person.name}`} onClose={onClose}>
      <form
        style={{ marginTop: 16 }}
        onSubmit={(event) => {
          event.preventDefault()
          onSave(person.id, zone, shift)
        }}
      >
        {person.role === 'RN' ? (
          <p className="muted">House RN stays on House for the whole building. You can still change the shift.</p>
        ) : (
          <div className="field">
            <label htmlFor="move-zone">Unit</label>
            <select id="move-zone" value={zone} onChange={(event) => setZone(event.target.value as Zone)}>
              {FLOORS.map((floor) => (
                <option key={floor}>{floor}</option>
              ))}
            </select>
          </div>
        )}
        <div className="field" style={{ marginTop: 12 }}>
          <label htmlFor="move-shift">Shift</label>
          <select id="move-shift" value={shift} onChange={(event) => setShift(event.target.value as ShiftId)}>
            {SHIFTS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.short}
              </option>
            ))}
          </select>
        </div>
        <div className="form-actions">
          <button className="btn btn-primary" type="submit">
            Save move
          </button>
        </div>
      </form>
    </Modal>
  )
}

function EditStaffModal({
  person,
  onClose,
  onSave,
}: {
  person: Assignment
  onClose: () => void
  onSave: (id: string, patch: Partial<Assignment>) => void
}) {
  const [name, setName] = useState(person.name)
  const [role, setRole] = useState<Role>(person.role)
  const [zone, setZone] = useState<Zone>(person.zone)
  const [shift, setShift] = useState<ShiftId>(person.shift)
  const [length, setLength] = useState<ShiftLength>(person.length)
  const [window, setWindow] = useState<ShiftWindow>(person.window ?? 'early')
  const [kind, setKind] = useState<StaffKind>(person.kind)

  return (
    <Modal title={`Edit ${person.name}`} onClose={onClose}>
      <form
        style={{ marginTop: 16 }}
        onSubmit={(event) => {
          event.preventDefault()
          if (!name.trim()) return
          onSave(person.id, {
            name: name.trim(),
            role,
            zone: role === 'RN' ? 'House' : zone === 'House' ? '1st Floor' : zone,
            shift,
            length,
            window: length === 0.5 ? window : 'full',
            kind,
            tag: kind === 'agency' ? 'Agency' : person.tag === 'Agency' ? 'Regular' : person.tag,
          })
        }}
      >
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="edit-name">Name</label>
            <input id="edit-name" value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="edit-role">Role</label>
            <select id="edit-role" value={role} onChange={(event) => setRole(event.target.value as Role)}>
              {ROLES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
          {role === 'RN' ? (
            <div className="field">
              <label htmlFor="edit-zone">Zone</label>
              <input id="edit-zone" value="House (Whole Building)" readOnly />
            </div>
          ) : (
            <div className="field">
              <label htmlFor="edit-floor">Floor</label>
              <select id="edit-floor" value={zone === 'House' ? '1st Floor' : zone} onChange={(event) => setZone(event.target.value as Zone)}>
                {FLOORS.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>
          )}
          <div className="field">
            <label htmlFor="edit-shift">Shift</label>
            <select id="edit-shift" value={shift} onChange={(event) => setShift(event.target.value as ShiftId)}>
              {SHIFTS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.short}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="edit-length">Hours</label>
            <select id="edit-length" value={String(length)} onChange={(event) => setLength(event.target.value === '0.5' ? 0.5 : 1)}>
              <option value="1">Full · {windowLabel(shift, 'full')}</option>
              <option value="0.5">Half · 4.0h</option>
            </select>
          </div>
          {length === 0.5 ? (
            <div className="field">
              <label htmlFor="edit-window">Window</label>
              <select id="edit-window" value={window} onChange={(event) => setWindow(event.target.value as ShiftWindow)}>
                <option value="early">{windowLabel(shift, 'early')}</option>
                <option value="late">{windowLabel(shift, 'late')}</option>
              </select>
            </div>
          ) : null}
          <div className="field">
            <label htmlFor="edit-kind">Type</label>
            <select id="edit-kind" value={kind} onChange={(event) => setKind(event.target.value as StaffKind)}>
              <option value="regular">Regular</option>
              <option value="agency">Agency</option>
            </select>
          </div>
        </div>
        <div className="form-actions">
          <button className="btn btn-primary" type="submit">
            Save changes
          </button>
        </div>
      </form>
    </Modal>
  )
}

function CensusModal({
  current,
  onClose,
  onSave,
}: {
  current: number
  onClose: () => void
  onSave: (census: number) => void
}) {
  const [value, setValue] = useState(String(current))

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next = Number(value)
    if (!Number.isFinite(next) || next < 1 || next > FACILITY_BEDS) return
    onSave(Math.round(next))
  }

  return (
    <Modal title="Update Census" onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ marginTop: 16 }}>
        <div className="field">
          <label htmlFor="census-value">Census for Oakridge Meadows</label>
          <input
            id="census-value"
            inputMode="numeric"
            min={1}
            max={FACILITY_BEDS}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </div>
        <p className="muted" style={{ marginTop: 10 }}>
          This updates today only. Historical dates stay unchanged. PPD recalculates immediately. Sample building capacity is {FACILITY_BEDS}.
        </p>
        <div className="form-actions">
          <button className="btn btn-primary" type="submit">
            Save census
          </button>
        </div>
      </form>
    </Modal>
  )
}

function UrgentNeedModal({
  needs,
  draft,
  onClose,
  onPost,
}: {
  needs: NeedSlot[]
  draft: NeedSlot | null
  onClose: () => void
  onPost: (slot: NeedSlot, message?: string) => void
}) {
  const [slotId, setSlotId] = useState(draft?.id ?? needs[0]?.id ?? '')
  const [message, setMessage] = useState('')
  const slot = needs.find((item) => item.id === slotId) ?? draft

  return (
    <Modal title="Post Urgent Need" onClose={onClose}>
      <p className="muted" style={{ margin: '12px 0' }}>
        Pin an Urgent Need for internal staff. Pickup fills the live board and updates PA ratios and PPD.
      </p>
      {needs.length === 0 && !draft ? (
        <p className="muted">No open NEED rows on this day. Call off below minimums first, then post the hole.</p>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (!slot) return
            onPost(slot, message)
          }}
        >
          <div className="field">
            <label htmlFor="urgent-slot">Open NEED</label>
            <select id="urgent-slot" value={slot?.id ?? ''} onChange={(event) => setSlotId(event.target.value)}>
              {(draft && !needs.some((item) => item.id === draft.id) ? [draft, ...needs] : needs).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.detail ?? `${item.role} · ${item.zone} · ${shiftLabel(item.shift)} · ${item.timeLabel}`}
                </option>
              ))}
            </select>
          </div>
          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor="urgent-message">Announcement</label>
            <input
              id="urgent-message"
              value={message}
              placeholder="Optional note for internal staff"
              onChange={(event) => setMessage(event.target.value)}
            />
          </div>
          <div className="form-actions">
            <button className="btn btn-primary" type="submit" data-testid="confirm-urgent-need" disabled={!slot}>
              Pin Urgent Need
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}

function PpdGauge({ ppd }: { ppd: number }) {
  const tone = ppdGaugeTone(ppd)
  const width = Math.max(8, Math.min(100, (ppd / 4.2) * 100))
  const label = tone === 'green' ? 'Meets 3.20 PA minimum' : tone === 'amber' ? 'Near 3.20 PA minimum' : 'Below 3.20 PA minimum'

  return (
    <div className="ppd-gauge" data-testid="ppd-gauge">
      <div className="ppd-gauge-track">
        <div className={`ppd-gauge-fill ${tone}`} style={{ width: `${width}%` }} />
        <span className="ppd-gauge-target" style={{ left: `${(PA_PPD_MINIMUM / 4.2) * 100}%` }} />
      </div>
      <p className={`gauge-label ${tone}`}>{label}</p>
    </div>
  )
}

function HoursBars({ metrics }: { metrics: ReturnType<typeof dayMetrics> }) {
  return (
    <div className="hours-bars">
      {SHIFTS.map((item) => {
        const regular = metrics.hoursTable.reduce((sum, row) => sum + row.byShift[item.id].regular, 0)
        const agency = metrics.hoursTable.reduce((sum, row) => sum + row.byShift[item.id].agency, 0)
        const total = Math.max(regular + agency, 1)
        return (
          <div className="hours-bar-row" key={item.id}>
            <span>{item.label.replace(' Shift', '')}</span>
            <div className="hours-bar-track" title={`${formatHours(regular)} regular / ${formatHours(agency)} agency`}>
              <div className="hours-bar-regular" style={{ width: `${(regular / total) * 100}%` }} />
              <div className="hours-bar-agency" style={{ width: `${(agency / total) * 100}%` }} />
            </div>
            <small className="tabular">
              {formatHours(regular)}/{formatHours(agency)}
            </small>
          </div>
        )
      })}
      <p className="hours-legend">
        <span className="legend-regular">Regular</span>
        <span className="legend-agency">Agency</span>
      </p>
    </div>
  )
}
