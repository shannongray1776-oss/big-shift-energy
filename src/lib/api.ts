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
  views?: Array<'staff' | 'supervisor' | 'admin' | 'agency'>
  defaultView?: 'staff' | 'supervisor' | 'admin' | 'agency'
}

export interface SessionPayload {
  user: ApiUser
  facilities: ApiFacilityMembership[]
  currentFacilityId: string | null
}

const PRODUCTION_API = 'https://bse-api-0u85.onrender.com'

let currentAppView = ''

export function setApiView(view: string) {
  currentAppView = view
}

function resolveApiBase(): string {
  const configured = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '')
  if (configured) return configured
  if (typeof window !== 'undefined') {
    const host = window.location.hostname
    if (host === 'bigshiftenergy.app' || host === 'www.bigshiftenergy.app' || host === 'big-shift-energy.onrender.com') {
      return PRODUCTION_API
    }
  }
  return ''
}

export function apiUrl(path: string): string {
  return `${resolveApiBase()}${path}`
}

export class ApiError extends Error {
  status: number
  billingRequired: boolean

  constructor(message: string, status: number, billingRequired = false) {
    super(message)
    this.status = status
    this.billingRequired = billingRequired
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}, facilityId?: string | null): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  if (facilityId) headers.set('X-Facility-Id', facilityId)
  if (currentAppView) headers.set('X-View', currentAppView)
  const response = await fetch(apiUrl(path), {
    ...init,
    headers,
    credentials: 'include',
  })
  const data = (await response.json().catch(() => ({}))) as T & { error?: string; billingRequired?: boolean }
  if (!response.ok) {
    throw new ApiError(data.error || `Request failed (${response.status})`, response.status, Boolean(data.billingRequired))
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
