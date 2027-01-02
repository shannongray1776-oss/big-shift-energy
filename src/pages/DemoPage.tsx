import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AccountsPanel from '../components/AccountsPanel'
import AgencySyncPanel from '../components/AgencySyncPanel'
import LiveAgencySyncPanel from '../components/LiveAgencySyncPanel'
import AnnouncementsPanel from '../components/AnnouncementsPanel'
import {
  BottomNav,
  DateSwitcher,
  HealthBar,
  HealthSheet,
  MoreSheet,
  PdfButton,
  SideRail,
  type NavItem,
} from '../components/AppChrome'
import BrandWordmark from '../components/BrandWordmark'
import DashboardHome from '../components/DashboardHome'
import DemoGuide from '../components/DemoGuide'
import EmailAlertsSheet from '../components/EmailAlertsSheet'
import FillShiftModal from '../components/FillShiftModal'
import MasterScheduleModal, { type LoadedSchedule } from '../components/MasterScheduleModal'
import Modal from '../components/Modal'
import MonthCalendar from '../components/MonthCalendar'
import PtoApprovalForm from '../components/PtoApprovalForm'
import PtoPanel from '../components/PtoPanel'
import ThreeShiftBoard from '../components/ShiftBoard'
import ShiftRequestQueue from '../components/ShiftRequestQueue'
import SwitchRoleModal from '../components/SwitchRoleModal'
import TeamChat from '../components/TeamChat'
import UrgentNeedBanner from '../components/UrgentNeedBanner'
import WalkthroughModal from '../components/WalkthroughModal'
import ZonesSheet from '../components/ZonesSheet'
import { ChangeReviewPanel, LiveExtrasPanel } from '../components/LiveExtrasPanel'
import ViewToggle from '../components/ViewToggle'
import { appViewForDemoView, demoViewForAppView, viewLabel, type AppView, type MembershipRole } from '../lib/accessViews'
import { ppdContextLabel } from '../lib/accessViews'
import { shouldHidePurchaseUi } from '../lib/androidApp'
import {
  CallOffLogPanel,
  ManualEmailPanel,
  MasterRotationPanel,
  OpenShiftsBoard,
  OutageWatchCard,
  StaffingNotesPanel,
  type LiveWorkspace,
  type OutageBrief,
} from '../components/LiveParityPanels'
import { loadAnnouncements, saveAnnouncements, type Announcement } from '../lib/announcements'
import type { StoredJoinCodes } from '../lib/joinCodes'
import type { ChatMessage } from '../lib/types'
import { liveChatThreads } from '../lib/chat'
import { demoTabFromRequest } from '../lib/demoTabs'
import {
  buildAnnouncementAlertMessages,
  buildNeedAlertMessages,
  clearEmailAlertStorage,
  collectOpenNeeds,
  createLocalEmailSendStore,
  diffNewlyOpenedNeeds,
  loadEmailAlertLog,
  loadAccountEmails,
  loadEmailAlertPrefs,
  saveAccountEmail,
  queueDemoEmailAlerts,
  saveEmailAlertPrefs,
  simulateDemoEmailDelivery,
  staffEmailAccounts,
  type EmailDeliveryResult,
} from '../lib/emailAlerts'
import { clearJoinCodes } from '../lib/joinCodes'
import { apiFetch } from '../lib/api'
import { applyLiveNeedPolicy } from '../lib/needPolicy'
import { applyRotationPreview, previewRotationApply } from '../lib/rotationApply'
import { complianceTrendForDate } from '../lib/complianceTrend'
import {
  previewBannerText,
  previewHidesPto,
  previewIsReadOnly,
  previewViewForStaff,
  staffDirectoryFromAssignments,
  type PreviewSession,
  type PreviewStaff,
} from '../lib/preview'
import {
  AGENCY_PICKUP_POOL,
  agencyPortalLabel,
  agencyPortalList,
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
import { evaluateFacilityDay, evaluateFacilityPpd, facilityRulesFromLive } from '../lib/facilityRules'
import {
  amendApprovedPto,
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
  loadChatMessages,
  loadDemoState,
  saveDemoState,
} from '../data/sample'
import { DEMO_MONTH, countMonthNeeds, datesInMonth, monthLabel, nextMonthKey, rolloverDemoMonth } from '../lib/masterSchedule'
import {
  FACILITY_BEDS,
  FACILITY_NAME,
  FLOORS,
  ROLES,
  SHIFTS,
  STARTING_CENSUS,
  buildDayBoards,
  dayMetrics,
  downloadTextFile,
  groupCallOffs,
  kindForTag,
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
  ShiftBoard,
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
  | 'rollover'
  | 'agency'
  | 'urgent'
  | 'requests'
  | 'switch'
  | 'pto-form'
  | null

const TABS: { id: DemoTab; label: string; views: DemoView[] }[] = [
  { id: 'dashboard', label: 'Dashboard', views: ['admin', 'supervisor'] },
  { id: 'board', label: 'Daily Schedule', views: ['admin', 'supervisor', 'inhouse', 'agency'] },
  { id: 'calendar', label: 'Monthly Schedule', views: ['admin', 'supervisor', 'inhouse', 'agency'] },
  { id: 'requests', label: 'Shift Requests', views: ['admin', 'supervisor'] },
  { id: 'pto', label: 'PTO Requests', views: ['admin', 'supervisor', 'inhouse'] },
  { id: 'accounts', label: 'Accounts', views: ['admin'] },
  { id: 'announcements', label: 'Announcements', views: ['admin', 'supervisor', 'inhouse', 'agency'] },
  { id: 'chat', label: 'Team Chat', views: ['admin', 'supervisor'] },
  { id: 'calloffs', label: 'Call-Offs', views: ['admin'] },
  { id: 'review', label: 'Change Review', views: ['admin'] },
]

function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

function demoToday(dates: string[]): string {
  const iso = todayIso()
  if (dates.includes(iso)) return iso
  if (dates.includes('2026-12-25')) return '2026-12-25'
  return dates[0] ?? SAMPLE_DATES[0].iso
}

type BoardFilter = 'all' | 'needs' | 'agency' | 'RN' | 'LPN' | 'CNA'

function filterBoardRows(boards: ShiftBoard[], filter: BoardFilter, query: string): ShiftBoard[] {
  const needle = query.trim().toLowerCase()
  return boards.map((board) => {
    const filterZone = (block: ShiftBoard['house']) => ({
      ...block,
      roles: block.roles.map((role) => ({
        ...role,
        rows: role.rows.filter((row) => {
          if (filter === 'needs') return row.kind === 'need'
          if (row.kind === 'need') return filter === 'all' && !needle
          const person = row.assignment
          if (!person) return false
          if (filter === 'agency' && person.kind !== 'agency' && person.tag !== 'Agency') return false
          if ((filter === 'RN' || filter === 'LPN' || filter === 'CNA') && person.role !== filter) return false
          if (needle && !person.name.toLowerCase().includes(needle)) return false
          return true
        }),
      })),
    })
    return { ...board, house: filterZone(board.house), floors: board.floors.map(filterZone) }
  })
}

function boardHasVisibleRows(boards: ShiftBoard[]): boolean {
  return boards.some((board) => [board.house, ...board.floors].some((zone) => zone.roles.some((role) => role.rows.length)))
}

function monthKeyFromIso(iso: string): string {
  return iso.slice(0, 7)
}

function adjacentMonthDates(month: string): string[] {
  const [year, mon] = month.split('-').map(Number)
  const prev = new Date(Date.UTC(year, mon - 2, 1))
  const next = new Date(Date.UTC(year, mon, 1))
  const prevKey = `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, '0')}`
  const nextKey = `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}`
  return [...datesInMonth(prevKey), ...datesInMonth(month), ...datesInMonth(nextKey)]
}

const VIEW_OPTIONS: { id: DemoView; label: string; testId: string }[] = [
  { id: 'admin', label: 'Admin', testId: 'view-admin' },
  { id: 'supervisor', label: 'Supervisor', testId: 'view-supervisor' },
  { id: 'inhouse', label: 'In-House', testId: 'view-inhouse' },
  { id: 'agency', label: 'Agency', testId: 'view-agency' },
]

export interface LiveAppSession {
  facilityId: string
  facilityName: string
  beds: number
  rulesMode?: 'pa' | 'custom'
  customMinimums?: Record<string, unknown>
  userName?: string
  staffRole?: 'RN' | 'LPN' | 'CNA'
  view: DemoView
  membershipRole?: MembershipRole
  views?: AppView[]
  appView?: AppView
  facilities: { id: string; name: string }[]
  initialState: DemoState
  initialAnnouncements: Announcement[]
  initialChat: ChatMessage[]
  initialJoinCodes: StoredJoinCodes
  onSwitchFacility: (id: string) => void
  onSwitchView?: (view: AppView) => void
  onSignOut: () => void
  onRefresh?: () => Promise<void>
  persist: (payload: {
    state: DemoState
    announcements: Announcement[]
    chat: ChatMessage[]
    inviteCodes: StoredJoinCodes
    workspace: Record<string, unknown>
  }) => Promise<void>
  initialWorkspace?: Record<string, unknown>
}

export default function DemoPage({ mode = 'demo', live }: { mode?: 'demo' | 'live'; live?: LiveAppSession } = {}) {
  const isLive = mode === 'live' && Boolean(live)
  const [searchParams] = useSearchParams()
  const [state, setState] = useState<DemoState>(() => (isLive && live ? live.initialState : loadDemoState()))
  const [date, setDate] = useState(() => (isLive ? todayIso() : demoToday(datesInMonth(DEMO_MONTH))))
  const [tab, setTab] = useState<DemoTab>(() => {
    const requested = demoTabFromRequest(searchParams.get('tab'))
    if (requested) return requested
    if (isLive && live && (live.view === 'inhouse' || live.view === 'agency')) return 'myschedule'
    return 'dashboard'
  })
  const [floorFilter, setFloorFilter] = useState<FloorFilter>('all')
  const [boardFilter, setBoardFilter] = useState<'all' | 'needs' | 'agency' | 'RN' | 'LPN' | 'CNA'>('all')
  const [boardQuery, setBoardQuery] = useState('')
  const [mobileShift, setMobileShift] = useState<ShiftId>('1')
  const [modal, setModal] = useState<ModalKind>(null)
  const [selected, setSelected] = useState<Assignment | null>(null)
  const [absenceKind, setAbsenceKind] = useState<AbsenceKind>('calloff')
  const [fillSlot, setFillSlot] = useState<NeedSlot | null>(null)
  const [addFloor, setAddFloor] = useState<Floor>('1st Floor')
  const [persona, setPersona] = useState<ChatPersona>('adon')
  const [view, setView] = useState<DemoView>(isLive && live ? live.view : 'admin')
  const [toast, setToast] = useState('')
  const [chatSeen, setChatSeen] = useState(false)
  const [chatThreadOpen, setChatThreadOpen] = useState(false)
  const [urgentDraft, setUrgentDraft] = useState<NeedSlot | null>(null)
  const [printPto, setPrintPto] = useState<PtoRequest | null>(null)
  const [moreOpen, setMoreOpen] = useState(false)
  const [healthOpen, setHealthOpen] = useState(false)
  const [guideStep, setGuideStep] = useState<number | null>(null)
  const [walkthroughOpen, setWalkthroughOpen] = useState(false)
  const [preview, setPreview] = useState<PreviewSession | null>(null)
  const [announcements, setAnnouncements] = useState<Announcement[]>(() =>
    isLive && live ? live.initialAnnouncements : loadAnnouncements(),
  )
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() =>
    isLive && live ? live.initialChat : loadChatMessages(),
  )
  const chatPreview = isLive ? chatMessages : loadChatMessages()
  const [joinCodes, setJoinCodes] = useState<StoredJoinCodes | undefined>(() =>
    isLive && live ? live.initialJoinCodes : undefined,
  )
  const [workspace, setWorkspace] = useState<LiveWorkspace>(() =>
    isLive && live ? ((live.initialWorkspace ?? {}) as LiveWorkspace) : {},
  )
  const lastAssignments = useRef(state.assignments)
  const lastApplied = useRef('')
  const persistBusy = useRef(false)
  const persistPaused = useRef(false)
  const [emailHold, setEmailHold] = useState(true)
  const facilityName = isLive && live ? live.facilityName : FACILITY_NAME
  const facilityBeds = isLive && live ? live.beds : FACILITY_BEDS
  const [emailPrefs, setEmailPrefs] = useState<Record<string, boolean>>(() => loadEmailAlertPrefs())
  const [emailLog, setEmailLog] = useState<EmailDeliveryResult[]>(() => loadEmailAlertLog())
  const [emailSheetOpen, setEmailSheetOpen] = useState(false)
  const seenNeedKeys = useRef<Map<string, Set<string>> | null>(null)
  const emailSendStore = useRef(createLocalEmailSendStore())

  const census = state.censusByDate[date] ?? (isLive ? 0 : STARTING_CENSUS)
  const liveRules = facilityRulesFromLive(live?.rulesMode, live?.customMinimums)
  const metrics = useMemo(
    () => dayMetrics(state.assignments, date, census, state.extraHours),
    [state.assignments, date, census, state.extraHours],
  )
  const boards = useMemo(
    () =>
      isLive
        ? applyLiveNeedPolicy(state.assignments, date, census, {
            rulesMode: live?.rulesMode ?? 'pa',
            customMinimums: live?.customMinimums as { houseRn?: number; lpn?: Partial<Record<'1' | '2' | '3', number>>; cna?: Partial<Record<'1' | '2' | '3', number>> },
          }, floorFilter)
        : buildDayBoards(state.assignments, date, floorFilter),
    [state.assignments, date, floorFilter, isLive, census, live?.rulesMode, live?.customMinimums],
  )
  const groupedCallOffs = useMemo(() => groupCallOffs(state.callOffs), [state.callOffs])
  const calendarMonth = state.calendarMonth ?? (isLive ? monthKeyFromIso(date) : DEMO_MONTH)
  const monthNeeds = useMemo(
    () => countMonthNeeds(state.assignments, datesInMonth(calendarMonth), state.censusByDate),
    [state.assignments, calendarMonth, state.censusByDate],
  )
  const paByShift = useMemo(
    () => (isLive ? evaluateFacilityDay(state.assignments, date, census, liveRules) : evaluateFacilityDay(state.assignments, date, census, { rulesMode: 'pa' })),
    [state.assignments, date, census, isLive, liveRules],
  )
  const paPpd = useMemo(
    () => (isLive ? evaluateFacilityPpd(metrics.ppd, census, metrics.totalHours, liveRules) : evaluateFacilityPpd(metrics.ppd, census, metrics.totalHours, { rulesMode: 'pa' })),
    [metrics.ppd, census, metrics.totalHours, isLive, liveRules],
  )
  const dayNeeds = useMemo(() => boards.flatMap((board) => board.needs), [boards])
  const visibleBoards = useMemo(() => filterBoardRows(boards, boardFilter, boardQuery), [boards, boardFilter, boardQuery])
  const pendingRequests = useMemo(() => pendingShiftRequests(state.shiftRequests), [state.shiftRequests])
  const pendingPto = useMemo(() => pendingPtoRequests(state.ptoRequests), [state.ptoRequests])
  const ratiosMet = useMemo(
    () => (['1', '2', '3'] as ShiftId[]).every((shift) => paByShift[shift].ok) && paPpd.ok,
    [paByShift, paPpd],
  )
  const trend = useMemo(
    () => complianceTrendForDate(state.assignments, date, state.censusByDate, state.extraHours),
    [state.assignments, date, state.censusByDate, state.extraHours],
  )
  const notificationCount = pendingRequests.length + pendingPto.length + (chatSeen ? 0 : 1)
  const notificationHint =
    pendingPto.length > 0
      ? `${pendingPto.length} PTO request${pendingPto.length === 1 ? '' : 's'} waiting`
      : pendingRequests.length > 0
        ? `${pendingRequests.length} shift request${pendingRequests.length === 1 ? '' : 's'} waiting`
        : chatSeen
          ? 'No new alerts.'
          : 'Unread Team Chat messages'
  const effectiveView = preview ? previewViewForStaff(preview.staff) : view
  const [accountEmails, setAccountEmails] = useState<Record<string, string>>(() => loadAccountEmails())
  const emailAccounts = useMemo(
    () => staffEmailAccounts(staffDirectoryFromAssignments(state.assignments), emailPrefs, accountEmails),
    [state.assignments, emailPrefs, accountEmails],
  )
  const viewerEmailAccount = preview
    ? emailAccounts.find((item) => item.id === preview.staff.id)
    : emailAccounts.find((item) => (effectiveView === 'agency' ? item.agency : !item.agency))
  const viewerEmail = viewerEmailAccount?.email ?? (view === 'admin' ? 'shannon@bigshiftenergy.app' : '')
  const viewerEmailId = viewerEmailAccount?.id ?? 'demo-admin'
  const viewerEmailEnabled = emailPrefs[viewerEmailId] !== false
  const lastEmailDelivery = emailLog[0] ?? null
  const staffPortal = isLive && (effectiveView === 'inhouse' || effectiveView === 'agency')
  const visibleTabs = [
    ...TABS.filter((item) => item.views.includes(effectiveView) || (isLive && item.id === 'chat')),
    ...(staffPortal
      ? [
          { id: 'myschedule' as const, label: 'My Schedule', views: ['inhouse', 'agency'] as DemoView[] },
          { id: 'openshifts' as const, label: 'Open Shifts', views: ['inhouse', 'agency'] as DemoView[] },
        ]
      : []),
  ]
  const canManageBoard = !preview && (view === 'admin' || view === 'supervisor')
  const isAgencyView = effectiveView === 'agency' || previewHidesPto(preview?.staff)
  const readOnlyPreview = previewIsReadOnly(preview)
  const selectedDate = describeDate(date)

  const monthDates = useMemo(() => datesInMonth(calendarMonth), [calendarMonth])
  const monthStatus = useMemo(() => {
    const status: Record<string, { ppdOk: boolean; ratiosOk: boolean }> = {}
    for (const iso of monthDates) {
      const dayCensus = state.censusByDate[iso] ?? (isLive ? 0 : STARTING_CENSUS)
      const day = dayMetrics(state.assignments, iso, dayCensus, state.extraHours)
      const ratios = isLive
        ? evaluateFacilityDay(state.assignments, iso, dayCensus, liveRules)
        : evaluateFacilityDay(state.assignments, iso, dayCensus, { rulesMode: 'pa' })
      const ppd = isLive
        ? evaluateFacilityPpd(day.ppd, dayCensus, day.totalHours, liveRules)
        : evaluateFacilityPpd(day.ppd, dayCensus, day.totalHours, { rulesMode: 'pa' })
      status[iso] = {
        ppdOk: ppd.ok,
        ratiosOk: (['1', '2', '3'] as ShiftId[]).every((shift) => ratios[shift].ok),
      }
    }
    return status
  }, [monthDates, state.assignments, state.censusByDate, state.extraHours, isLive, liveRules])
  const monthOpenNeeds = useMemo(() => {
    if (!isLive) return collectOpenNeeds(state.assignments, monthDates)
    return monthDates.flatMap((iso) =>
      applyLiveNeedPolicy(state.assignments, iso, state.censusByDate[iso] ?? 0, liveRules).flatMap((board) => board.needs),
    )
  }, [state.assignments, monthDates, isLive, state.censusByDate, liveRules])

  useEffect(() => {
    const diff = diffNewlyOpenedNeeds(seenNeedKeys.current, monthOpenNeeds, monthDates)
    seenNeedKeys.current = diff.next
    if (diff.closedKeys.length) emailSendStore.current.clearNeed(diff.closedKeys)
    if (!diff.fresh.length) return
    if (isLive) return
    const origin = typeof window === 'undefined' ? '' : window.location.origin
    const built = buildNeedAlertMessages(diff.fresh, emailAccounts, origin, emailSendStore.current)
    if (!built.messages.length) return
    const delivery = simulateDemoEmailDelivery(built.messages, built.skipped)
    setEmailLog(queueDemoEmailAlerts(delivery))
    showToast(delivery.feedback)
  }, [monthOpenNeeds, monthDates, emailAccounts, isLive])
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
    onRemove: canManageBoard ? (person: Assignment) => removeStaff(person) : undefined,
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
    readOnly: !canManageBoard || readOnlyPreview,
    onUrgentNeed: (slot: NeedSlot) => {
      setUrgentDraft(slot)
      openModal('urgent')
    },
    onPostAgency: (slot: NeedSlot, agencies: AgencyName[]) => postNeedToAgencies(slot, agencies),
  }

  useEffect(() => {
    if (isLive) return
    saveDemoState(state)
  }, [state, isLive])

  useEffect(() => {
    if (!isLive || !live) return
    const handle = window.setTimeout(() => {
      if (persistPaused.current) return
      persistBusy.current = true
      void live.persist({
        state,
        announcements,
        chat: chatMessages,
        inviteCodes: joinCodes ?? live.initialJoinCodes,
        workspace: workspace as Record<string, unknown>,
      }).finally(() => {
        persistBusy.current = false
        lastApplied.current = JSON.stringify({
          state,
          announcements,
          chat: chatMessages,
          workspace,
        })
      })
    }, 250)
    return () => window.clearTimeout(handle)
  }, [state, announcements, chatMessages, joinCodes, workspace, isLive, live])

  useEffect(() => {
    if (!isLive) return
    if (lastAssignments.current === state.assignments) return
    const previous = lastAssignments.current
    lastAssignments.current = state.assignments
    setWorkspace((current) => ({
      ...current,
      previousAssignments: previous,
      history: [
        { id: `hist-${Date.now()}`, at: new Date().toISOString(), summary: 'Schedule updated', beforeAssignments: previous },
        ...((current.history as { id: string; at: string; summary: string; beforeAssignments?: unknown }[] | undefined) ?? []),
      ].slice(0, 20),
      adminNotifications: [
        { id: `note-${Date.now()}`, summary: 'Schedule updated' },
        ...((current.adminNotifications as { id: string; summary: string; reviewed?: boolean }[] | undefined) ?? []),
      ].slice(0, 20),
    }))
  }, [state.assignments, isLive])

  useEffect(() => {
    if (!isLive || !live) return
    const incoming = JSON.stringify({
      state: live.initialState,
      announcements: live.initialAnnouncements,
      chat: live.initialChat,
      workspace: live.initialWorkspace,
    })
    if (!lastApplied.current) {
      lastApplied.current = incoming
      return
    }
    if (incoming === lastApplied.current || persistBusy.current) return
    setState(live.initialState)
    setAnnouncements(live.initialAnnouncements)
    setChatMessages(live.initialChat)
    setJoinCodes(live.initialJoinCodes)
    setWorkspace((live.initialWorkspace ?? {}) as LiveWorkspace)
    lastAssignments.current = live.initialState.assignments
    lastApplied.current = incoming
  }, [isLive, live])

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
    if (isLive) {
      setState((current) => ({
        ...current,
        calendarMonth: monthKeyFromIso(next),
        censusByDate: {
          ...current.censusByDate,
          [next]: current.censusByDate[next] ?? 0,
        },
      }))
      return
    }
    setState((current) => ensureDateRoster(current, next))
  }

  function resetDemo() {
    if (isLive && live) {
      live.onSignOut()
      return
    }
    clearDemoState()
    setState(createSeedState())
    setDate(demoToday(datesInMonth(DEMO_MONTH)))
    setTab('dashboard')
    setFloorFilter('all')
    setMobileShift('1')
    setFillSlot(null)
    setAddFloor('1st Floor')
    setModal(null)
    setChatSeen(false)
    setView('admin')
    setUrgentDraft(null)
    setPrintPto(null)
    setPreview(null)
    setMoreOpen(false)
    setHealthOpen(false)
    setGuideStep(null)
    setEmailSheetOpen(false)
    setAnnouncements(isLive && live ? live.initialAnnouncements : loadAnnouncements())
    clearEmailAlertStorage()
    clearJoinCodes()
    setEmailPrefs({})
    setEmailLog([])
    seenNeedKeys.current = null
    emailSendStore.current = createLocalEmailSendStore()
    showToast('Demo data reset to the Oakridge Meadows sample.')
  }

  function recordEmailDelivery(result: EmailDeliveryResult) {
    setEmailLog(queueDemoEmailAlerts(result))
    showToast(result.feedback)
  }

  function postAnnouncement(input: { title: string; body: string; priority: 'normal' | 'urgent'; attachments?: Announcement['attachments'] }) {
    const origin = typeof window === 'undefined' ? '' : window.location.origin
    const id = `ann-live-${Date.now()}`
    const built = isLive ? null : buildAnnouncementAlertMessages({ ...input, id }, emailAccounts, origin, '', emailSendStore.current)
    const delivery = built ? simulateDemoEmailDelivery(built.messages, built.skipped) : null
    const next: Announcement = {
      id,
      title: input.title,
      body: input.body,
      priority: input.priority,
      createdAt: new Date().toISOString(),
      emailAlertStatus: isLive ? 'Automatic email alerts are paused.' : delivery?.feedback,
      attachments: input.attachments,
    }
    setAnnouncements((current) => {
      const items = [next, ...current]
      if (!isLive) saveAnnouncements(items)
      return items
    })
    if (delivery) recordEmailDelivery(delivery)
  }

  function toggleViewerEmailAlerts() {
    setEmailPrefs((current) => {
      const next = { ...current, [viewerEmailId]: current[viewerEmailId] === false }
      saveEmailAlertPrefs(next)
      return next
    })
  }

  function approveShiftRequest(request: ShiftRequest) {
    if (preview) return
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
    if (preview) return
    if (isLive && live?.onSwitchView) {
      live.onSwitchView(appViewForDemoView(next))
      return
    }
    setView(next)
    const allowed = TABS.filter((item) => item.views.includes(next)).map((item) => item.id)
    if (!allowed.includes(tab)) setTab(next === 'admin' || next === 'supervisor' ? 'dashboard' : 'board')
  }

  function startPreview(staff: PreviewStaff) {
    setPreview({ active: true, staff, adminView: view })
    setView(previewViewForStaff(staff))
    setTab('board')
    setMoreOpen(false)
  }

  function exitPreview() {
    if (!preview) return
    setView(preview.adminView)
    setPreview(null)
    setTab('accounts')
  }

  function goTab(next: string) {
    setMoreOpen(false)
    if (next === 'more') {
      setMoreOpen(true)
      return
    }
    setTab(next as DemoTab)
    if (next === 'chat') setChatSeen(true)
    if (next !== 'chat') setChatThreadOpen(false)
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
    if (preview) return
    const request = createPtoRequest(input)
    setState((current) => ({ ...current, ptoRequests: [request, ...current.ptoRequests] }))
    showToast(`${request.kind} request submitted for ${request.staffName}.`)
  }

  function amendPto(
    request: PtoRequest,
    patch: {
      kind: PtoKind
      startDate: string
      endDate: string
      shift: ShiftId
      decisionNote: string
      restoreRemovedShifts: boolean
    },
  ) {
    if (preview || view !== 'admin') return
    const editedBy = live?.userName || 'Administrator'
    const editedAt = new Date().toLocaleDateString('en-US', { timeZone: 'America/New_York' })
    setState((current) => amendApprovedPto(current, request.id, { ...patch, editedBy, editedAt }))
    showToast(`${request.staffName} approved time off was amended. Board, PA ratios, open shifts, and live PPD updated.`)
  }

  function approvePto(request: PtoRequest, decisionNote?: string) {
    if (preview) return
    setState((current) => applyApprovedPto(current, { ...request, decisionNote: decisionNote ?? request.decisionNote }))
    if (request.startDate !== date) selectDate(request.startDate)
    setTab('board')
    showToast(`${request.staffName} ${request.kind} approved. Board, PA ratios, open shifts, and live PPD updated.`)
  }

  function signPto(request: PtoRequest, png: string) {
    const signer = live?.userName || 'Administrator'
    const title = /^shannon gray$/i.test(signer) ? 'Assistant Director of Nursing' : (view === 'supervisor' ? 'RN Supervisor' : 'Administrator')
    setState((current) => ({
      ...current,
      ptoRequests: current.ptoRequests.map((item) => item.id === request.id ? {
        ...item,
        adminSignature: png,
        adminSignerName: signer,
        adminSignerTitle: title,
        adminSignedAt: new Date().toLocaleString('en-US', { timeZone: 'America/New_York' }) + ' ET',
        adminSignatureVoid: false,
        adminSignatureVoidReason: '',
      } : item),
    }))
    showToast('Approval signed.')
  }

  function acknowledgePto(request: PtoRequest, png: string) {
    setState((current) => ({
      ...current,
      ptoRequests: current.ptoRequests.map((item) => item.id === request.id ? {
        ...item,
        employeeSignature: png,
        employeeSignedAt: new Date().toLocaleString('en-US', { timeZone: 'America/New_York' }) + ' ET',
      } : item),
    }))
    showToast('Acknowledgment saved.')
  }

  async function emailSignedPto(request: PtoRequest) {
    if (!request.staffEmail) return
    if (request.signedEmailSentAt && !window.confirm('This signed approval was already emailed. Resend it?')) return
    if (isLive) {
      const response = await fetch('/api/pto/email-signed', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          id: request.id,
          email: request.staffEmail,
          confirmResend: Boolean(request.signedEmailSentAt),
          staffName: request.staffName,
          role: request.role,
          kind: request.kind,
          dates: `${request.startDate} – ${request.endDate}`,
          shift: request.shift,
          zone: request.zone,
          note: request.note,
          signaturePng: request.adminSignature,
          signerName: request.adminSignerName,
          signerTitle: request.adminSignerTitle,
          signedAt: request.adminSignedAt,
          amendmentLine: request.amendments?.length
            ? `Amended by ${request.amendments[request.amendments.length - 1].editedBy} on ${request.amendments[request.amendments.length - 1].editedAt}: ${request.amendments[request.amendments.length - 1].oldStartDate} -> ${request.amendments[request.amendments.length - 1].newStartDate}`
            : '',
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        showToast(data.error || 'Email was not sent.')
        return
      }
    }
    setState((current) => ({
      ...current,
      ptoRequests: current.ptoRequests.map((item) => item.id === request.id ? {
        ...item,
        signedEmailSentAt: new Date().toISOString(),
        signedEmailRecipient: request.staffEmail,
      } : item),
    }))
    showToast(isLive ? `Signed approval emailed to ${request.staffEmail}.` : `Manual email recorded for ${request.staffEmail}. Demo mode does not send mail.`)
  }

  function declinePto(request: PtoRequest, decisionNote?: string) {
    setState((current) => ({
      ...declinePtoRequest(current, request.id),
      ptoRequests: declinePtoRequest(current, request.id).ptoRequests.map((item) =>
        item.id === request.id ? {
          ...item,
          decisionNote: decisionNote ?? item.decisionNote,
          adminSignatureVoid: Boolean(item.adminSignature),
          adminSignatureVoidReason: item.adminSignature ? 'Request denied' : '',
        } : item,
      ),
    }))
    showToast(`${request.staffName} ${request.kind} declined.`)
  }

  function cancelPto(request: PtoRequest) {
    setState((current) => ({
      ...current,
      ptoRequests: current.ptoRequests.filter((item) => item.id !== request.id),
    }))
    showToast(`${request.staffName} canceled the pending time-off request.`)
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
      staffId: input.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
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
      makeSyncEvent('cancel', `${agencyPortalLabel(post.agency)} request canceled: ${reason}`, post.agency, stampForDate(slot.date)),
    )
    return {
      ...current,
      assignments: [...current.assignments, assignment],
      agencyPosts: canceled.posts,
      urgentNeeds: closeUrgentForSlot(current.urgentNeeds, slot, filledBy),
      syncLog: [...events, ...current.syncLog],
    }
  }

  function fillNeed(slot: NeedSlot, person: { name: string; tag: CoverageTag; agencyName?: string; customTag?: string }) {
    const assignment = {
      ...assignmentFromNeed(slot, state.assignments, person, 'asg-fill'),
      hours: isLive ? (slot.window === 'full' ? 7.5 : 4) : undefined,
      agencyName: person.agencyName,
      customTag: person.customTag,
    }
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
            `Posted ${slot.role} ${slot.timeLabel} to ${agencyPortalList(fresh.map((post) => post.agency))}.`,
            undefined,
            postedAt,
          ),
          ...current.syncLog,
        ],
      }
    })
    showToast(`Posted ${slot.role} · ${slot.timeLabel} to ${agencyPortalList(agencies)}.`)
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
              `Posted ${slot.role} ${slot.timeLabel} to ${agencyPortalList(fresh.map((item) => item.agency))}.`,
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
              `Standing buffer posted for ${shift.label}: +${buffer.lpn} LPN / +${buffer.cna} CNA on ${agencyPortalList(agencies)}.`,
              undefined,
              postedAt,
            ),
          )
        }
      }
      return { ...current, agencyPosts: nextPosts, syncLog: events }
    })
    showToast(`Open shifts posted to ${agencyPortalList(agencies)}.`)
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
      const portal = agencyPortalLabel(post.agency)
      const name = pool.find((item) => !busy.has(item)) ?? `${portal} pickup`
      const assignment = assignmentFromPost(post, name)
      const filledPosts = current.agencyPosts.map((item) =>
        item.id === post.id ? { ...item, status: 'filled' as const, filledBy: name } : item,
      )
      const canceled = post.buffer
        ? cancelDuplicatePosts(filledPosts, post, `${portal} buffer filled by ${name}`, post.id)
        : cancelDuplicatePosts(filledPosts, post, `${portal} filled by ${name}`, post.id)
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
              ? `${portal} buffer pickup: ${name} added extra ${post.role} coverage on ${post.timeLabel}.`
              : `${portal} pickup: ${name} covered ${post.role} ${post.timeLabel}.`,
            post.agency,
            at,
          ),
          ...canceled.canceled.map((item) =>
            makeSyncEvent('cancel', `${agencyPortalLabel(item.agency)} duplicate canceled after ${portal} fill.`, item.agency, at),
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
      const events = [makeSyncEvent('sync', `Hourly agency portal sync ran for ${selectedDate.label}.`, undefined, at)]
      const agencyPosts = current.agencyPosts.map((post) => {
        if (post.status !== 'open' || post.date !== date) return post
        if (post.buffer) {
          if (!current.buffersByShift[post.shift].enabled) {
            events.push(
              makeSyncEvent('cancel', `${agencyPortalLabel(post.agency)} buffer canceled; standing buffer is off.`, post.agency, at),
            )
            return { ...post, status: 'canceled' as const, canceledReason: 'Standing buffer paused' }
          }
          return post
        }
        if (!openNeedStillPresent(post, needs)) {
          events.push(
            makeSyncEvent('cancel', `${agencyPortalLabel(post.agency)} open request canceled; the shift is already covered.`, post.agency, at),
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

  function removeStaff(assignment: Assignment) {
    setState((current) => ({
      ...current,
      assignments: current.assignments.filter((item) => item.id !== assignment.id),
    }))
    showToast(`${assignment.name} removed from the shift. NEED appears only if minimums are no longer met.`)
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

  function applyRollover(mode: 'carry' | 'blank', excludeAgency: boolean) {
    const rolled = rolloverDemoMonth(state.assignments, state.censusByDate, calendarMonth, { mode, excludeAgency })
    setState((current) => ({
      ...current,
      assignments: rolled.assignments,
      censusByDate: rolled.censusByDate,
      calendarMonth: rolled.targetMonth,
      scheduleLabel: `${monthLabel(rolled.targetMonth)} ${mode === 'blank' ? 'blank layout' : 'carried rotation'}`,
    }))
    setDate(rolled.dates[0] ?? `${rolled.targetMonth}-01`)
    setModal(null)
    setTab('calendar')
    showToast(`${monthLabel(rolled.targetMonth)} started. Open NEED rows queue email alerts.`)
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
      staffId: assignment.staffId,
      role: assignment.role,
      date: assignment.date,
      shift: assignment.shift,
      zone: assignment.zone,
      source: 'live',
      kind,
      hours: assignment.hours ?? (assignment.length === 0.5 ? 4 : 7.5),
      agencyName: assignment.agencyName,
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

  function updateCensus(nextCensus: number, following = false) {
    setState((current) => {
      const censusByDate = { ...current.censusByDate, [date]: nextCensus }
      if (following) {
        for (const iso of dateIds) {
          if (iso >= date) censusByDate[iso] = nextCensus
        }
      }
      return { ...current, censusByDate }
    })
    setModal(null)
    showToast(
      following
        ? `Census updated to ${nextCensus} for this day and following days.`
        : `Census updated to ${nextCensus} for this day only. PPD recalculated.`,
    )
  }

  function exportSheet() {
    const csv = zoneSheetCsv(state.assignments, date, census, state.extraHours, facilityName)
    downloadTextFile(`${isLive ? 'daily-staffing-sheet' : 'oakridge-daily-staffing-sheet'}-${date}.csv`, csv, 'text/csv;charset=utf-8')
    showToast('Daily staffing sheet downloaded.')
  }

  const dateIds = isLive ? adjacentMonthDates(calendarMonth) : state.calendarMonth ? datesInMonth(state.calendarMonth) : datesInMonth(DEMO_MONTH)
  const today = isLive ? todayIso() : demoToday(dateIds)
  const showDashboard = visibleTabs.some((item) => item.id === 'dashboard')
  const railItems: NavItem[] = [
    ...(showDashboard ? [{ id: 'dashboard', label: 'Dashboard', fullLabel: 'Dashboard' }] : []),
    { id: 'board', label: 'Daily', fullLabel: 'Daily Schedule' },
    { id: 'calendar', label: 'Monthly', fullLabel: 'Monthly Schedule' },
    ...(canManageBoard || effectiveView === 'admin' || effectiveView === 'supervisor'
      ? [{ id: 'requests', label: 'Requests', fullLabel: 'Shift Requests', badge: pendingRequests.length || '', testId: 'tab-requests', railTestId: 'rail-requests' }]
      : []),
    ...(!isAgencyView
      ? [{ id: 'pto', label: 'PTO', fullLabel: 'PTO Requests', badge: pendingPto.length || '', testId: 'tab-pto', railTestId: 'rail-pto' }]
      : []),
    ...(effectiveView === 'admin' && !preview ? [{ id: 'accounts', label: 'Accounts', fullLabel: 'Accounts', testId: 'tab-accounts', railTestId: 'rail-accounts' }] : []),
    { id: 'announcements', label: 'News', fullLabel: 'Announcements', testId: 'tab-announcements', railTestId: 'rail-announcements' },
    ...(effectiveView === 'admin' || effectiveView === 'supervisor' || isLive
      ? [{ id: 'chat', label: 'Chat', fullLabel: 'Team Chat', badge: chatSeen ? '' : '•', testId: 'tab-chat', railTestId: 'rail-chat' }]
      : []),
    ...(effectiveView === 'admin' && !preview ? [{ id: 'calloffs', label: 'Call-Offs', fullLabel: 'Call-Off Log' }] : []),
    ...(effectiveView === 'admin' && !preview ? [{ id: 'review', label: 'Review', fullLabel: 'Change Review', testId: 'tab-review', railTestId: 'rail-review' }] : []),
    ...(staffPortal ? [{ id: 'myschedule', label: 'My Schedule', fullLabel: 'My Schedule' }, { id: 'openshifts', label: 'Open Shifts', fullLabel: 'Open Shifts' }] : []),
  ]
  const bottomItems: NavItem[] = showDashboard
    ? [
        { id: 'dashboard', label: 'Dashboard' },
        { id: 'board', label: 'Daily' },
        { id: 'calendar', label: 'Monthly' },
        { id: 'requests', label: 'Requests', badge: pendingRequests.length || '', testId: 'tab-requests' },
        { id: 'more', label: 'More', badge: pendingPto.length || pendingRequests.length ? '•' : '' },
      ]
    : [
        { id: 'board', label: 'Daily' },
        { id: 'calendar', label: 'Monthly' },
        ...(staffPortal ? [{ id: 'myschedule', label: 'Mine' }, { id: 'openshifts', label: 'Open' }] : []),
        ...(!isAgencyView
          ? [{ id: 'pto', label: 'PTO', badge: pendingPto.length || '', testId: 'tab-pto' }]
          : [{ id: 'announcements', label: 'News' }]),
        ...(staffPortal ? [] : [{ id: 'announcements', label: 'News' }]),
        { id: 'more', label: 'More' },
      ].filter((item, index, list) => list.findIndex((entry) => entry.id === item.id) === index)
  const moreItems: NavItem[] = [
    ...(!isAgencyView ? [{ id: 'pto', label: 'PTO', fullLabel: 'PTO Requests', badge: pendingPto.length || '', testId: 'more-pto' }] : []),
    ...(effectiveView === 'admin' && !preview ? [{ id: 'accounts', label: 'Accounts', fullLabel: 'Accounts', testId: 'more-accounts' }] : []),
    { id: 'announcements', label: 'News', fullLabel: 'Announcements', testId: 'more-announcements' },
    ...(effectiveView === 'admin' || effectiveView === 'supervisor' || isLive
      ? [{ id: 'chat', label: 'Chat', fullLabel: 'Team Chat', badge: chatSeen ? '' : '•', testId: 'more-chat' }]
      : []),
    ...(effectiveView === 'admin' && !preview ? [{ id: 'calloffs', label: 'Call-Offs', fullLabel: 'Call-Off Log' }] : []),
    ...(effectiveView === 'admin' && !preview ? [{ id: 'review', label: 'Review', fullLabel: 'Change Review', testId: 'more-review' }] : []),
    ...(staffPortal ? [{ id: 'myschedule', label: 'Mine', fullLabel: 'My Schedule' }] : []),
  ]
  const navActive = moreOpen ? 'more' : tab

  return (
    <div className={`demo-shell hp-shell${tab === 'chat' ? ' chat-open' : ''}${chatThreadOpen ? ' chat-thread-open' : ''}`}>
      {preview ? (
        <div className="preview-banner" data-testid="preview-banner">
          <span>{previewBannerText(preview.staff)}</span>
          <button type="button" data-testid="exit-preview" onClick={exitPreview}>
            Exit Preview
          </button>
        </div>
      ) : null}
      {!isLive ? (
        <div className="demo-exit-bar" data-testid="demo-exit-bar">
          <Link to="/" data-testid="exit-demo">
            Exit Demo
          </Link>
          <div className="hero-actions">
            {shouldHidePurchaseUi() ? null : (
              <>
                <Link className="btn btn-ghost btn-small" to="/onboarding?plan=standard">
                  Start a trial
                </Link>
                <a className="btn btn-ghost btn-small" href="/#pricing">
                  See plans on the website
                </a>
              </>
            )}
            <button className="btn btn-ghost btn-small" type="button" onClick={() => setWalkthroughOpen(true)}>
              Request a walkthrough
            </button>
          </div>
        </div>
      ) : null}
      <header className="hp-header">
        <div className="hp-header-row">
          <div className="hp-brand">
            <BrandWordmark variant="horizontal" tone="dark" className="hp-wordmark" />
            <span className="demo-tag">{isLive ? 'Live' : 'Demo'}</span>
          </div>
          <DateSwitcher dates={dateIds} date={date} today={today} onChange={selectDate} />
          <div className="hp-header-spacer" />
          {view === 'admin' && !preview ? <PdfButton onClick={() => openModal('zone')} /> : null}
          <button
            className="hp-icon-btn hp-alerts-btn"
            type="button"
            data-testid="email-alerts-bell"
            onClick={() => setEmailSheetOpen(true)}
          >
            Alerts
          </button>
          {!preview && !isLive ? (
            <div className="view-switch hp-view-switch" aria-label="Demo role views">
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
          ) : null}
          {isLive && live && !preview && (live.views?.length ?? 0) > 1 ? (
            <>
              <span className="hp-user-chip" data-testid="active-view-label">
                {live.userName} · {viewLabel(live.appView ?? appViewForDemoView(view), live.membershipRole)}
              </span>
              <ViewToggle
                views={live.views ?? []}
                view={live.appView ?? appViewForDemoView(view)}
                role={live.membershipRole}
                onChange={(next) => switchView(demoViewForAppView(next))}
              />
            </>
          ) : null}
          {isLive && live && live.facilities.length > 1 ? (
            <select
              className="hp-icon-btn"
              aria-label="Switch building"
              data-testid="facility-switcher"
              value={live.facilityId}
              onChange={(event) => live.onSwitchFacility(event.target.value)}
            >
              {live.facilities.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          ) : null}
          {!isLive ? (
            <button className="hp-icon-btn" type="button" data-testid="demo-guide-open" onClick={() => setGuideStep(0)}>
              Guide
            </button>
          ) : null}
          {isLive && view === 'admin' && !preview && !shouldHidePurchaseUi() ? (
            <a className="hp-icon-btn" href="/billing">
              Billing
            </a>
          ) : null}
          <button className="hp-icon-btn" type="button" onClick={resetDemo}>
            {isLive ? 'Sign out' : 'Reset'}
          </button>
        </div>
        <HealthBar census={census} ppd={metrics.ppd} ratiosMet={ratiosMet} ppdLabel={ppdContextLabel(date, today)} onOpen={() => setHealthOpen(true)} />
      </header>
      {guideStep !== null ? (
        <DemoGuide
          step={guideStep}
          onStep={setGuideStep}
          onClose={() => setGuideStep(null)}
          onGo={(next, openHealth) => {
            goTab(next)
            if (openHealth) setHealthOpen(true)
          }}
        />
      ) : null}

      <div className="hp-body">
        <SideRail items={railItems} active={navActive} onSelect={goTab} />
        <main className="hp-main demo-main">
        <p className="demo-facility">
          {facilityName} · {facilityBeds} beds · {selectedDate.weekday}
        </p>

        {tab === 'board' ? (
          <>
            <div className="daily-actions">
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
              {view === 'admin' && !preview ? (
                <>
                  <button className="btn btn-ghost btn-small" type="button" onClick={() => openModal('hours')}>
                    Add Hours
                  </button>
                  <button className="btn btn-ghost btn-small" type="button" onClick={() => openModal('census')}>
                    Update Census
                  </button>
                  <button className="btn btn-ghost btn-small" type="button" onClick={exportSheet}>
                    Export Sheet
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
            </div>
            <div className="floor-filter board-filters" aria-label="Staffing filters">
              {(['all', 'needs', 'agency', 'RN', 'LPN', 'CNA'] as BoardFilter[]).map((item) => (
                <button
                  key={item}
                  className={`text-tab${boardFilter === item ? ' active' : ''}`}
                  type="button"
                  data-testid={`board-filter-${item}`}
                  onClick={() => setBoardFilter(item)}
                >
                  {item === 'all' ? 'All' : item === 'needs' ? 'Needs Only' : item === 'agency' ? 'Agency' : item}
                </button>
              ))}
              {(['all', ...FLOORS] as FloorFilter[]).map((item) => (
                <button
                  key={item}
                  className={`text-tab${floorFilter === item ? ' active' : ''}`}
                  type="button"
                  onClick={() => setFloorFilter(item)}
                >
                  {item === 'all' ? 'All floors' : item}
                </button>
              ))}
              <label className="roster-search">
                Staff search
                <input value={boardQuery} onChange={(event) => setBoardQuery(event.target.value)} placeholder="Search staff" aria-label="Search staff" />
              </label>
              <button
                className="btn btn-ghost btn-small"
                type="button"
                data-testid="reset-board-filters"
                onClick={() => {
                  setBoardFilter('all')
                  setBoardQuery('')
                  setFloorFilter('all')
                }}
              >
                Reset filters
              </button>
            </div>
            <UrgentNeedBanner
              alerts={state.urgentNeeds.filter((alert) => alert.date === date)}
              onPickup={readOnlyPreview ? () => undefined : pickupUrgentNeed}
            />
            {!boardHasVisibleRows(visibleBoards) ? (
              <p className="muted" data-testid="board-empty-state">
                {boardFilter === 'needs' && !boardQuery
                  ? 'All staffing needs are covered. No open staffing needs for the selected shift and filters.'
                  : 'No staff match this search or filter.'}
              </p>
            ) : (
              <ThreeShiftBoard
                boards={visibleBoards}
                mobileShift={mobileShift}
                onMobileShift={setMobileShift}
                actions={staffingActions}
                paByShift={paByShift}
                focusShift
              />
            )}
          </>
        ) : null}

        {tab === 'calendar' ? (
          <section className="panel calendar-panel page-panel" data-testid="monthly-schedule">
            <div className="preview-top page-panel-head">
              <div>
                <p className="dash-section-kicker">Month view</p>
                <h2>Monthly Schedule</h2>
                <p className="page-panel-copy">
                  {state.scheduleLabel ? `${state.scheduleLabel} · ` : ''}
                  Live open-shift counts recompute from the Daily Schedule. Click a day to open that board.
                </p>
              </div>
              {view === 'admin' && !preview ? (
                <div className="email-preview-actions">
                  <button className="btn btn-ghost btn-small" type="button" data-testid="upload-master-schedule" onClick={() => openModal('schedule')}>
                    Upload Schedule
                  </button>
                  <button className="btn btn-ghost btn-small" type="button" data-testid="month-rollover" onClick={() => openModal('rollover')}>
                    Start {monthLabel(nextMonthKey(calendarMonth))}
                  </button>
                </div>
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
              statusByDate={monthStatus}
              onSelect={(iso) => {
                selectDate(iso)
                setTab('board')
              }}
            />
          </section>
        ) : null}

        {isLive && tab !== 'dashboard' && !showDashboard ? (
          <OutageWatchCard
            brief={
              workspace.outage ?? {
                status: 'all_clear',
                headline: 'No facility outages reported',
                summary: `${facilityName} systems are operating normally. This daily brief will update if weather, utilities, or building systems need attention.`,
                impacts: [],
                prepSteps: [],
              }
            }
            facilityName={facilityName}
            canEdit={view === 'admin' && !preview}
            onSave={(brief: OutageBrief) => setWorkspace((current) => ({ ...current, outage: brief }))}
          />
        ) : null}

        {tab === 'dashboard' && showDashboard ? (
          <DashboardHome
            metrics={metrics}
            paPpd={paPpd}
            ratiosMet={ratiosMet}
            needs={dayNeeds}
            notificationCount={effectiveView === 'admin' ? ((workspace.adminNotifications ?? []).filter((item) => !item.reviewed).length) : notificationCount}
            notificationHint={notificationHint}
            trend={trend}
            announcements={announcements}
            chatPreview={chatPreview}
            date={date}
            today={today}
            supervisor={effectiveView === 'supervisor'}
            admin={effectiveView === 'admin'}
            outage={
              isLive
                ? workspace.outage ?? {
                    status: 'all_clear',
                    headline: 'No facility outages reported',
                    summary: `${facilityName} systems are operating normally. This daily brief will update if weather, utilities, or building systems need attention.`,
                    impacts: [],
                    prepSteps: [],
                  }
                : undefined
            }
            facilityName={facilityName}
            canEditOutage={view === 'admin' && !preview}
            onSaveOutage={(brief: OutageBrief) => setWorkspace((current) => ({ ...current, outage: brief }))}
            onOpenDaily={() => setTab('board')}
            onOpenNeed={(need) => {
              selectDate(need.date)
              setMobileShift(need.shift)
              setBoardFilter('needs')
              setTab('board')
            }}
            onOpenTab={(next) => setTab(next as typeof tab)}
            onOpenNotifications={() => setTab(effectiveView === 'admin' ? 'review' : pendingPto.length ? 'pto' : 'requests')}
            onOpenAnnouncements={() => setTab('announcements')}
            onOpenChat={() => {
              setTab('chat')
              setChatSeen(true)
            }}
          />
        ) : null}

        {isLive && (tab === 'openshifts' || tab === 'requests') && (staffPortal || canManageBoard) ? (
          <OpenShiftsBoard
            needs={monthOpenNeeds}
            staffRole={live?.staffRole ?? ''}
            onRequest={(need, portion) => {
              const request = {
                id: `pickup-${Date.now()}`,
                kind: 'pickup' as const,
                status: 'pending' as const,
                staffName: live?.userName || 'Staff request',
                role: need.role,
                date: need.date,
                shift: need.shift,
                zone: need.zone,
                window: (portion === 'full' ? 'full' : portion) as ShiftRequest['window'],
                timeLabel: need.timeLabel,
                note: portion === 'full' ? 'Full shift pickup · 7.5h' : 'Half shift pickup · 4.0h',
              }
              setState((current) => ({ ...current, shiftRequests: [request, ...current.shiftRequests] }))
              showToast('Pickup request sent for approval.')
            }}
          />
        ) : null}

        {tab === 'requests' && (canManageBoard || effectiveView === 'supervisor') ? (
          <section className="panel page-panel">
            <ShiftRequestQueue
              requests={state.shiftRequests}
              onApprove={approveShiftRequest}
              onDecline={declineRequest}
              readOnly={readOnlyPreview}
            />
          </section>
        ) : null}

        {tab === 'announcements' ? (
          <>
            <AnnouncementsPanel
              items={announcements}
              canPost={canManageBoard}
              onPost={postAnnouncement}
              allowAttachments={isLive}
            />
            {isLive && canManageBoard ? (
              <ManualEmailPanel
                hold={emailHold}
                onEmailAll={(subject, body) => {
                  void apiFetch('/api/email/all-staff', {
                    method: 'POST',
                    body: JSON.stringify({ subject, body }),
                  }, live?.facilityId)
                    .then((result) => {
                      const payload = result as { held?: boolean; feedback?: string }
                      setEmailHold(Boolean(payload.held))
                      showToast(payload.feedback || 'Email all staff queued.')
                    })
                    .catch((err: Error) => showToast(err.message))
                }}
              />
            ) : null}
          </>
        ) : null}

        {isLive && tab === 'calloffs' && view === 'admin' && !preview ? (
          <CallOffLogPanel records={state.callOffs} onChange={(callOffs) => setState((current) => ({ ...current, callOffs }))} />
        ) : null}

        {isLive && (tab === 'dashboard' || tab === 'board') ? (
          <StaffingNotesPanel
            date={date}
            notes={workspace.notes ?? []}
            canEdit={canManageBoard}
            canDelete={effectiveView === 'admin' && !preview}
            onChange={(notes) => setWorkspace((current) => ({ ...current, notes }))}
          />
        ) : null}

        {isLive && tab === 'accounts' ? (
          <LiveExtrasPanel
            facilityId={live?.facilityId ?? ''}
            month={calendarMonth}
            assignments={state.assignments}
            date={date}
            census={census}
            onDeleteMonth={() => {
              setState((current) => ({
                ...current,
                assignments: current.assignments.filter((item) => !item.date.startsWith(calendarMonth)),
                callOffs: current.callOffs.filter((item) => !item.date.startsWith(calendarMonth)),
              }))
              showToast(`Deleted ${calendarMonth} from this building.`)
            }}
          />
        ) : null}

        {isLive && tab === 'review' && view === 'admin' && !preview ? (
          <ChangeReviewPanel
            history={(workspace.history as { id: string; summary: string; undone?: boolean }[] | undefined) ?? []}
            notifications={(workspace.adminNotifications as { id: string; summary: string; reviewed?: boolean }[] | undefined) ?? []}
            onUndoChange={(id) => {
              const entry = (workspace.history as { id: string; beforeAssignments?: typeof state.assignments; undone?: boolean }[] | undefined)?.find((item) => item.id === id)
              if (!entry?.beforeAssignments) return
              setState((current) => ({ ...current, assignments: entry.beforeAssignments ?? current.assignments }))
              setWorkspace((current) => ({
                ...current,
                history: (current.history ?? []).map((item) => (item.id === id ? { ...item, undone: true } : item)),
              }))
              showToast('Change undone.')
            }}
            onReviewNotification={(id) => {
              setWorkspace((current) => ({
                ...current,
                adminNotifications: (current.adminNotifications ?? []).map((item) =>
                  item.id === id ? { ...item, reviewed: true } : item,
                ),
              }))
            }}
            onReviewAll={() => {
              setWorkspace((current) => ({
                ...current,
                adminNotifications: (current.adminNotifications ?? []).map((item) => ({ ...item, reviewed: true })),
              }))
            }}
          />
        ) : null}

        {isLive && tab === 'accounts' ? (
          <MasterRotationPanel
            rotations={workspace.rotations ?? []}
            month={calendarMonth}
            week1Sunday={workspace.week1Sunday ?? '2026-12-27'}
            onChange={(rotations) => setWorkspace((current) => ({ ...current, rotations }))}
            previewText={workspace.rotationPreview as string | undefined}
            onPreview={(rotation) => {
              const preview = previewRotationApply({
                rotation,
                assignments: state.assignments,
                ptoRequests: state.ptoRequests,
                shiftRequests: state.shiftRequests,
                month: calendarMonth,
                today: todayIso(),
                week1Sunday: workspace.week1Sunday ?? '2026-12-27',
              })
              setWorkspace((current) => ({
                ...current,
                rotationPreview: `Add ${preview.added.length}, remove ${preview.removed.length}, keep ${preview.keptPickups.length} pickups, skip PTO ${preview.ptoSkipped.join(', ') || 'none'}.`,
                rotationPreviewData: preview,
              }))
            }}
            onApply={(rotation) => {
              const preview = previewRotationApply({
                rotation,
                assignments: state.assignments,
                ptoRequests: state.ptoRequests,
                shiftRequests: state.shiftRequests,
                month: calendarMonth,
                today: todayIso(),
                week1Sunday: workspace.week1Sunday ?? '2026-12-27',
              })
              setState((current) => ({ ...current, assignments: applyRotationPreview(current.assignments, preview) }))
              setWorkspace((current) => ({
                ...current,
                notes: [
                  {
                    id: `rot-note-${Date.now()}`,
                    date: todayIso(),
                    body: `Master rotation applied for ${rotation.staffName}: added ${preview.added.length}, removed ${preview.removed.length}, kept ${preview.keptPickups.length} pickups.`,
                  },
                  ...(current.notes ?? []),
                ],
              }))
              showToast(`Master rotation applied for ${rotation.staffName}.`)
            }}
          />
        ) : null}

        {staffPortal && tab === 'myschedule' ? (
          <section className="panel page-panel" data-testid="my-schedule">
            <p className="dash-section-kicker">This week</p>
            <h2>My Schedule</h2>
            {(workspace.rotations ?? [])
              .filter((rotation) => rotation.staffName.trim().toLowerCase() === (preview?.staff.name ?? live?.userName ?? '').trim().toLowerCase())
              .map((rotation) => (
                <p key={rotation.staffName} className="muted" data-testid="staff-rotation-readonly">
                  My master rotation · Week 1 and Week 2 pattern is on file for {rotation.staffName}.
                </p>
              ))}
            <div className="staff-week-grid">
              {Array.from({ length: 7 }, (_, index) => {
                const start = new Date(`${todayIso()}T00:00:00Z`)
                start.setUTCDate(start.getUTCDate() - start.getUTCDay() + index)
                const iso = start.toISOString().slice(0, 10)
                const shifts = state.assignments.filter(
                  (item) => item.date === iso && item.name.trim().toLowerCase() === (preview?.staff.name ?? live?.userName ?? '').trim().toLowerCase(),
                )
                return (
                  <article key={iso} className="calloff-card">
                    <strong>{iso}</strong>
                    {shifts.length ? (
                      shifts.map((item) => (
                        <p key={item.id}>
                          {item.role} · {item.zone} · shift {item.shift}
                          {item.hours ? ` · ${item.hours}h` : ''}
                          {item.agencyName ? ` · ${item.agencyName}` : ''}
                          {item.customTag ? ` · ${item.customTag}` : item.tag ? ` · ${item.tag}` : ''}
                          {item.canceled ? ' · CANCELED' : ''}
                        </p>
                      ))
                    ) : (
                      <p className="muted">Off</p>
                    )}
                  </article>
                )
              })}
            </div>
          </section>
        ) : null}

        {!isLive && tab === 'calloffs' ? (
          <section className="panel page-panel">
            <p className="dash-section-kicker">Attendance</p>
            <h2>Call-Off Log</h2>
            <p className="page-panel-copy">Repeat and misspelled names are grouped automatically. A call-off or NCNS creates a NEED only when minimums drop.</p>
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
            view={effectiveView}
            defaultDate={date}
            onSubmit={submitPto}
            onApprove={approvePto}
            onDecline={declinePto}
            onCancel={isLive ? cancelPto : undefined}
            coveragePreview={
              isLive
                ? (request) => {
                    const covering = state.assignments.filter(
                      (item) => item.date === request.startDate && item.shift === request.shift && item.name !== request.staffName && !item.calledOff && !item.canceled,
                    ).length
                    return `Coverage preview: ${covering} other staff remain on ${request.startDate} shift ${request.shift} if this request is approved.`
                  }
                : undefined
            }
            readOnly={readOnlyPreview}
            onPrint={view === 'admin' && !preview ? (request) => {
              setPrintPto(request)
              openModal('pto-form')
            } : undefined}
            onSign={signPto}
            onAcknowledge={acknowledgePto}
            onEmail={emailSignedPto}
            onAmend={view === 'admin' && !preview ? amendPto : undefined}
            savedSignature={typeof localStorage === 'undefined' ? '' : localStorage.getItem('bse.signature') || ''}
            signerName={live?.userName || ''}
          />
        ) : null}

        {tab === 'accounts' && view === 'admin' && !preview ? (
          <AccountsPanel
            assignments={state.assignments}
            onCopied={showToast}
            onPreview={startPreview}
            initialCodes={joinCodes}
            onCodesChange={isLive ? setJoinCodes : undefined}
          />
        ) : null}

        {tab === 'chat' ? (
          <TeamChat
            persona={persona}
            onPersona={setPersona}
            urgentNeeds={state.urgentNeeds}
            onPickup={readOnlyPreview ? () => undefined : pickupUrgentNeed}
            onMobileThread={setChatThreadOpen}
            initialMessages={isLive ? chatMessages : undefined}
            persistMessages={isLive ? setChatMessages : undefined}
            threads={
              isLive
                ? liveChatThreads(
                    staffDirectoryFromAssignments(state.assignments).map((person) => ({
                      name: person.name,
                      role: person.role,
                      agency: person.agency,
                    })),
                  )
                : undefined
            }
            liveAccount={
              isLive
                ? {
                    id: live?.userName || 'staff',
                    name: live?.userName || 'Staff',
                    role: effectiveView === 'agency' ? 'Agency' : effectiveView === 'inhouse' ? live?.staffRole ?? 'CNA' : 'Admin',
                  }
                : undefined
            }
            onRefresh={
              isLive
                ? () => {
                    void live?.onRefresh?.().then(() => showToast('Team Chat refreshed from this building.'))
                  }
                : undefined
            }
          />
        ) : null}
        </main>
      </div>
      {tab === 'chat' && chatThreadOpen ? null : <BottomNav items={bottomItems} active={navActive} onSelect={goTab} />}
      {moreOpen ? (
        <MoreSheet
          items={moreItems}
          onSelect={goTab}
          onClose={() => setMoreOpen(false)}
          extra={
            <div className="hp-more-grid" style={{ marginTop: 10 }}>
              <button type="button" className="hp-more-item" onClick={() => setGuideStep(0)}>
                Optional Guide
              </button>
              <button type="button" className="hp-more-item" onClick={resetDemo}>
                {isLive ? 'Sign out' : 'Reset Demo'}
              </button>
            </div>
          }
        />
      ) : null}
      {emailSheetOpen ? (
        <EmailAlertsSheet
          email={viewerEmail}
          enabled={viewerEmailEnabled}
          lastDelivery={lastEmailDelivery}
          onToggle={toggleViewerEmailAlerts}
          onSaveEmail={(email) => {
            setAccountEmails(saveAccountEmail(viewerEmailId, email, accountEmails))
            showToast(email.trim() ? `Email saved as ${email.trim().toLowerCase()}.` : 'Email cleared for this account.')
          }}
          savedSignature={typeof localStorage === 'undefined' ? '' : localStorage.getItem('bse.signature') || ''}
          signerName={live?.userName || ''}
          onSaveSignature={view === 'admin' || view === 'supervisor' ? (png) => localStorage.setItem('bse.signature', png) : undefined}
          onClose={() => setEmailSheetOpen(false)}
        />
      ) : null}
      {healthOpen ? (
        <HealthSheet
          date={date}
          census={census}
          metrics={metrics}
          assignments={state.assignments}
          extraHours={state.extraHours}
          onClose={() => setHealthOpen(false)}
        />
      ) : null}

      {modal === 'add' ? (
        <AddStaffModal
          defaultFloor={addFloor}
          defaultShift={mobileShift}
          staffNames={[...new Set(state.assignments.filter((item) => item.kind !== 'agency').map((item) => item.name))]}
          onClose={() => setModal(null)}
          onSave={addStaff}
        />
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
          <PtoApprovalForm
            request={printPto}
            facilityName={facilityName}
            approvedBy={printPto.adminSignerName || printPto.approvedBy || live?.userName || ''}
            approvedByTitle={printPto.adminSignerTitle || printPto.approvedByTitle || (view === 'supervisor' ? 'RN Supervisor' : view === 'admin' ? 'Administrator' : '')}
          />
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

      {modal === 'census' ? (
        <CensusModal
          current={census}
          beds={facilityBeds}
          facilityName={facilityName}
          onClose={() => setModal(null)}
          onSave={updateCensus}
          allowFollowing={isLive}
        />
      ) : null}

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
            census={census}
            extraHours={state.extraHours}
            facilityName={facilityName}
            notes={(workspace.notes ?? []).filter((note) => note.date === date)}
          />
        </Modal>
      ) : null}

      {modal === 'rollover' ? (
        <MonthRolloverModal
          sourceMonth={calendarMonth}
          latestCensus={state.censusByDate[monthDates[monthDates.length - 1] ?? date] ?? census}
          onClose={() => setModal(null)}
          onApply={applyRollover}
        />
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
          allowCustomTags={isLive}
        />
      ) : null}

      {modal === 'agency' ? (
        isLive && live ? (
          <LiveAgencySyncPanel
            facilityId={live.facilityId}
            canRegenerate={view === 'admin'}
            onClose={() => setModal(null)}
            onScheduleChanged={async () => {
              persistPaused.current = true
              persistBusy.current = true
              try {
                await live.onRefresh?.()
              } finally {
                persistBusy.current = false
                persistPaused.current = false
              }
            }}
          />
        ) : (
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
        )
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

      {walkthroughOpen ? (
        <WalkthroughModal interest="Personalized walkthrough" hidePricing onClose={() => setWalkthroughOpen(false)} />
      ) : null}
      {toast && !modal ? <div className="toast">{toast}</div> : null}
    </div>
  )
}

function AddStaffModal({
  defaultFloor,
  defaultShift,
  staffNames,
  onClose,
  onSave,
}: {
  defaultFloor: Floor
  defaultShift: ShiftId
  staffNames: string[]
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
            <input id="staff-name" required list="active-staff-accounts" value={name} onChange={(event) => setName(event.target.value)} />
            <datalist id="active-staff-accounts">
              {staffNames.map((item) => <option key={item} value={item} />)}
            </datalist>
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

function MonthRolloverModal({
  sourceMonth,
  latestCensus,
  onClose,
  onApply,
}: {
  sourceMonth: string
  latestCensus: number
  onClose: () => void
  onApply: (mode: 'carry' | 'blank', excludeAgency: boolean) => void
}) {
  const [mode, setMode] = useState<'carry' | 'blank'>('carry')
  const [excludeAgency, setExcludeAgency] = useState(true)
  const targetMonth = nextMonthKey(sourceMonth)
  return (
    <Modal title={`Start ${monthLabel(targetMonth)}`} onClose={onClose}>
      <p className="muted" style={{ margin: '12px 0' }}>
        Create {monthLabel(targetMonth)} from {monthLabel(sourceMonth)}. December stays intact. Newly opened NEED rows
        queue simulated email alerts.
      </p>
      <p className="muted">Census {latestCensus} carries onto the new month.</p>
      <div className="rollover-options">
        <label>
          <input type="radio" name="rollover-mode" checked={mode === 'carry'} onChange={() => setMode('carry')} />
          <span>
            <strong>Carry over base rotation</strong>
            Copies in-house staffing onto the new month by weekday. Call-off, NCNS, cancel, and PTO marks reset.
          </span>
        </label>
        <label>
          <input type="radio" name="rollover-mode" checked={mode === 'blank'} onChange={() => setMode('blank')} />
          <span>
            <strong>Start blank with facility layout</strong>
            Creates clean daily sheets with the current census so open NEED rows can be filled.
          </span>
        </label>
      </div>
      {mode === 'carry' ? (
        <label className="toggle-row">
          <input type="checkbox" checked={excludeAgency} onChange={(event) => setExcludeAgency(event.target.checked)} />
          Exclude agency slots so agency does not auto-carry
        </label>
      ) : null}
      <div className="form-actions">
        <button className="btn btn-primary" type="button" data-testid="confirm-month-rollover" onClick={() => onApply(mode, excludeAgency)}>
          Create {monthLabel(targetMonth)}
        </button>
      </div>
    </Modal>
  )
}

function CensusModal({
  current,
  beds,
  facilityName,
  onClose,
  onSave,
  allowFollowing = false,
}: {
  current: number
  beds: number
  facilityName: string
  onClose: () => void
  onSave: (census: number, following?: boolean) => void
  allowFollowing?: boolean
}) {
  const [value, setValue] = useState(String(current))
  const [following, setFollowing] = useState(false)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next = Number(value)
    if (!Number.isFinite(next) || next < 1 || next > beds) return
    onSave(Math.round(next), following)
  }

  return (
    <Modal title="Update Census" onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ marginTop: 16 }}>
        <div className="field">
          <label htmlFor="census-value">Census for {facilityName === FACILITY_NAME ? 'Oakridge Meadows' : facilityName}</label>
          <input
            id="census-value"
            inputMode="numeric"
            min={1}
            max={beds}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </div>
        <p className="muted" style={{ marginTop: 10 }}>
          This updates today only. Historical dates stay unchanged. PPD recalculates immediately. {facilityName === FACILITY_NAME ? `Sample building capacity is ${beds}.` : `Building capacity is ${beds}.`}
        </p>
        {allowFollowing ? (
          <label>
            <input type="checkbox" checked={following} onChange={(event) => setFollowing(event.target.checked)} /> Apply to this day and following days
          </label>
        ) : null}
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

