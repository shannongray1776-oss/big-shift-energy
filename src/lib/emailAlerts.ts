import type { PreviewStaff } from './preview'
import type { Assignment, NeedSlot, Role } from './types'
import { demoPathWithTab } from './demoTabs'
import { buildDayBoards, SHIFTS } from './staffing'

export const EMAIL_BRAND = 'Big Shift Energy'
export const EMAIL_FROM = 'Big Shift Energy <alerts@bigshiftenergy.app>'
export const EMAIL_REPLY_TO = 'shannon@bigshiftenergy.app'
export const EMAIL_ALERTS_API_PATH = '/api/email-alerts'
export const EMAIL_PREFS_KEY = 'bse-demo-email-alerts-v1'
export const EMAIL_LOG_KEY = 'bse-demo-email-log-v1'
export const EMAIL_SENDS_KEY = 'bse-demo-email-sends-v1'
export const DEFAULT_RESEND_EMAILS_URL = 'https://api.resend.com/emails'
export const RESEND_BATCH_LIMIT = 100
export const EXCLUDED_ALERT_EMAILS = ['playreviewer@bigshiftenergy.app'] as const

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PREVIEW_MAX = 180
const NAVY = '#0B192C'
const NAVY_DEEP = '#15263C'
const GOLD = '#F4B942'
const GOLD_SOFT = '#F8EFC8'
const INK = '#0B192C'
const MUTED = '#52647A'
const LINE = '#D5DEE8'
const PAPER = '#F7F8FA'
const FONT = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif"
const DISPLAY = "'Space Grotesk',Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif"

export interface EmailAlertAccount extends PreviewStaff {
  email: string
  emailAlertsEnabled: boolean
  active: boolean
  position?: string
  rosterPosition?: string
}

export interface EmailAlertMessage {
  to: string
  from: string
  replyTo: string
  subject: string
  html: string
  text: string
  url: string
  kind: 'announcement' | 'need'
  dedupeKey?: string
  eventKey?: string
}

export interface EmailDeliveryResult {
  mode: 'demo' | 'production'
  enabled: boolean
  sent: number
  skipped: number
  failed?: number
  recipients: string[]
  messages: EmailAlertMessage[]
  feedback: string
}

export interface AnnouncementAlertInput {
  id?: string
  title: string
  body: string
  priority?: 'normal' | 'urgent'
}

export interface EmailSendStore {
  claim(kind: string, eventKey: string, recipient: string): boolean
  release(kind: string, eventKey: string, recipient: string): void
  clearNeed(needKeys: string[]): void
}

export interface ResendSendOptions {
  apiKey?: string
  emailsUrl?: string
  fetchImpl?: typeof fetch
  sleep?: (ms: number) => Promise<void>
  attempts?: number
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function previewText(value: string, max = PREVIEW_MAX): string {
  const text = String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
  if (text.length <= max) return text
  return `${text.slice(0, max - 1).trimEnd()}…`
}

function normalizeRecipient(email: string): string {
  return String(email || '')
    .trim()
    .toLowerCase()
}

export function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(String(value || '').trim())
}

export function isExcludedEmail(email: string): boolean {
  const value = normalizeRecipient(email)
  return Boolean(value) && EXCLUDED_ALERT_EMAILS.includes(value as (typeof EXCLUDED_ALERT_EMAILS)[number])
}

export function normalizeStaffRole(value: string | null | undefined): Role | '' {
  const text = String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim()
  if (!text) return ''
  if (/\bLPN\b/.test(text) || text === 'LICENSED PRACTICAL NURSE') return 'LPN'
  if (
    /\b(CNA|STNA|NA)\b/.test(text) ||
    /\bAIDES?\b/.test(text) ||
    text === 'NURSING ASSISTANT' ||
    text === 'NURSE AIDE' ||
    text === 'NURSES AIDE' ||
    text === 'C N A'
  ) {
    return 'CNA'
  }
  if (/\bRN\b/.test(text) || text === 'REGISTERED NURSE') return 'RN'
  return text === 'CNA' || text === 'LPN' || text === 'RN' ? text : ''
}

export function staffPickupRole(account: Pick<EmailAlertAccount, 'role' | 'position' | 'rosterPosition'>): Role | '' {
  for (const value of [account.position, account.rosterPosition, account.role]) {
    const role = normalizeStaffRole(value)
    if (role) return role
  }
  return ''
}

