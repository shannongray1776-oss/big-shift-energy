import { aiConfigured, completeJson, type AiClientConfig } from './aiClient.js'

export type AgencyEmailType = 'confirmation' | 'cancellation' | 'other'
export type AgencyCredential = 'RN' | 'LPN' | 'CNA'
export type AgencyShift = '1' | '2' | '3'

export interface ParsedAgencyEmail {
  type: AgencyEmailType
  workerName: string | null
  credential: AgencyCredential | null
  date: string | null
  shift: AgencyShift | null
  unit: string | null
  agencyName: string | null
  confidence: number
  timeLabel: string | null
  source: 'llm' | 'regex'
}

export const AGENCY_PARSE_SCHEMA = {
  name: 'agency_staffing_email',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['type', 'workerName', 'credential', 'date', 'shift', 'unit', 'agencyName', 'confidence', 'timeLabel'],
    properties: {
      type: { type: 'string', enum: ['confirmation', 'cancellation', 'other'] },
      workerName: { type: ['string', 'null'] },
      credential: { type: ['string', 'null'], enum: ['RN', 'LPN', 'CNA', 'Aide', null] },
      date: { type: ['string', 'null'] },
      shift: { type: ['string', 'null'] },
      unit: { type: ['string', 'null'] },
      agencyName: { type: ['string', 'null'] },
      confidence: { type: 'number' },
      timeLabel: { type: ['string', 'null'] },
    },
  },
} as const

