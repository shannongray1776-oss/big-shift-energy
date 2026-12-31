export interface ApiUser {
  id: string
  email: string
  name: string
}

export interface ApiFacilityMembership {
  id: string
  name: string
  state_code?: string
  beds?: number
  billing_status?: string
  role: 'owner_admin' | 'scheduler' | 'staff' | 'agency'
  staff_role?: 'RN' | 'LPN' | 'CNA' | null
}

export interface SessionPayload {
  user: ApiUser
  facilities: ApiFacilityMembership[]
  currentFacilityId: string | null
}

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? ''

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`
}

export async function apiFetch<T>(path: string, init: RequestInit = {}, facilityId?: string | null): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  if (facilityId) headers.set('X-Facility-Id', facilityId)
  const response = await fetch(apiUrl(path), {
    ...init,
    headers,
    credentials: 'include',
  })
  const data = (await response.json().catch(() => ({}))) as T & { error?: string }
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`)
  }
  return data
}

export async function apiAvailable(): Promise<boolean> {
  try {
    const response = await fetch(apiUrl('/api/health'), { credentials: 'include' })
    const type = response.headers.get('content-type') || ''
    if (!response.ok || !type.includes('application/json')) return false
    const data = (await response.json().catch(() => null)) as { ok?: boolean } | null
    return Boolean(data?.ok)
  } catch {
    return false
  }
}
