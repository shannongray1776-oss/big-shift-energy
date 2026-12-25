import type { PreviewStaff } from './preview'
import type { NeedSlot, Role } from './types'
import { demoPathWithTab } from './demoTabs'
import { SHIFTS } from './staffing'

export const EMAIL_BRAND = 'Big Shift Energy'
export const EMAIL_FROM = 'Big Shift Energy <alerts@bigshiftenergy.app>'
export const EMAIL_REPLY_TO = 'shannon@bigshiftenergy.app'
export const EMAIL_ALERTS_API_PATH = '/api/email-alerts'
export const EMAIL_PREFS_KEY = 'bse-demo-email-alerts-v1'
export const EMAIL_LOG_KEY = 'bse-demo-email-log-v1'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PREVIEW_MAX = 180
const NAVY = '#07294A'
const GOLD = '#D4A843'

export interface EmailAlertAccount extends PreviewStaff {
  email: string
  emailAlertsEnabled: boolean
  active: boolean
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
}

export interface EmailDeliveryResult {
  mode: 'demo' | 'production'
  enabled: boolean
  sent: number
  skipped: number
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

export function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(String(value || '').trim())
}

export function demoEmailForName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '')
  return `${slug || 'staff'}@oakridge.example`
}

export function staffEmailAccounts(
  directory: PreviewStaff[],
  prefs: Record<string, boolean> = {},
): EmailAlertAccount[] {
  return directory.map((staff) => ({
    ...staff,
    email: demoEmailForName(staff.name),
    emailAlertsEnabled: prefs[staff.id] !== false,
    active: true,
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

export function clearEmailAlertStorage(): void {
  localStorage.removeItem(EMAIL_PREFS_KEY)
  localStorage.removeItem(EMAIL_LOG_KEY)
}

function wrapHtml({
  kicker,
  title,
  badge,
  rows,
  preview,
  ctaLabel,
  ctaUrl,
}: {
  kicker: string
  title: string
  badge?: string
  rows?: { label: string; value: string }[]
  preview?: string
  ctaLabel: string
  ctaUrl: string
}): string {
  const badgeHtml = badge
    ? `<span style="display:inline-block;background:${GOLD};color:${NAVY};font-weight:800;font-size:12px;letter-spacing:0.06em;padding:4px 10px;border-radius:999px;margin:0 0 12px;">${escapeHtml(badge)}</span>`
    : ''
  const rowHtml = (rows || [])
    .map(
      (row) =>
        `<tr><td style="padding:4px 0;color:${NAVY};font-size:15px;"><strong>${escapeHtml(row.label)}:</strong> ${escapeHtml(row.value)}</td></tr>`,
    )
    .join('')
  return `<!DOCTYPE html>
<html>
  <body style="margin:0;padding:0;background:#f4f7fa;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:${NAVY};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f7fa;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #d5dee8;">
            <tr>
              <td style="background:${NAVY};padding:20px 24px;border-bottom:4px solid ${GOLD};">
                <div style="color:${GOLD};font-size:12px;font-weight:800;letter-spacing:0.14em;font-family:'Plus Jakarta Sans',Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">BIG SHIFT ENERGY</div>
                <div style="color:#ffffff;font-size:22px;font-weight:800;margin-top:4px;letter-spacing:-0.02em;font-family:'Plus Jakarta Sans',Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">Floor staffing alerts</div>
              </td>
            </tr>
            <tr>
              <td style="padding:24px;">
                <div style="color:${GOLD};font-size:12px;font-weight:800;letter-spacing:0.12em;margin-bottom:8px;">${escapeHtml(kicker)}</div>
                ${badgeHtml}
                <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:${NAVY};letter-spacing:-0.025em;font-family:'Plus Jakarta Sans',Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">${escapeHtml(title)}</h1>
                ${rowHtml ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;">${rowHtml}</table>` : ''}
                ${preview ? `<p style="margin:0 0 20px;font-size:15px;line-height:1.5;color:#123E66;">${escapeHtml(preview)}</p>` : ''}
                <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;background:${GOLD};color:${NAVY};font-weight:800;text-decoration:none;padding:12px 18px;border-radius:10px;">${escapeHtml(ctaLabel)}</a>
                <p style="margin:18px 0 0;font-size:13px;color:#4d6278;">Or open this link: <a href="${escapeHtml(ctaUrl)}" style="color:${NAVY};">${escapeHtml(ctaUrl)}</a></p>
                <p style="margin:12px 0 0;font-size:12px;color:#4d6278;">Questions: ${escapeHtml(EMAIL_REPLY_TO)}</p>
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
      badge: urgent ? 'URGENT' : '',
      preview,
      ctaLabel: 'View announcement',
      ctaUrl: url,
    }),
    text,
    url,
    kind: 'announcement',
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

export function needEmailContent(need: NeedSlot, origin = ''): Omit<EmailAlertMessage, 'to'> {
  const path = demoPathWithTab('open-shifts')
  const url = `${origin}${path}`
  const role = String(need.role || '').trim().toUpperCase() || 'Staff'
  const dateLabel = formatNeedDate(need.date)
  const shift = SHIFTS.find((item) => item.id === need.shift)
  const shiftLabel = shift ? `${shift.label} · ${shift.hours}` : need.timeLabel
  const floor = need.role === 'RN' || need.zone === 'House' ? 'House' : need.zone
  const subject = `New ${role} open shift · ${dateLabel || need.date}`
  const text = [
    `A new ${role} NEED shift is open.`,
    `Position: ${role}`,
    dateLabel ? `Date: ${dateLabel}` : '',
    shiftLabel ? `Shift: ${shiftLabel}` : '',
    floor ? `Floor: ${floor}` : '',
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
      rows: [
        { label: 'Position', value: role },
        { label: 'Date', value: dateLabel || need.date },
        { label: 'Shift', value: shiftLabel },
        { label: 'Floor', value: floor },
      ].filter((row) => row.value),
      ctaLabel: 'View open shifts',
      ctaUrl: url,
    }),
    text,
    url,
    kind: 'need',
  }
}

