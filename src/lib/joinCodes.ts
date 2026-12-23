export const STAFF_JOIN_CODE = 'BSE-STAFF'
export const AGENCY_JOIN_CODE = 'BSE-AGENCY'

export type JoinAudience = 'staff' | 'agency'

export function generateStaffJoinCode(): string {
  const value = 1000 + Math.floor(Math.random() * 9000)
  return `BSE-${value}`
}

export function generateAgencyJoinCode(): string {
  const value = 100 + Math.floor(Math.random() * 900)
  return `BSE-A${value}`
}

export function originOrEmpty(origin = typeof window === 'undefined' ? '' : window.location.origin): string {
  return origin
}

export function staffJoinPath(code?: string): string {
  const trimmed = code?.trim()
  if (!trimmed || trimmed.toUpperCase() === STAFF_JOIN_CODE) return '/join'
  return `/join/${encodeURIComponent(trimmed)}`
}

export function agencyJoinPath(code?: string): string {
  const trimmed = code?.trim()
  if (!trimmed || trimmed.toUpperCase() === AGENCY_JOIN_CODE) return '/join/agency'
  return `/join/agency/${encodeURIComponent(trimmed)}`
}

export function staffJoinUrl(code: string, origin = originOrEmpty()): string {
  return `${origin}${staffJoinPath(code)}`
}

export function agencyJoinUrl(code: string, origin = originOrEmpty()): string {
  return `${origin}${agencyJoinPath(code)}`
}

export function normalizeJoinCode(code: string): string {
  return decodeURIComponent(code).trim().toUpperCase()
}

export function isStaffJoinCode(code: string, expected = STAFF_JOIN_CODE): boolean {
  const value = normalizeJoinCode(code)
  if (!value) return false
  if (value === STAFF_JOIN_CODE || value === normalizeJoinCode(expected)) return true
  return /^BSE-\d{4}$/.test(value)
}

export function isAgencyJoinCode(code: string, expected = AGENCY_JOIN_CODE): boolean {
  const value = normalizeJoinCode(code)
  if (!value) return false
  if (value === AGENCY_JOIN_CODE || value === normalizeJoinCode(expected)) return true
  return /^BSE-A\d{3}$/.test(value)
}
