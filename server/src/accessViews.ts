import type { Request } from 'express'
import type { MembershipRole } from './snapshot.js'

export type AppView = 'staff' | 'supervisor' | 'admin' | 'agency'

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

export function requestedView(req: Request): string {
  const header = String(req.header('x-view') || '').trim().toLowerCase()
  const query = String(req.query?.view || '').trim().toLowerCase()
  return header || query
}

export function effectiveView(role: MembershipRole | undefined, req: Request): AppView {
  const allowed = authorizedViews(role)
  const requested = requestedView(req)
  if (requested && allowed.includes(requested as AppView)) return requested as AppView
  return defaultView(role)
}

export function isStaffAccess(role: MembershipRole | undefined, view: AppView | undefined): boolean {
  return role === 'staff' || role === 'agency' || view === 'staff' || view === 'agency'
}

export function isAdminAccess(role: MembershipRole | undefined, view: AppView | undefined): boolean {
  return role === 'owner_admin' && view === 'admin'
}

export function canManageSchedule(role: MembershipRole | undefined, view: AppView | undefined): boolean {
  if (isStaffAccess(role, view)) return false
  return (role === 'owner_admin' || role === 'scheduler') && (view === 'supervisor' || view === 'admin')
}

export function viewLabel(view: AppView): string {
  if (view === 'staff') return 'Staff View'
  if (view === 'admin') return 'Admin View'
  if (view === 'agency') return 'Agency View'
  return 'RN Supervisor View'
}

export function publicAccess(role: MembershipRole | undefined) {
  const views = authorizedViews(role)
  return {
    views,
    defaultView: defaultView(role),
    canStaffView: views.includes('staff'),
    canSupervisorView: views.includes('supervisor'),
    canAdminView: views.includes('admin'),
  }
}