const RESIDENT_LINE =
  /\b(resident|patient|mrn|medical record|diagnos[ie]s|room\s*#?\s*\d+|dob|date of birth|ssn|social security)\b/i

export function stripResidentInfo(input: string): string {
  return input
    .split(/\r?\n/)
    .filter((line) => !RESIDENT_LINE.test(line))
    .join('\n')
    .replace(/\b(resident|patient)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?/g, '[redacted]')
    .replace(/\bMRN[:\s#-]*[A-Z0-9-]+/gi, '[redacted]')
    .slice(0, 4000)
}

export function htmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

const MONTHS: Record<string, number> = {
  january: 1,
  jan: 1,
  february: 2,
  feb: 2,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  may: 5,
  june: 6,
  jun: 6,
  july: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  october: 10,
  oct: 10,
  november: 11,
  nov: 11,
  december: 12,
  dec: 12,
}

export function normalizeDate(raw: string | null | undefined, fallbackYear = new Date().getUTCFullYear()): string | null {
  if (!raw) return null
  const iso = raw.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/)
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`
  const us = raw.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2}|\d{2})\b/)
  if (us) {
    const year = us[3].length === 2 ? `20${us[3]}` : us[3]
    return `${year}-${pad(Number(us[1]))}-${pad(Number(us[2]))}`
  }
  const named = raw.match(
    /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(20\d{2}))?\b/i,
  )
  if (named) {
    const month = MONTHS[named[1].toLowerCase()]
    const year = named[3] ? Number(named[3]) : fallbackYear
    if (month) return `${year}-${pad(month)}-${pad(Number(named[2]))}`
  }
  return null
}

export function normalizeCredential(raw: string | null | undefined): AgencyCredential | null {
  if (!raw) return null
  const value = raw.toUpperCase()
  if (/\bRN\b/.test(value) || value.includes('REGISTERED NURSE')) return 'RN'
  if (/\bLPN\b/.test(value) || value.includes('LICENSED PRACTICAL')) return 'LPN'
  if (/\bCNA\b/.test(value) || /\bAIDE\b/.test(value) || value.includes('NURSE AIDE')) return 'CNA'
  return null
}

export function normalizeShift(raw: string | null | undefined): { shift: AgencyShift | null; timeLabel: string | null } {
  if (!raw) return { shift: null, timeLabel: null }
  const value = raw.toLowerCase()
  const range = raw.match(
    /\b((?:1[0-2]|0?[1-9])(?::[0-5]\d)?\s*(?:a|p)\.?m?\.?)\s*[-–to]+\s*((?:1[0-2]|0?[1-9])(?::[0-5]\d)?\s*(?:a|p)\.?m?\.?)/i,
  )
  const timeLabel = range ? `${range[1].replace(/\s+/g, '')}–${range[2].replace(/\s+/g, '')}` : null
  if (/11\s*p.*7\s*a/.test(value) || /7\s*a.*3\s*p/.test(value) || /3\s*p.*11\s*p/.test(value)) {
    if (/11\s*p.*7\s*a/.test(value)) return { shift: '3', timeLabel }
    if (/7\s*a.*3\s*p/.test(value)) return { shift: '1', timeLabel }
    return { shift: '2', timeLabel }
  }
  if (/\b(night shift|noc|third shift|3rd shift)\b/.test(value)) return { shift: '3', timeLabel }
  if (/\b(2nd shift|second shift|evening shift)\b/.test(value)) return { shift: '2', timeLabel }
  if (/\b(1st shift|first shift|day shift)\b/.test(value)) return { shift: '1', timeLabel }
  if (/\bnight\b/.test(value)) return { shift: '3', timeLabel }
  if (timeLabel) {
    if (/11/.test(timeLabel) && /7/.test(timeLabel)) return { shift: '3', timeLabel }
    if (/3/.test(timeLabel) && /11/.test(timeLabel)) return { shift: '2', timeLabel }
    if (/7/.test(timeLabel) && /3/.test(timeLabel)) return { shift: '1', timeLabel }
  }
  return { shift: null, timeLabel }
}

export function normalizeUnit(raw: string | null | undefined, credential: AgencyCredential | null): string | null {
  if (credential === 'RN') return 'House'
  if (!raw) return null
  const value = raw.toLowerCase()
  if (/\b(2nd floor|second floor|floor\s*2|unit\s*2|2nd unit)\b/.test(value)) return '2nd Floor'
  if (/\b(1st floor|first floor|floor\s*1|unit\s*1|1st unit)\b/.test(value)) return '1st Floor'
  if (/\bhouse\b/.test(value)) return 'House'
  return raw.trim() || null
}

function detectType(text: string): AgencyEmailType {
  if (/\b(cancel+ed|cancellation|will not work|unable to fill|call[- ]?off|removed from)\b/i.test(text)) {
    return 'cancellation'
  }
  if (/\b(confirm(?:ed|ation)|booked|assigned|accepted|filled|scheduled)\b/i.test(text)) return 'confirmation'
  return 'other'
}

function extractName(text: string): string | null {
  const patterns = [
    /\b(?:clinician|worker|nurse|aide|staff|caregiver|employee)\s*[:-]\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/,
    /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)\s*,\s*(?:RN|LPN|CNA|Aide)\b/,
    /\b(?:confirmed|assigned|booked)\s+(?:RN|LPN|CNA|Aide)?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/,
    /\b(?:RN|LPN|CNA|Aide)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/,
    /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)\s+(?:RN|LPN|CNA|Aide)\b/,
  ]
  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (match?.[1] && !/shift|floor|agency|staffing|portal|coverage|house/i.test(match[1])) return match[1].trim()
  }
  return null
}

function extractAgency(text: string, fromHeader?: string): string | null {
  const labeled = text.match(/\b(?:agency|staffing partner|submitted by)\s*[:-]\s*([A-Z][A-Za-z0-9&.' -]{2,40})/)
  if (labeled?.[1]) return labeled[1].trim()
  if (fromHeader) {
    const named = fromHeader.match(/^"?([^"<]+)"?\s*</)
    if (named?.[1] && !named[1].includes('@')) return named[1].trim()
  }
  return null
}

export function parseAgencyEmailRegex(input: {
  subject?: string
  text?: string
  from?: string
}): ParsedAgencyEmail {
  const combined = stripResidentInfo(`${input.subject || ''}\n${input.text || ''}`)
  const type = detectType(combined)
  const credential = normalizeCredential(combined)
  const date = normalizeDate(combined)
  const shiftInfo = normalizeShift(combined)
  const unit = normalizeUnit(combined, credential)
  const workerName = extractName(combined)
  const agencyName = extractAgency(combined, input.from)
  let confidence = 0.2
  if (type !== 'other') confidence += 0.2
  if (workerName) confidence += 0.2
  if (credential) confidence += 0.15
  if (date) confidence += 0.15
  if (shiftInfo.shift) confidence += 0.1
  return {
    type,
    workerName,
    credential,
    date,
    shift: shiftInfo.shift,
    unit,
    agencyName,
    confidence: Math.min(0.95, Number(confidence.toFixed(2))),
    timeLabel: shiftInfo.timeLabel,
    source: 'regex',
  }
}

function asString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

export function coerceParsed(raw: unknown, fallback: ParsedAgencyEmail): ParsedAgencyEmail {
  if (!raw || typeof raw !== 'object') return fallback
  const row = raw as Record<string, unknown>
  const type = row.type === 'confirmation' || row.type === 'cancellation' || row.type === 'other' ? row.type : fallback.type
  const credential = normalizeCredential(asString(row.credential) || fallback.credential)
  const shiftRaw = asString(row.shift) || fallback.shift
  const shiftInfo = normalizeShift(shiftRaw)
  const date = normalizeDate(asString(row.date) || fallback.date) || fallback.date
  const confidence = typeof row.confidence === 'number' ? Math.max(0, Math.min(1, row.confidence)) : fallback.confidence
  return {
    type,
    workerName: asString(row.workerName) || fallback.workerName,
    credential: credential || fallback.credential,
    date,
    shift: shiftInfo.shift || fallback.shift,
    unit: normalizeUnit(asString(row.unit) || fallback.unit, credential || fallback.credential),
    agencyName: asString(row.agencyName) || fallback.agencyName,
    confidence,
    timeLabel: asString(row.timeLabel) || shiftInfo.timeLabel || fallback.timeLabel,
    source: 'llm',
  }
}

export async function parseAgencyEmail(
  input: { subject?: string; text?: string; html?: string; from?: string },
  config?: AiClientConfig,
): Promise<ParsedAgencyEmail> {
  const text = stripResidentInfo(input.text?.trim() || (input.html ? htmlToText(input.html) : ''))
  const fallback = parseAgencyEmailRegex({ subject: input.subject, text, from: input.from })
  if (!aiConfigured(config)) return fallback
  try {
    const prompt = [
      'Parse this agency staffing email into structured fields.',
      'type is confirmation, cancellation, or other.',
      'credential is RN, LPN, CNA, or Aide.',
      'shift is 1st, 2nd, Night, or a time range.',
      'date is YYYY-MM-DD when possible.',
      'Do not include resident or patient information.',
      `Subject: ${stripResidentInfo(input.subject || '')}`,
      `Body:\n${text}`,
    ].join('\n')
    const raw = await completeJson(prompt, AGENCY_PARSE_SCHEMA, config)
    return coerceParsed(raw, fallback)
  } catch {
    return fallback
  }
}
