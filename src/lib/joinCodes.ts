export const STAFF_JOIN_CODE = 'BSE-STAFF'
export const AGENCY_JOIN_CODE = 'BSE-AGENCY'
export const ADMIN_JOIN_CODE = 'BSE-ADMIN'
export const JOIN_CODES_STORAGE_KEY = 'bse-join-codes-v1'

export type JoinAudience = 'staff' | 'agency' | 'admin'

export interface StoredJoinCodes {
  staff: string
  agency: string
  admin: string
}

export function generateStaffJoinCode(): string {
  const value = 1000 + Math.floor(Math.random() * 9000)
  return `BSE-${value}`
}

export function generateAgencyJoinCode(): string {
  const value = 100 + Math.floor(Math.random() * 900)
  return `BSE-A${value}`
}

export function generateAdminJoinCode(): string {
  const value = 100 + Math.floor(Math.random() * 900)
  return `BSE-AD${value}`
}

export function defaultJoinCodes(): StoredJoinCodes {
  return {
    staff: STAFF_JOIN_CODE,
    agency: AGENCY_JOIN_CODE,
    admin: ADMIN_JOIN_CODE,
  }
}

export function loadJoinCodes(): StoredJoinCodes {
  const defaults = defaultJoinCodes()
  if (typeof localStorage === 'undefined') return defaults
  try {
    const raw = localStorage.getItem(JOIN_CODES_STORAGE_KEY)
    if (!raw) return defaults
    const parsed = JSON.parse(raw) as Partial<StoredJoinCodes>
    return {
      staff: normalizeJoinCode(parsed.staff || defaults.staff) || defaults.staff,
      agency: normalizeJoinCode(parsed.agency || defaults.agency) || defaults.agency,
      admin: normalizeJoinCode(parsed.admin || defaults.admin) || defaults.admin,
    }
  } catch {
    return defaults
  }
}

export function saveJoinCodes(codes: StoredJoinCodes): StoredJoinCodes {
  const next = {
    staff: normalizeJoinCode(codes.staff) || STAFF_JOIN_CODE,
    agency: normalizeJoinCode(codes.agency) || AGENCY_JOIN_CODE,
    admin: normalizeJoinCode(codes.admin) || ADMIN_JOIN_CODE,
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(JOIN_CODES_STORAGE_KEY, JSON.stringify(next))
  }
  return next
}

export function clearJoinCodes(): void {
  if (typeof localStorage !== 'undefined') localStorage.removeItem(JOIN_CODES_STORAGE_KEY)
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

export function adminJoinPath(code?: string): string {
  const trimmed = code?.trim()
  if (!trimmed || trimmed.toUpperCase() === ADMIN_JOIN_CODE) return '/join/admin'
  return `/join/admin/${encodeURIComponent(trimmed)}`
}

export function staffJoinUrl(code: string, origin = originOrEmpty()): string {
  return `${origin}${staffJoinPath(code)}`
}

export function agencyJoinUrl(code: string, origin = originOrEmpty()): string {
  return `${origin}${agencyJoinPath(code)}`
}

export function adminJoinUrl(code: string, origin = originOrEmpty()): string {
  return `${origin}${adminJoinPath(code)}`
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

export function isAdminJoinCode(code: string, expected = ADMIN_JOIN_CODE): boolean {
  const value = normalizeJoinCode(code)
  if (!value) return false
  if (value === ADMIN_JOIN_CODE || value === normalizeJoinCode(expected)) return true
  return /^BSE-AD\d{3}$/.test(value)
}