export function announcementEmailRecipients(
  accounts: EmailAlertAccount[],
  authorId = '',
): EmailAlertAccount[] {
  return accounts.filter(
    (account) =>
      account.active &&
      account.id !== authorId &&
      account.emailAlertsEnabled &&
      isValidEmail(account.email),
  )
}

export function needEmailRecipients(accounts: EmailAlertAccount[], role: Role | string): EmailAlertAccount[] {
  const wanted = String(role || '')
    .trim()
    .toUpperCase()
  if (!wanted) return []
  return accounts.filter(
    (account) =>
      account.active &&
      account.emailAlertsEnabled &&
      isValidEmail(account.email) &&
      String(account.role).toUpperCase() === wanted,
  )
}

export function uniqueNeedSlots(needs: NeedSlot[]): NeedSlot[] {
  const seen = new Set<string>()
  const unique: NeedSlot[] = []
  for (const need of needs) {
    const key = need.id || `${need.date}|${need.shift}|${need.role}|${need.zone}|${need.window}`
    if (!need.role || seen.has(key)) continue
    seen.add(key)
    unique.push(need)
  }
  return unique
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
): { messages: EmailAlertMessage[]; skipped: number } {
  const content = announcementEmailContent(announcement, origin)
  const recipients = announcementEmailRecipients(accounts, authorId)
  const skipped = accounts.filter((account) => account.active && isValidEmail(account.email)).length - recipients.length
  return {
    skipped: Math.max(0, skipped),
    messages: recipients.map((account) => ({ ...content, to: account.email })),
  }
}

export function buildNeedAlertMessages(
  needs: NeedSlot[],
  accounts: EmailAlertAccount[],
  origin = '',
): { messages: EmailAlertMessage[]; skipped: number } {
  const unique = uniqueNeedSlots(needs)
  const messages: EmailAlertMessage[] = []
  const seen = new Set<string>()
  let skipped = 0
  for (const need of unique) {
    const content = needEmailContent(need, origin)
    const matching = accounts.filter((account) => String(account.role).toUpperCase() === String(need.role).toUpperCase())
    const recipients = needEmailRecipients(accounts, need.role)
    skipped += Math.max(0, matching.length - recipients.length)
    for (const account of recipients) {
      const key = `${account.id}|${need.id}`
      if (seen.has(key)) continue
      seen.add(key)
      messages.push({ ...content, to: account.email })
    }
  }
  return { messages, skipped }
}

/**
 * Production facilities can POST the same branded payload to EMAIL_ALERTS_API_PATH.
 * The static /demo host never calls this path, so preview stays offline-safe.
 */
export async function deliverProductionEmailAlerts(
  messages: EmailAlertMessage[],
  endpoint = EMAIL_ALERTS_API_PATH,
): Promise<EmailDeliveryResult> {
  if (!endpoint || typeof fetch !== 'function') {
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
  const response = await fetch(endpoint, {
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
