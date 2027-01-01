export const LEAD_INBOX = 'shannon@bigshiftenergy.app'
export const WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit'
export const WEB3FORMS_ACCESS_KEY = '2998d54c-cef5-46d9-b0c3-732409265041'
export const LEAD_SUBMIT_TIMEOUT_MS = 8000

export const LEAD_ROLES = [
  'DON',
  'ADON',
  'Nursing Home Administrator (NHA)',
  'Staffing Coordinator / Scheduler',
  'Regional / Multi-Facility',
  'Other',
] as const

export const LEAD_INTERESTS = [
  'Personalized walkthrough',
  'Standard subscription',
  'Annual subscription',
  'Multi-facility pricing',
  'AI Staffing Assistant',
  'Founding Facility consideration',
  'General inquiry',
] as const

export type LeadRole = (typeof LEAD_ROLES)[number]
export type LeadInterest = (typeof LEAD_INTERESTS)[number]

export const DEFAULT_LEAD_INTEREST: LeadInterest = 'Personalized walkthrough'
export const FOUNDING_LEAD_INTEREST: LeadInterest = 'Founding Facility consideration'
export const STANDARD_LEAD_INTEREST: LeadInterest = 'Standard subscription'
export const ANNUAL_LEAD_INTEREST: LeadInterest = 'Annual subscription'
export const MULTI_FACILITY_LEAD_INTEREST: LeadInterest = 'Multi-facility pricing'
export const AI_ASSISTANT_LEAD_INTEREST: LeadInterest = 'AI Staffing Assistant'
export const GENERAL_LEAD_INTEREST: LeadInterest = 'General inquiry'

export const DEMO_LEAD_INTERESTS = ['Personalized walkthrough', 'Multiple buildings'] as const
export const DEMO_MULTI_FACILITY_INTEREST = 'Multiple buildings'

export const LEAD_TIMEOUT_MESSAGE =
  'The request took too long and was stopped after 8 seconds. You can try again, or email us directly and we will still follow up.'
export const LEAD_FAILURE_MESSAGE =
  'The request could not be sent just now. You can email us directly and we will still follow up.'

export interface LeadFormValues {
  fullName: string
  role: string
  facilityName: string
  bedCount: string
  workEmail: string
  phone: string
  interest: string
  note: string
  honey: string
}

export interface LeadFieldErrors {
  fullName?: string
  role?: string
  facilityName?: string
  workEmail?: string
  interest?: string
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function emptyLeadForm(interest: string = DEFAULT_LEAD_INTEREST): LeadFormValues {
  return {
    fullName: '',
    role: '',
    facilityName: '',
    bedCount: '',
    workEmail: '',
    phone: '',
    interest,
    note: '',
    honey: '',
  }
}

export function validateLeadForm(values: LeadFormValues): LeadFieldErrors {
  const errors: LeadFieldErrors = {}
  if (!values.fullName.trim()) errors.fullName = 'Enter your full name.'
  if (!values.role.trim()) errors.role = 'Select your role.'
  if (!values.facilityName.trim()) errors.facilityName = 'Enter the facility name.'
  if (!values.workEmail.trim()) {
    errors.workEmail = 'Enter a work email.'
  } else if (!EMAIL_PATTERN.test(values.workEmail.trim())) {
    errors.workEmail = 'Enter a valid work email.'
  }
  if (!values.interest.trim()) errors.interest = 'Select an offer or interest.'
  return errors
}

export function leadSubject(values: LeadFormValues): string {
  return `Big Shift Energy Lead: ${values.facilityName.trim()} (${values.interest.trim()})`
}

function leadField(value: string, fallback: string): string {
  return value.trim() || fallback
}

export function buildLeadSummary(values: LeadFormValues, source: string): string {
  return [
    `Name: ${values.fullName.trim()}`,
    `Role: ${values.role.trim()}`,
    `Facility: ${values.facilityName.trim()}`,
    `Beds: ${leadField(values.bedCount, 'Not provided')}`,
    `Email: ${values.workEmail.trim()}`,
    `Phone: ${leadField(values.phone, 'Not provided')}`,
    `Interest: ${values.interest.trim()}`,
    `Notes: ${leadField(values.note, 'No note provided')}`,
    `Source: ${source}`,
  ].join('\n')
}

export function buildLeadPayload(
  values: LeadFormValues,
  source = 'Website',
): Record<string, string> {
  const name = values.fullName.trim()
  const role = values.role.trim()
  const facility = values.facilityName.trim()
  const beds = leadField(values.bedCount, 'Not provided')
  const email = values.workEmail.trim()
  const phone = leadField(values.phone, 'Not provided')
  const interest = values.interest.trim()
  const notes = leadField(values.note, 'No note provided')
  const sourceLabel = source.trim() || 'Website'

  return {
    access_key: WEB3FORMS_ACCESS_KEY,
    subject: leadSubject(values),
    from_name: 'Big Shift Energy Website',
    botcheck: '',
    name,
    role,
    facility,
    beds,
    email,
    phone,
    interest,
    notes,
    source: sourceLabel,
    replyto: email,
    message: buildLeadSummary(values, sourceLabel),
  }
}

export function buildLeadMailto(values: LeadFormValues): string {
  const subject = encodeURIComponent(leadSubject(values))
  const body = encodeURIComponent(
    [
      `Name: ${values.fullName.trim()}`,
      `Role: ${values.role.trim()}`,
      `Facility: ${values.facilityName.trim()}`,
      `Bed count: ${values.bedCount.trim() || 'Not provided'}`,
      `Work email: ${values.workEmail.trim()}`,
      `Phone: ${values.phone.trim() || 'Not provided'}`,
      `Interest: ${values.interest.trim()}`,
      `Note: ${values.note.trim() || 'No note provided'}`,
    ].join('\n'),
  )
  return `mailto:${LEAD_INBOX}?subject=${subject}&body=${body}`
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}

export function leadSubmitErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message
  return LEAD_FAILURE_MESSAGE
}