export function demoEmailForName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '')
  return `${slug || 'staff'}@oakridge.example`
}

export const ACCOUNT_EMAILS_KEY = 'bse-demo-account-emails-v1'

export function isValidAccountEmail(value: string): boolean {
  return EMAIL_RE.test(String(value || '').trim())
}

export function loadAccountEmails(): Record<string, string> {
  try {
    const raw = localStorage.getItem(ACCOUNT_EMAILS_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, string>
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function saveAccountEmail(id: string, email: string, current: Record<string, string> = loadAccountEmails()): Record<string, string> {
  const mail = String(email || '').trim().toLowerCase()
  if (mail && !isValidAccountEmail(mail)) throw new Error('Enter a valid email address')
  const taken = Object.entries(current).some(([key, value]) => key !== id && value && value === mail)
  if (mail && taken) throw new Error('An account with that email already exists')
  const next = { ...current, [id]: mail }
  localStorage.setItem(ACCOUNT_EMAILS_KEY, JSON.stringify(next))
  return next
}

export function staffEmailAccounts(
  directory: PreviewStaff[],
  prefs: Record<string, boolean> = {},
  emails: Record<string, string> = {},
): EmailAlertAccount[] {
  return directory.map((staff) => ({
    ...staff,
    email: emails[staff.id] || staff.email || demoEmailForName(staff.name),
    emailAlertsEnabled: prefs[staff.id] !== false,
    active: true,
    position: staff.role,
    rosterPosition: staff.role,
  }))
}

export function loadEmailAlertPrefs(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(EMAIL_PREFS_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, boolean>
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function saveEmailAlertPrefs(prefs: Record<string, boolean>): void {
  localStorage.setItem(EMAIL_PREFS_KEY, JSON.stringify(prefs))
}

export function loadEmailAlertLog(): EmailDeliveryResult[] {
  try {
    const raw = localStorage.getItem(EMAIL_LOG_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as EmailDeliveryResult[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveEmailAlertLog(entries: EmailDeliveryResult[]): void {
  localStorage.setItem(EMAIL_LOG_KEY, JSON.stringify(entries.slice(0, 20)))
}

function sendKey(kind: string, eventKey: string, recipient: string): string {
  return `${kind}|${eventKey}|${normalizeRecipient(recipient)}`
}

function parseSendKey(key: string): { kind: string; eventKey: string; recipient: string } {
  const first = key.indexOf('|')
  const last = key.lastIndexOf('|')
  return {
    kind: key.slice(0, first),
    eventKey: key.slice(first + 1, last),
    recipient: key.slice(last + 1),
  }
}

export function createMemoryEmailSendStore(seed: string[] = []): EmailSendStore {
  const claimed = new Set(seed)
  return {
    claim(kind, eventKey, recipient) {
      if (!kind || !eventKey || !recipient) return true
      const key = sendKey(kind, eventKey, recipient)
      if (claimed.has(key)) return false
      claimed.add(key)
      return true
    },
    release(kind, eventKey, recipient) {
      claimed.delete(sendKey(kind, eventKey, recipient))
    },
    clearNeed(needKeys) {
      for (const key of [...claimed]) {
        const parsed = parseSendKey(key)
        if (parsed.kind === 'need' && needKeys.includes(parsed.eventKey)) claimed.delete(key)
      }
    },
  }
}

export function createLocalEmailSendStore(): EmailSendStore {
  const read = (): Set<string> => {
    try {
      const raw = localStorage.getItem(EMAIL_SENDS_KEY)
      const parsed = raw ? (JSON.parse(raw) as string[]) : []
      return new Set(Array.isArray(parsed) ? parsed : [])
    } catch {
      return new Set()
    }
  }
  const write = (claimed: Set<string>) => {
    localStorage.setItem(EMAIL_SENDS_KEY, JSON.stringify([...claimed]))
  }
  return {
    claim(kind, eventKey, recipient) {
      if (!kind || !eventKey || !recipient) return true
      const claimed = read()
      const key = sendKey(kind, eventKey, recipient)
      if (claimed.has(key)) return false
      claimed.add(key)
      write(claimed)
      return true
    },
    release(kind, eventKey, recipient) {
      const claimed = read()
      claimed.delete(sendKey(kind, eventKey, recipient))
      write(claimed)
    },
    clearNeed(needKeys) {
      const claimed = read()
      for (const key of [...claimed]) {
        const parsed = parseSendKey(key)
        if (parsed.kind === 'need' && needKeys.includes(parsed.eventKey)) claimed.delete(key)
      }
      write(claimed)
    },
  }
}

export function clearEmailAlertStorage(): void {
  localStorage.removeItem(EMAIL_PREFS_KEY)
  localStorage.removeItem(EMAIL_LOG_KEY)
  localStorage.removeItem(EMAIL_SENDS_KEY)
}

function logoUrl(origin: string): string {
  return `${origin}/brand/app-icon.png?v=c4`
}

function detailCardHtml(rows: { label: string; value: string }[]): string {
  const items = (rows || []).filter((row) => row?.value)
  if (!items.length) return ''
  const cells = items.map(
    (row) => `
    <td style="padding:8px 10px;border:1px solid ${LINE};background:${GOLD_SOFT};vertical-align:top;">
      <div style="font-size:11px;letter-spacing:0.08em;font-weight:800;color:${NAVY};text-transform:uppercase;font-family:${DISPLAY};">${escapeHtml(row.label)}</div>
      <div style="margin-top:4px;font-size:14px;line-height:1.35;font-weight:700;color:${NAVY};font-family:${FONT};">${escapeHtml(row.value)}</div>
    </td>`,
  )
  const pairs: string[] = []
  for (let i = 0; i < cells.length; i += 2) {
    pairs.push(
      `<tr>${cells[i]}${cells[i + 1] || `<td style="padding:8px 10px;border:1px solid ${LINE};background:#ffffff;"></td>`}</tr>`,
    )
  }
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;border-collapse:collapse;">${pairs.join('')}</table>`
}

function wrapHtml({
  kicker,
  title,
  badge,
  rows,
  preview,
  extraHtml = '',
  ctaLabel,
  ctaUrl,
  origin = '',
}: {
  kicker: string
  title: string
  badge?: string
  rows?: { label: string; value: string }[]
  preview?: string
  extraHtml?: string
  ctaLabel: string
  ctaUrl: string
  origin?: string
}): string {
  const badgeHtml = badge
    ? `<span style="display:inline-block;background:${GOLD};color:${NAVY};font-weight:800;font-size:11px;letter-spacing:0.08em;padding:5px 10px;border-radius:999px;margin:0 0 12px;font-family:${DISPLAY};">${escapeHtml(badge)}</span>`
    : ''
  const mark = origin
    ? `<img src="${escapeHtml(logoUrl(origin))}" width="36" height="36" alt="Big Shift Energy" style="display:block;border:0;border-radius:8px;" />`
    : ''
  return `<!DOCTYPE html>
<html>
  <body style="margin:0;padding:0;background:${PAPER};font-family:${FONT};color:${NAVY};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAPER};padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid ${LINE};">
            <tr>
              <td style="background:${NAVY};padding:22px 24px 18px;border-bottom:4px solid ${GOLD};">
                <table role="presentation" cellpadding="0" cellspacing="0">
                  <tr>
                    ${mark ? `<td style="padding-right:12px;vertical-align:middle;">${mark}</td>` : ''}
                    <td style="vertical-align:middle;">
                      <div style="color:${GOLD};font-size:11px;font-weight:800;letter-spacing:0.16em;font-family:${DISPLAY};">BIG SHIFT ENERGY</div>
                      <div style="color:#ffffff;font-size:24px;font-weight:800;margin-top:6px;letter-spacing:-0.02em;font-family:${DISPLAY};">Floor staffing alerts</div>
                      <div style="color:#D5E4EA;font-size:13px;margin-top:4px;font-family:${FONT};">Big Shift Energy · Oakridge Meadows</div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:24px;">
                <div style="color:${GOLD};font-size:12px;font-weight:800;letter-spacing:0.12em;margin-bottom:8px;font-family:${DISPLAY};">${escapeHtml(kicker)}</div>
                ${badgeHtml}
                <h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;color:${NAVY};font-family:${DISPLAY};">${escapeHtml(title)}</h1>
                ${detailCardHtml(rows || [])}
                ${preview ? `<p style="margin:0 0 20px;font-size:15px;line-height:1.55;color:${INK};">${escapeHtml(preview)}</p>` : ''}
                ${extraHtml}
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:4px 0 0;">
                  <tr>
                    <td style="background:${GOLD};border-radius:10px;">
                      <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;background:${GOLD};color:${NAVY};font-weight:800;text-decoration:none;padding:12px 18px;border-radius:10px;font-family:${DISPLAY};">${escapeHtml(ctaLabel)}</a>
                    </td>
                  </tr>
                </table>
                <p style="margin:16px 0 0;font-size:13px;color:${MUTED};">Or open this link: <a href="${escapeHtml(ctaUrl)}" style="color:${NAVY_DEEP};">${escapeHtml(ctaUrl)}</a></p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 24px 20px;background:${PAPER};border-top:1px solid ${LINE};">
                <p style="margin:0;font-size:12px;line-height:1.5;color:${MUTED};">Big Shift Energy · Oakridge Meadows Skilled Nursing &amp; Rehab<br>You received this because email alerts are on for your account. Questions: ${escapeHtml(EMAIL_REPLY_TO)}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

export function announcementEmailContent(
  announcement: AnnouncementAlertInput,
  origin = '',
): Omit<EmailAlertMessage, 'to'> {
  const path = demoPathWithTab('announcements')
  const url = `${origin}${path}`
  const urgent = announcement.priority === 'urgent'
  const title = String(announcement.title || 'New announcement').trim()
  const preview = previewText(announcement.body)
  const subject = urgent ? `Urgent announcement: ${title}` : `Announcement: ${title}`
  const text = [
    urgent ? 'URGENT ANNOUNCEMENT' : 'New announcement',
    title,
    preview,
    '',
    `View it in ${EMAIL_BRAND}: ${url}`,
  ]
    .filter((line, index, lines) => line || lines[index - 1])
    .join('\n')
  return {
    from: EMAIL_FROM,
    replyTo: EMAIL_REPLY_TO,
    subject,
    html: wrapHtml({
      kicker: 'ANNOUNCEMENT',
      title,
      badge: urgent ? 'URGENT' : 'NEW',
      preview,
      ctaLabel: 'View announcement',
      ctaUrl: url,
      origin,
    }),
    text,
    url,
    kind: 'announcement',
    eventKey: announcement.id,
  }
}

function formatNeedDate(date: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return date
  return new Date(`${date}T12:00:00`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function floorLabel(need: NeedSlot): string {
  if (need.role === 'RN' || need.zone === 'House') return 'House'
  return need.zone
}

function needHoursLabel(need: NeedSlot): string {
  if (need.hours == null) return ''
  return `${Number(need.hours).toFixed(1)}h`
}

function needShiftLabel(need: NeedSlot): string {
  const shift = SHIFTS.find((item) => item.id === need.shift)
  return shift ? `${shift.label} · ${shift.hours}` : need.timeLabel
}

function needDetailRows(need: NeedSlot): { label: string; value: string }[] {
  const role = String(need.role || '')
    .trim()
    .toUpperCase() || 'Staff'
  return [
    { label: 'Role', value: role },
    { label: 'Date', value: formatNeedDate(need.date) || need.date },
    { label: 'Shift', value: needShiftLabel(need) },
    { label: 'Unit', value: floorLabel(need) },
    { label: 'Hours', value: needHoursLabel(need) },
    { label: 'Time', value: need.timeLabel && !needShiftLabel(need).includes(need.timeLabel) ? need.timeLabel : '' },
  ].filter((row) => row.value)
}

export function needEmailContent(need: NeedSlot, origin = ''): Omit<EmailAlertMessage, 'to'> {
  const path = demoPathWithTab('open-shifts')
  const url = `${origin}${path}`
  const role = String(need.role || '')
    .trim()
    .toUpperCase() || 'Staff'
  const dateLabel = formatNeedDate(need.date)
  const shiftLabel = needShiftLabel(need)
  const floor = floorLabel(need)
  const hours = needHoursLabel(need)
  const subject = `New ${role} open shift · ${dateLabel || need.date}`
  const text = [
    `A new ${role} NEED shift is open.`,
    `Position: ${role}`,
    `Role: ${role}`,
    dateLabel ? `Date: ${dateLabel}` : '',
    shiftLabel ? `Shift: ${shiftLabel}` : '',
    floor ? `Floor: ${floor}` : '',
    floor ? `Unit: ${floor}` : '',
    hours ? `Hours: ${hours}` : '',
    '',
    `View open shifts: ${url}`,
  ]
    .filter((line, index, lines) => line || lines[index - 1])
    .join('\n')
  return {
    from: EMAIL_FROM,
    replyTo: EMAIL_REPLY_TO,
    subject,
    html: wrapHtml({
      kicker: 'OPEN SHIFT',
      title: `New ${role} NEED`,
      badge: 'NEED',
      rows: needDetailRows(need),
      ctaLabel: 'View open shifts',
      ctaUrl: url,
      origin,
    }),
    text,
    url,
    kind: 'need',
    eventKey: needEventKey(need),
  }
}

export function needDigestEmailContent(needs: NeedSlot[], origin = ''): Omit<EmailAlertMessage, 'to'> {
  const list = (needs || []).filter((need) => need?.role)
  if (list.length <= 1) return needEmailContent(list[0] || ({} as NeedSlot), origin)
  const path = demoPathWithTab('open-shifts')
  const url = `${origin}${path}`
  const role = String(list[0]?.role || '')
    .trim()
    .toUpperCase() || 'Staff'
  const subject = `${list.length} new ${role} open shifts · ${EMAIL_BRAND}`
  const lines = list.map((need) => {
    const dateLabel = formatNeedDate(need.date) || need.date || ''
    return `• ${dateLabel} · ${needShiftLabel(need)} · ${floorLabel(need)}`.replace(/\s+·\s+$/g, '')
  })
  const extraHtml = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;">${list
    .map((need) => {
      const dateLabel = formatNeedDate(need.date) || need.date || ''
      return `<tr><td style="padding:10px 12px;border:1px solid ${LINE};background:${GOLD_SOFT};">
      <div style="font-size:14px;font-weight:800;color:${NAVY};font-family:${DISPLAY};">${escapeHtml(dateLabel)}</div>
      <div style="margin-top:3px;font-size:13px;color:${INK};">${escapeHtml([needShiftLabel(need), floorLabel(need), needHoursLabel(need)].filter(Boolean).join(' · '))}</div>
    </td></tr>`
    })
    .join('')}</table>`
  const text = [`${list.length} new ${role} NEED shifts are open.`, ...lines, '', `View open shifts: ${url}`].join('\n')
  return {
    from: EMAIL_FROM,
    replyTo: EMAIL_REPLY_TO,
    subject,
    html: wrapHtml({
      kicker: 'OPEN SHIFTS',
      title: `${list.length} new ${role} NEEDs`,
      badge: 'NEED',
      preview: 'These open shifts match your role and are ready for pickup.',
      extraHtml,
      ctaLabel: 'View open shifts',
      ctaUrl: url,
      origin,
    }),
    text,
    url,
    kind: 'need',
    eventKey: list.map((need) => needEventKey(need)).join(','),
  }
}

export function previewNeedEmail(origin = ''): Omit<EmailAlertMessage, 'to'> {
  return needEmailContent(
    {
      id: 'preview-need',
      zone: '1st Floor',
      role: 'CNA',
      shift: '1',
      date: '2026-12-26',
      window: 'full',
      hours: 8,
      timeLabel: '7A–3P',
    },
    origin,
  )
}

export function previewAnnouncementEmail(origin = ''): Omit<EmailAlertMessage, 'to'> {
  return announcementEmailContent(
    {
      id: 'preview-announcement',
      title: 'Holiday huddle',
      body: 'Confirm House RN coverage before 6:45 AM and check open shifts before 2nd shift.',
      priority: 'urgent',
    },
    origin,
  )
}

function accountEligible(account: EmailAlertAccount): boolean {
  return account.active && account.emailAlertsEnabled && isValidEmail(account.email) && !isExcludedEmail(account.email)
}

export function announcementEmailRecipients(
  accounts: EmailAlertAccount[],
  authorId = '',
): EmailAlertAccount[] {
  return accounts.filter((account) => accountEligible(account) && account.id !== authorId)
}

export function needEmailRecipients(accounts: EmailAlertAccount[], role: Role | string): EmailAlertAccount[] {
  const wanted = normalizeStaffRole(String(role || '')) || String(role || '')
    .trim()
    .toUpperCase()
  if (!wanted) return []
  return accounts.filter((account) => accountEligible(account) && staffPickupRole(account) === wanted)
}

export function needEventKey(need: Pick<NeedSlot, 'id' | 'date' | 'shift' | 'role' | 'zone' | 'window'>): string {
  return `${need.date}|${need.id || `${need.shift}|${need.role}|${need.zone}|${need.window}`}`
}

export function uniqueNeedSlots(needs: NeedSlot[]): NeedSlot[] {
  const seen = new Set<string>()
  const unique: NeedSlot[] = []
  for (const need of needs) {
    const key = needEventKey(need)
    if (!need.role || seen.has(key)) continue
    seen.add(key)
    unique.push(need)
  }
  return unique
}

export function collectOpenNeeds(assignments: Assignment[], dates: string[]): NeedSlot[] {
  return dates.flatMap((date) => buildDayBoards(assignments, date).flatMap((board) => board.needs))
}

export function snapshotNeedKeys(needs: NeedSlot[]): Map<string, Set<string>> {
  const byDate = new Map<string, Set<string>>()
  for (const need of needs) {
    if (!byDate.has(need.date)) byDate.set(need.date, new Set())
    byDate.get(need.date)?.add(needEventKey(need))
  }
  return byDate
}

export function diffNewlyOpenedNeeds(
  previous: Map<string, Set<string>> | null,
  needs: NeedSlot[],
  dates: string[],
): { next: Map<string, Set<string>>; fresh: NeedSlot[]; closedKeys: string[] } {
  const current = snapshotNeedKeys(needs)
  const next = new Map<string, Set<string>>()
  const fresh: NeedSlot[] = []
  const closedKeys: string[] = []
  if (!previous) {
    for (const date of dates) next.set(date, current.get(date) ?? new Set())
    return { next, fresh, closedKeys }
  }
  for (const date of dates) {
    const currentKeys = current.get(date) ?? new Set<string>()
    const prior = previous.has(date) ? previous.get(date) ?? new Set<string>() : new Set<string>()
    next.set(date, currentKeys)
    for (const key of prior) {
      if (!currentKeys.has(key)) closedKeys.push(key)
    }
    for (const need of needs) {
      if (need.date === date && need.role && !prior.has(needEventKey(need))) fresh.push(need)
    }
  }
  return { next, fresh: uniqueNeedSlots(fresh), closedKeys }
}

function deliveryFeedback(kind: 'announcement' | 'need', sent: number, skipped: number): string {
  if (sent === 0 && skipped > 0) {
    return `Email alerts skipped for ${skipped} opted-out or unmatched account${skipped === 1 ? '' : 's'}.`
  }
  if (sent === 0) return 'No matching email-alert recipients.'
  const noun = kind === 'announcement' ? 'announcement' : 'NEED'
  return `Simulated ${noun} email alert${sent === 1 ? '' : 's'} to ${sent} recipient${sent === 1 ? '' : 's'}.`
}

export function simulateDemoEmailDelivery(
  messages: EmailAlertMessage[],
  skipped = 0,
): EmailDeliveryResult {
  const recipients = [...new Set(messages.map((item) => item.to))]
  const kind = messages[0]?.kind ?? 'announcement'
  return {
    mode: 'demo',
    enabled: true,
    sent: recipients.length,
    skipped,
    recipients,
    messages,
    feedback: deliveryFeedback(kind, recipients.length, skipped),
  }
}

export function buildAnnouncementAlertMessages(
  announcement: AnnouncementAlertInput,
  accounts: EmailAlertAccount[],
  origin = '',
  authorId = '',
  store?: EmailSendStore,
): { messages: EmailAlertMessage[]; skipped: number } {
  const content = announcementEmailContent(announcement, origin)
  const recipients = announcementEmailRecipients(accounts, authorId)
  const skippedBase = accounts.filter((account) => account.active && isValidEmail(account.email)).length - recipients.length
  const messages: EmailAlertMessage[] = []
  let skipped = Math.max(0, skippedBase)
  for (const account of recipients) {
    if (store && announcement.id && !store.claim('announcement', announcement.id, account.email)) {
      skipped += 1
      continue
    }
    messages.push({
      ...content,
      to: account.email,
      dedupeKey: `announcement-${announcement.id || announcement.title}-${account.id}`,
    })
  }
  return { skipped, messages }
}

export function buildNeedAlertMessages(
  needs: NeedSlot[],
  accounts: EmailAlertAccount[],
  origin = '',
  store?: EmailSendStore,
): { messages: EmailAlertMessage[]; skipped: number } {
  const unique = uniqueNeedSlots(needs)
  const byRecipient = new Map<string, { account: EmailAlertAccount; needs: NeedSlot[] }>()
  let skipped = 0
  for (const need of unique) {
    const matching = accounts.filter((account) => staffPickupRole(account) === (normalizeStaffRole(need.role) || need.role))
    const recipients = needEmailRecipients(accounts, need.role)
    skipped += Math.max(0, matching.length - recipients.length)
    for (const account of recipients) {
      const email = normalizeRecipient(account.email)
      if (!byRecipient.has(email)) byRecipient.set(email, { account, needs: [] })
      const entry = byRecipient.get(email)
      if (entry && !entry.needs.some((item) => needEventKey(item) === needEventKey(need))) entry.needs.push(need)
    }
  }
  const messages: EmailAlertMessage[] = []
  for (const { account, needs: recipientNeeds } of byRecipient.values()) {
    const claimed: NeedSlot[] = []
    for (const need of recipientNeeds) {
      if (!store || store.claim('need', needEventKey(need), account.email)) claimed.push(need)
    }
    if (!claimed.length) {
      skipped += 1
      continue
    }
    const content = needDigestEmailContent(claimed, origin)
    messages.push({
      ...content,
      to: account.email,
      dedupeKey: `${account.email}|${claimed.map((need) => needEventKey(need)).join(',')}`,
    })
  }
  return { messages, skipped }
}

export function resendBatchUrl(emailsUrl = DEFAULT_RESEND_EMAILS_URL): string {
  const single = String(emailsUrl || DEFAULT_RESEND_EMAILS_URL)
  if (/\/emails\/batch\/?$/i.test(single)) return single
  return single.replace(/\/emails\/?$/i, '/emails/batch')
}

function resendPayload(message: EmailAlertMessage, from = EMAIL_FROM) {
  return {
    from,
    to: [message.to],
    reply_to: message.replyTo || EMAIL_REPLY_TO,
    subject: message.subject,
    html: message.html,
    text: message.text,
  }
}

async function defaultSleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms))
}

async function readResendError(response: Response): Promise<Error & { status?: number; retryAfterMs?: number }> {
  const detail = await response.text().catch(() => '')
  const error = new Error(`Resend request failed (${response.status})${detail ? `: ${detail}` : ''}`) as Error & {
    status?: number
    retryAfterMs?: number
  }
  error.status = response.status
  error.retryAfterMs = Number(response.headers.get('retry-after')) * 1000 || 0
  return error
}

export async function fetchResend(
  url: string,
  body: unknown,
  options: ResendSendOptions = {},
): Promise<Record<string, unknown>> {
  const fetchImpl = options.fetchImpl ?? fetch
  const sleep = options.sleep ?? defaultSleep
  const attempts = options.attempts ?? 4
  let lastError: Error | null = null
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${options.apiKey || ''}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    })
    if (response.ok) return (await response.json().catch(() => ({}))) as Record<string, unknown>
    lastError = await readResendError(response)
    const retryable = response.status === 429 || response.status >= 500
    if (!retryable || attempt === attempts) throw lastError
    const waitMs = (lastError as { retryAfterMs?: number }).retryAfterMs || Math.min(4000, 500 * 2 ** (attempt - 1))
    await sleep(waitMs)
  }
  throw lastError
}

export async function sendResendEmailBatch(
  messages: EmailAlertMessage[],
  options: ResendSendOptions = {},
): Promise<{ enabled: boolean; sent: number; failed: number; results: { to: string; sent: number; failed?: number; id?: string | null }[] }> {
  if (!options.apiKey) return { enabled: false, sent: 0, failed: 0, results: [] }
  const prepared = messages.filter((message) => isValidEmail(message.to) && !isExcludedEmail(message.to))
  const results: { to: string; sent: number; failed?: number; id?: string | null }[] = []
  const batchUrl = resendBatchUrl(options.emailsUrl)
  for (let index = 0; index < prepared.length; index += RESEND_BATCH_LIMIT) {
    const chunk = prepared.slice(index, index + RESEND_BATCH_LIMIT)
    try {
      const payload = await fetchResend(
        batchUrl,
        chunk.map((message) => resendPayload(message)),
        options,
      )
      const ids = Array.isArray(payload?.data) ? (payload.data as { id?: string }[]) : []
      chunk.forEach((message, offset) => {
        results.push({ to: message.to, sent: 1, id: ids[offset]?.id || null })
      })
    } catch {
      for (const message of chunk) {
        try {
          const single = await fetchResend(options.emailsUrl || DEFAULT_RESEND_EMAILS_URL, resendPayload(message), options)
          results.push({ to: message.to, sent: 1, id: typeof single.id === 'string' ? single.id : null })
        } catch {
          results.push({ to: message.to, sent: 0, failed: 1 })
        }
        await (options.sleep ?? defaultSleep)(550)
      }
    }
  }
  return {
    enabled: true,
    sent: results.reduce((sum, item) => sum + (Number(item.sent) || 0), 0),
    failed: results.reduce((sum, item) => sum + (Number(item.failed) || 0), 0),
    results,
  }
}

/**
 * Production facilities can POST the same branded payload to EMAIL_ALERTS_API_PATH,
 * or send through Resend when an API key is supplied. The static /demo host never
 * calls this path, so preview stays offline-safe.
 */
export async function deliverProductionEmailAlerts(
  messages: EmailAlertMessage[],
  endpoint = EMAIL_ALERTS_API_PATH,
  options: ResendSendOptions & { store?: EmailSendStore } = {},
): Promise<EmailDeliveryResult> {
  const fetchImpl = options.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined)
  if (options.apiKey) {
    const delivered = await sendResendEmailBatch(messages, { ...options, fetchImpl })
    const failed = new Set(delivered.results.filter((item) => !item.sent).map((item) => normalizeRecipient(item.to)))
    if (options.store) {
      for (const message of messages) {
        if (!failed.has(normalizeRecipient(message.to))) continue
        const keys = String(message.eventKey || '')
          .split(',')
          .filter(Boolean)
        for (const eventKey of keys) options.store.release(message.kind, eventKey, message.to)
      }
    }
    const recipients = delivered.results.filter((item) => item.sent).map((item) => item.to)
    return {
      mode: 'production',
      enabled: delivered.enabled,
      sent: delivered.sent,
      skipped: 0,
      failed: delivered.failed,
      recipients,
      messages,
      feedback: delivered.sent
        ? `Email alerts sent to ${delivered.sent} recipient${delivered.sent === 1 ? '' : 's'}.`
        : 'Email alerts could not be delivered.',
    }
  }
  if (!endpoint || !fetchImpl) {
    return {
      mode: 'production',
      enabled: false,
      sent: 0,
      skipped: messages.length,
      recipients: [],
      messages,
      feedback: 'Email alerts stayed queued because the production mail hook is not configured.',
    }
  }
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: EMAIL_FROM, replyTo: EMAIL_REPLY_TO, messages }),
  })
  if (!response.ok) {
    return {
      mode: 'production',
      enabled: true,
      sent: 0,
      skipped: 0,
      recipients: [],
      messages,
      feedback: 'Email alerts could not be delivered.',
    }
  }
  const recipients = [...new Set(messages.map((item) => item.to))]
  return {
    mode: 'production',
    enabled: true,
    sent: recipients.length,
    skipped: 0,
    recipients,
    messages,
    feedback: `Email alerts sent to ${recipients.length} recipient${recipients.length === 1 ? '' : 's'}.`,
  }
}

export function queueDemoEmailAlerts(
  result: EmailDeliveryResult,
  log: EmailDeliveryResult[] = loadEmailAlertLog(),
): EmailDeliveryResult[] {
  const next = [result, ...log].slice(0, 20)
  saveEmailAlertLog(next)
  return next
}
