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
  })
  return { sent: true, logged: false }
}

export function passwordResetEmail(resetUrl: string): { subject: string; html: string; text: string } {
  const subject = 'Reset your Big Shift Energy password'
  const text = [
    'A password reset was requested for your Big Shift Energy account.',
    `Open this link to choose a new password: ${resetUrl}`,
    'If you did not ask for this, you can ignore this email.',
  ].join('\n\n')
  const html = `<p>A password reset was requested for your Big Shift Energy account.</p>
<p><a href="${resetUrl}">Choose a new password</a></p>
<p>If you did not ask for this, you can ignore this email.</p>`
  return { subject, html, text }
}
