import type { DemoView } from './types'

export type AppView = 'staff' | 'supervisor' | 'admin' | 'agency'
export type MembershipRole = 'owner_admin' | 'scheduler' | 'staff' | 'agency'

export function authorizedViews(role: MembershipRole | undefined): AppView[] {
  if (role === 'staff') return ['staff']
  if (role === 'agency') return ['agency']
  if (role === 'scheduler') return ['staff', 'supervisor']
  if (role === 'owner_admin') return ['staff', 'supervisor', 'admin']
  return []
}

export function defaultView(role: MembershipRole | undefined): AppView {
  if (role === 'owner_admin') return 'admin'
  if (role === 'scheduler') return 'supervisor'
  if (role === 'agency') return 'agency'
  return 'staff'
}

export function demoViewForAppView(view: AppView): DemoView {
  if (view === 'admin') return 'admin'
  if (view === 'supervisor') return 'supervisor'
  if (view === 'agency') return 'agency'
  return 'inhouse'
}

export function appViewForDemoView(view: DemoView): AppView {
  if (view === 'admin') return 'admin'
  if (view === 'supervisor') return 'supervisor'
  if (view === 'agency') return 'agency'
  return 'staff'
}

export function viewLabel(view: AppView, role?: MembershipRole): string {
  if (view === 'staff') return 'Staff View'
  if (view === 'admin') return 'Admin View'
  if (view === 'agency') return 'Agency View'
  return role === 'owner_admin' ? 'RN View' : 'RN Supervisor View'
}

export function ppdContextLabel(date: string, today: string): string {
  if (!date || !today) return 'Live PPD'
  if (date === today) return 'Live PPD'
  if (date > today) return 'Projected PPD'
  return 'Recorded PPD'
}

export function formatDayContext(date: string, today: string): string {
  const label = new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
  if (date === today) return `Today · ${label}`
  if (today && date > today) return `Future date · ${label}`
  return `Previous date · ${label}`
}

export function viewStorageKey(facilityId: string): string {
  return `bse.view.${facilityId}`
}

export function readStoredView(facilityId: string, role: MembershipRole | undefined): AppView {
  const allowed = authorizedViews(role)
  try {
    const stored = localStorage.getItem(viewStorageKey(facilityId)) as AppView | null
    if (stored && allowed.includes(stored)) return stored
  } catch {
    // Ignore storage access issues and fall back to the default view.
  }
  return defaultView(role)
}

export function storeView(facilityId: string, view: AppView) {
  try {
    localStorage.setItem(viewStorageKey(facilityId), view)
  } catch {
    // View still switches for this session if storage is unavailable.
  }
}
