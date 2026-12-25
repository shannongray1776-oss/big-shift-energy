import type { Assignment, DemoView, Role, StaffKind } from './types'

export interface PreviewStaff {
  id: string
  name: string
  role: Role
  kind: StaffKind
  agency: boolean
  email?: string
}

export interface PreviewSession {
  active: true
  staff: PreviewStaff
  adminView: DemoView
}

export function staffDirectoryFromAssignments(assignments: Assignment[]): PreviewStaff[] {
  const byName = new Map<string, PreviewStaff>()
  for (const assignment of assignments) {
    const key = assignment.name.trim().toLowerCase()
    if (!key) continue
    const agency = assignment.kind === 'agency' || assignment.tag === 'Agency'
    const existing = byName.get(key)
    if (!existing) {
      byName.set(key, {
        id: `staff-${key.replace(/[^a-z0-9]+/g, '-')}`,
        name: assignment.name,
        role: assignment.role,
        kind: agency ? 'agency' : 'regular',
        agency,
      })
      continue
    }
    if (agency) {
      existing.agency = true
      existing.kind = 'agency'
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name) || a.role.localeCompare(b.role))
}

export function previewViewForStaff(staff: PreviewStaff): DemoView {
  return staff.agency ? 'agency' : 'inhouse'
}

export function previewBannerText(staff: PreviewStaff): string {
  return `Previewing as ${staff.name} (${staff.role}) · Exit Preview`
}

export function previewHidesPto(staff: PreviewStaff | null | undefined): boolean {
  return Boolean(staff?.agency)
}

export function previewIsReadOnly(preview: PreviewSession | null): boolean {
  return Boolean(preview?.active)
}
