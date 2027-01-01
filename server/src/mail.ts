import { env } from './env.js'

const EMAIL_FROM = 'Big Shift Energy <alerts@bigshiftenergy.app>'
const EMAIL_REPLY_TO = 'shannon@bigshiftenergy.app'
const EXCLUDED = 'playreviewer@bigshiftenergy.app'
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim())
}

async function fetchResend(url: string, body: unknown): Promise<void> {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`Resend request failed (${response.status})${detail ? `: ${detail}` : ''}`)
  }
}

export async function sendAppEmail(input: {
  to: string
  subject: string
  html: string
  text: string
  attachments?: { filename: string; content: string }[]
}): Promise<{ sent: boolean; logged: boolean }> {
  const to = input.to.trim().toLowerCase()
  if (!isValidEmail(to) || to === EXCLUDED) {
    return { sent: false, logged: false }
  }
  if (!env.resendApiKey) {
    console.log(`[mail:dev] to=${to} subject=${input.subject}\n${input.text}`)
    return { sent: false, logged: true }
  }
  await fetchResend(env.resendEmailsUrl, {
    from: EMAIL_FROM,
    to: [to],
    reply_to: EMAIL_REPLY_TO,
    subject: input.subject,
    html: input.html,
    text: input.text,
    ...(input.attachments?.length ? { attachments: input.attachments } : {}),
  })
  return { sent: true, logged: false }
}

export function brandIconUrl(origin = env.appUrl): string {
  return `${origin.replace(/\/$/, '')}/brand/app-icon.png?v=c4`
}

export function brandedEmailHtml(bodyHtml: string, origin = env.appUrl): string {
  const icon = brandIconUrl(origin)
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F7FA;padding:24px 12px;">
  <tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #D5DEE8;">
      <tr>
        <td style="background:#07294A;padding:18px 24px;border-bottom:4px solid #E0B84A;">
          <img src="${icon}" width="36" height="36" alt="Big Shift Energy" style="display:block;border:0;border-radius:8px;" />
          <div style="color:#E0B84A;font-size:11px;font-weight:800;letter-spacing:0.16em;margin-top:10px;">BIG SHIFT ENERGY</div>
        </td>
      </tr>
      <tr><td style="padding:24px;color:#07294A;font-family:Arial,sans-serif;">${bodyHtml}</td></tr>
    </table>
  </td></tr>
</table>`
}

export function passwordResetEmail(resetUrl: string): { subject: string; html: string; text: string } {
  const subject = 'Reset your Big Shift Energy password'
  const text = [
    'A password reset was requested for your Big Shift Energy account.',
    `Open this link to choose a new password: ${resetUrl}`,
    'If you did not ask for this, you can ignore this email.',
  ].join('\n\n')
  const html = brandedEmailHtml(`<p>A password reset was requested for your Big Shift Energy account.</p>
<p><a href="${resetUrl}">Choose a new password</a></p>
<p>If you did not ask for this, you can ignore this email.</p>`)
  return { subject, html, text }
}

export function manualStaffEmail(subject: string, body: string): { subject: string; html: string; text: string } {
  return {
    subject,
    text: body,
    html: brandedEmailHtml(`<p>${body.replace(/</g, '&lt;')}</p>`),
  }
}
