export const LEAD_INBOX = 'shannon.gray1776@icloud.com'
export const FORMSUBMIT_ENDPOINT = `https://formsubmit.co/ajax/${LEAD_INBOX}`

export const LEAD_ROLES = [
  'DON',
  'ADON',
  'Nursing Home Administrator (NHA)',
  'Staffing Coordinator / Scheduler',
  'Regional / Multi-Facility',
  'Other',
] as const

export const LEAD_INTERESTS = [
  '15-Min Walkthrough',
  'Founding Facility (90 days free → $150/mo for life)',
  'Early Adopter ($105/mo × 3 mo → $199/mo)',
  'Multi-Facility Lifetime Discount (2+ buildings)',
] as const

export type LeadRole = (typeof LEAD_ROLES)[number]
export type LeadInterest = (typeof LEAD_INTERESTS)[number]

export const DEFAULT_LEAD_INTEREST: LeadInterest = '15-Min Walkthrough'
export const FOUNDING_LEAD_INTEREST: LeadInterest =
  'Founding Facility (90 days free → $150/mo for life)'
export const EARLY_ADOPTER_LEAD_INTEREST: LeadInterest =
  'Early Adopter ($105/mo × 3 mo → $199/mo)'
export const MULTI_FACILITY_LEAD_INTEREST: LeadInterest =
  'Multi-Facility Lifetime Discount (2+ buildings)'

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

export function emptyLeadForm(interest: LeadInterest = DEFAULT_LEAD_INTEREST): LeadFormValues {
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

export function buildLeadPayload(values: LeadFormValues): Record<string, string> {
  return {
    name: values.fullName.trim(),
    role: values.role.trim(),
    facility: values.facilityName.trim(),
    bedCount: values.bedCount.trim() || 'Not provided',
    email: values.workEmail.trim(),
    phone: values.phone.trim() || 'Not provided',
    interest: values.interest.trim(),
    message: values.note.trim() || 'No note provided',
    _subject: leadSubject(values),
    _template: 'table',
    _captcha: 'false',
    _honey: values.honey,
    _replyto: values.workEmail.trim(),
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

export async function submitLead(values: LeadFormValues): Promise<void> {
  const response = await fetch(FORMSUBMIT_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(buildLeadPayload(values)),
  })

  if (!response.ok) {
    throw new Error('Lead submission failed')
  }

  const data = (await response.json().catch(() => null)) as
    | { success?: boolean | string; message?: string }
    | null

  if (data && (data.success === false || data.success === 'false')) {
    throw new Error(data.message || 'Lead submission failed')
  }
}

export function modalTitleForInterest(interest: LeadInterest): string {
  if (interest === FOUNDING_LEAD_INTEREST) return 'Claim a Founding Spot'
  if (interest === EARLY_ADOPTER_LEAD_INTEREST) return 'Talk through a building'
  if (interest === MULTI_FACILITY_LEAD_INTEREST) return 'Ask about multiple buildings'
  return 'Book a 15-Min Walkthrough'
}