export async function submitLead(values: LeadFormValues, source = 'Website'): Promise<void> {
  const controller = new AbortController()
  const timeoutId = globalThis.setTimeout(() => controller.abort(), LEAD_SUBMIT_TIMEOUT_MS)

  try {
    const response = await fetch(WEB3FORMS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(buildLeadPayload(values, source)),
      signal: controller.signal,
    })

    const data = (await response.json().catch(() => null)) as
      | { success?: boolean; message?: string; body?: { message?: string } }
      | null

    if (!(response.ok && data?.success === true)) {
      throw new Error(LEAD_FAILURE_MESSAGE)
    }
  } catch (error) {
    if (isAbortError(error)) {
      throw new Error(LEAD_TIMEOUT_MESSAGE)
    }
    if (error instanceof Error && error.message === LEAD_FAILURE_MESSAGE) {
      throw error
    }
    throw new Error(LEAD_FAILURE_MESSAGE)
  } finally {
    globalThis.clearTimeout(timeoutId)
  }
}

export function modalTitleForInterest(interest: LeadInterest): string {
  if (interest === FOUNDING_LEAD_INTEREST) return 'Request Founding Facility Consideration'
  if (interest === STANDARD_LEAD_INTEREST) return 'Ask about Standard'
  if (interest === ANNUAL_LEAD_INTEREST) return 'Ask about annual billing'
  if (interest === MULTI_FACILITY_LEAD_INTEREST) return 'Discuss Your Organization'
  if (interest === AI_ASSISTANT_LEAD_INTEREST) return 'Ask about the AI Staffing Assistant'
  if (interest === GENERAL_LEAD_INTEREST) return 'Send a general inquiry'
  return 'Schedule a 15-Minute Walkthrough'
}

export interface OnboardingSubmission {
  facilityName: string
  state: string
  census: string
  floors: string
  contactName: string
  workEmail: string
  plan: string
  minimums: string
  schedule: string
  joinCode: string
  joinUrl: string
  agencyJoinCode: string
  agencyJoinUrl: string
}

export function buildOnboardingSummary(values: OnboardingSubmission): string {
  return [
    `Facility: ${values.facilityName.trim()}`,
    `State / ratios: ${values.state.trim()}`,
    `Census: ${values.census.trim()}`,
    `Floors / units: ${values.floors.trim()}`,
    `Contact: ${values.contactName.trim()}`,
    `Email: ${values.workEmail.trim()}`,
    `Plan: ${values.plan.trim()}`,
    `Floor minimums: ${values.minimums.trim()}`,
    `Master schedule: ${values.schedule.trim()}`,
    `In-house staff join code: ${values.joinCode.trim()}`,
    `In-house join URL: ${values.joinUrl.trim()}`,
    `Agency join code: ${values.agencyJoinCode.trim()}`,
    `Agency join URL: ${values.agencyJoinUrl.trim()}`,
    `Inbox: ${LEAD_INBOX}`,
    'Source: Self-serve onboarding',
  ].join('\n')
}

export function buildOnboardingPayload(values: OnboardingSubmission): Record<string, string> {
  const email = values.workEmail.trim()
  return {
    access_key: WEB3FORMS_ACCESS_KEY,
    subject: `Big Shift Energy Onboarding: ${values.facilityName.trim()} (${values.plan.trim()})`,
    from_name: 'Big Shift Energy Website',
    botcheck: '',
    name: values.contactName.trim(),
    facility: values.facilityName.trim(),
    email,
    interest: values.plan.trim(),
    notes: buildOnboardingSummary(values),
    source: 'Self-serve onboarding',
    replyto: email,
    message: buildOnboardingSummary(values),
  }
}

export function buildOnboardingMailto(values: OnboardingSubmission): string {
  const subject = encodeURIComponent(`Big Shift Energy Onboarding: ${values.facilityName.trim()}`)
  const body = encodeURIComponent(buildOnboardingSummary(values))
  return `mailto:${LEAD_INBOX}?subject=${subject}&body=${body}`
}

export async function submitOnboarding(values: OnboardingSubmission): Promise<void> {
  const controller = new AbortController()
  const timeoutId = globalThis.setTimeout(() => controller.abort(), LEAD_SUBMIT_TIMEOUT_MS)

  try {
    const response = await fetch(WEB3FORMS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(buildOnboardingPayload(values)),
      signal: controller.signal,
    })

    const data = (await response.json().catch(() => null)) as
      | { success?: boolean; message?: string; body?: { message?: string } }
      | null

    if (!(response.ok && data?.success === true)) {
      throw new Error(LEAD_FAILURE_MESSAGE)
    }
  } catch (error) {
    if (isAbortError(error)) {
      throw new Error(LEAD_TIMEOUT_MESSAGE)
    }
    if (error instanceof Error && error.message === LEAD_FAILURE_MESSAGE) {
      throw error
    }
    throw new Error(LEAD_FAILURE_MESSAGE)
  } finally {
    globalThis.clearTimeout(timeoutId)
  }
}
