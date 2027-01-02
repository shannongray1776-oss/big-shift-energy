export const ANDROID_PACKAGE_NAME = 'app.bigshiftenergy.bse'
export const ANDROID_HOST = 'bigshiftenergy.app'
export const ANDROID_START_PATH = '/app'
export const ANDROID_QUERY_FLAG = 'android'
export const ANDROID_STORAGE_KEY = 'bse.androidApp'
export const ANDROID_USER_AGENT_TOKEN = 'BigShiftEnergyAndroid'

export interface AndroidDetectInput {
  search?: string
  referrer?: string
  userAgent?: string
  stored?: string | null
}

export function isAndroidAppReferrer(referrer: string): boolean {
  return referrer.trim().toLowerCase().startsWith(`android-app://${ANDROID_PACKAGE_NAME}`)
}

export function hasAndroidQueryFlag(search: string): boolean {
  const raw = search.startsWith('?') ? search.slice(1) : search
  const value = new URLSearchParams(raw).get(ANDROID_QUERY_FLAG)
  return value === '1' || value === 'true'
}

export function isAndroidUserAgent(userAgent: string): boolean {
  return userAgent.includes(ANDROID_USER_AGENT_TOKEN)
}

export function detectAndroidApp(input: AndroidDetectInput): boolean {
  if (input.stored === '1') return true
  if (input.search && hasAndroidQueryFlag(input.search)) return true
  if (input.referrer && isAndroidAppReferrer(input.referrer)) return true
  if (input.userAgent && isAndroidUserAgent(input.userAgent)) return true
  return false
}

function readStoredFlag(): string | null {
  try {
    return window.sessionStorage.getItem(ANDROID_STORAGE_KEY)
  } catch {
    return null
  }
}

function writeStoredFlag(): void {
  try {
    window.sessionStorage.setItem(ANDROID_STORAGE_KEY, '1')
  } catch {
    // Private mode can block sessionStorage; detection still works from the current request.
  }
}

export function rememberAndroidAppContext(
  input: AndroidDetectInput = typeof window === 'undefined'
    ? {}
    : {
        search: window.location.search,
        referrer: document.referrer,
        userAgent: window.navigator.userAgent,
        stored: readStoredFlag(),
      },
): boolean {
  const detected = detectAndroidApp({
    ...input,
    stored: input.stored ?? (typeof window === 'undefined' ? null : readStoredFlag()),
  })
  if (detected && typeof window !== 'undefined') writeStoredFlag()
  return detected
}

export function isAndroidApp(): boolean {
  if (typeof window === 'undefined') return false
  return rememberAndroidAppContext()
}

export function normalizeAppPath(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '')
  return trimmed || '/'
}

export function isAndroidPurchasePath(pathname: string, hash = ''): boolean {
  const path = normalizeAppPath(pathname)
  if (path === '/onboarding' || path.startsWith('/onboarding/')) return true
  if (path === '/billing' || path.startsWith('/billing/')) return true
  const cleanHash = hash.replace(/^#/, '')
  if (path === '/' && cleanHash === 'pricing') return true
  return false
}

export function androidAppRedirect(pathname: string, hash = ''): 'login' | 'billing-notice' | null {
  const path = normalizeAppPath(pathname)
  if (path === '/' || path === '/signin') return 'login'
  if (isAndroidPurchasePath(path, hash)) return 'billing-notice'
  return null
}

export function shouldHidePurchaseUi(androidApp = isAndroidApp()): boolean {
  return androidApp
}
