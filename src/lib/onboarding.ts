import { parseCsv, parseScheduleFile, parseScheduleRows, type ScheduleParseResult } from './masterSchedule'
import { summarizePdf } from './pdfLite'
import type { CheckoutPlan } from './checkout'
import { planLabel } from './checkout'
import {
  agencyJoinUrl,
  generateAgencyJoinCode,
  generateStaffJoinCode,
  staffJoinUrl,
} from './joinCodes'

export const US_STATES = [
  'Pennsylvania — 28 Pa. Code § 211.12',
  'Alabama',
  'Alaska',
  'Arizona',
  'Arkansas',
  'California',
  'Colorado',
  'Connecticut',
  'Delaware',
  'District of Columbia',
  'Florida',
  'Georgia',
  'Hawaii',
  'Idaho',
  'Illinois',
  'Indiana',
  'Iowa',
  'Kansas',
  'Kentucky',
  'Louisiana',
  'Maine',
  'Maryland',
  'Massachusetts',
  'Michigan',
  'Minnesota',
  'Mississippi',
  'Missouri',
  'Montana',
  'Nebraska',
  'Nevada',
  'New Hampshire',
  'New Jersey',
  'New Mexico',
  'New York',
  'North Carolina',
  'North Dakota',
  'Ohio',
  'Oklahoma',
  'Oregon',
  'Rhode Island',
  'South Carolina',
  'South Dakota',
  'Tennessee',
  'Texas',
  'Utah',
  'Vermont',
  'Virginia',
  'Washington',
  'West Virginia',
  'Wisconsin',
  'Wyoming',
  'Custom minimums',
] as const

export const PA_STATE_LABEL = US_STATES[0]

export interface FloorMinimums {
  houseRn: number
  lpnsPerUnitDay: number
  lpnsPerUnitNight: number
  cnasPerUnitDay: number
  cnasPerUnitNight: number
  nightLpnHours: number
}

export const DEFAULT_FLOOR_MINIMUMS: FloorMinimums = {
  houseRn: 1,
  lpnsPerUnitDay: 2,
  lpnsPerUnitNight: 1,
  cnasPerUnitDay: 4,
  cnasPerUnitNight: 2,
  nightLpnHours: 17,
}

export interface OnboardingDraft {
  facilityName: string
  state: string
  census: string
  floors: string
  contactName: string
  workEmail: string
  plan: CheckoutPlan
  minimums: FloorMinimums
  scheduleMode: 'upload' | 'template' | ''
  scheduleLabel: string
  scheduleSummary: string
  joinCode: string
  agencyJoinCode: string
}

export interface ScheduleUploadSummary {
  label: string
  summary: string
  parsed?: ScheduleParseResult
  error?: string
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function emptyOnboardingDraft(plan: CheckoutPlan = 'founding'): OnboardingDraft {
  return {
    facilityName: '',
    state: PA_STATE_LABEL,
    census: '84',
    floors: '2',
    contactName: '',
    workEmail: '',
    plan,
    minimums: { ...DEFAULT_FLOOR_MINIMUMS },
    scheduleMode: '',
    scheduleLabel: '',
    scheduleSummary: '',
    joinCode: '',
    agencyJoinCode: '',
  }
}

export function validateFacilityStep(draft: OnboardingDraft): string[] {
  const errors: string[] = []
  if (!draft.facilityName.trim()) errors.push('Enter the facility name.')
  if (!draft.state.trim()) errors.push('Select a state or custom minimums.')
  const census = Number(draft.census)
  if (!Number.isFinite(census) || census < 1) errors.push('Enter the current census.')
  const floors = Number(draft.floors)
  if (!Number.isFinite(floors) || floors < 1) errors.push('Enter the number of floors or units.')
  if (!draft.contactName.trim()) errors.push('Enter a contact name.')
  if (!draft.workEmail.trim()) errors.push('Enter a work email.')
  else if (!EMAIL_PATTERN.test(draft.workEmail.trim())) errors.push('Enter a valid work email.')
  return errors
}

export function generateJoinCode(): string {
  return generateStaffJoinCode()
}

export function generateAgencyCode(): string {
  return generateAgencyJoinCode()
}

export function joinUrlForCode(code: string, origin = typeof window === 'undefined' ? '' : window.location.origin): string {
  return staffJoinUrl(code, origin)
}

export function agencyJoinUrlForCode(code: string, origin = typeof window === 'undefined' ? '' : window.location.origin): string {
  return agencyJoinUrl(code, origin)
}

export function slugFacility(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)
}

function summarizeParsed(label: string, parsed: ScheduleParseResult): ScheduleUploadSummary {
  if (parsed.error) {
    return { label, summary: parsed.error, parsed, error: parsed.error }
  }
  const summary = [
    `${parsed.staff.length} staff rows read`,
    `${parsed.skipped.length} OPEN / PTO / PRN rows skipped`,
    parsed.warnings.length > 0 ? `${parsed.warnings.length} warnings` : 'No parse warnings',
  ].join(' · ')
  return { label, summary, parsed }
}

export async function summarizeScheduleUpload(file: File): Promise<ScheduleUploadSummary> {
  const name = file.name
  const lower = name.toLowerCase()
  if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
    const pdf = await summarizePdf(await file.arrayBuffer())
    const csvGuess = pdf.lines.join('\n')
    const parsed = parseScheduleRows(parseCsv(csvGuess.includes(',') ? csvGuess : pdf.lines.map((line) => line.replace(/\s{2,}/g, ',')).join('\n')))
    const bits = [
      `${pdf.pageCount} page${pdf.pageCount === 1 ? '' : 's'}`,
      pdf.staffHints.length > 0 ? `${pdf.staffHints.length} staffing lines spotted` : 'Text extracted for review',
      parsed.staff.length > 0 ? `${parsed.staff.length} staff rows mapped` : 'Use the ready-made template if the PDF is a scan',
    ]
    return {
      label: name,
      summary: bits.join(' · '),
      parsed: parsed.error ? undefined : parsed,
    }
  }
  const parsed = await parseScheduleFile(file)
  return summarizeParsed(name, parsed)
}

export function templateScheduleSummary(): ScheduleUploadSummary {
  return {
    label: 'Ready-made 2-week template',
    summary: 'WEEK ONE / WEEK TWO RN, LPN, and CNA rotation with House RN and both floors preloaded.',
  }
}

export function onboardingInterest(plan: CheckoutPlan): string {
  return planLabel(plan)
}
