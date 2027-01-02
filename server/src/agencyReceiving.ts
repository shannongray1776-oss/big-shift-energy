import { env } from './env.js'

export interface ReceivedEmailContent {
  id: string
  from: string
  to: string[]
  subject: string
  text: string | null
  html: string | null
  attachments: Array<{ id: string; filename: string; contentType: string; downloadUrl?: string }>
}

export interface ReceivingClient {
  getEmail(emailId: string): Promise<ReceivedEmailContent>
}

async function resendGet(path: string): Promise<unknown> {
  const response = await fetch(`https://api.resend.com${path}`, {
    headers: { Authorization: `Bearer ${env.resendApiKey}` },
  })
  if (!response.ok) {
    throw new Error(`Resend receiving request failed (${response.status})`)
  }
  return response.json()
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item))
  if (typeof value === 'string' && value) return [value]
  return []
}

export const liveReceivingClient: ReceivingClient = {
  async getEmail(emailId: string): Promise<ReceivedEmailContent> {
    const payload = (await resendGet(`/emails/receiving/${encodeURIComponent(emailId)}`)) as Record<string, unknown>
    const attachmentsPayload = (await resendGet(
      `/emails/receiving/${encodeURIComponent(emailId)}/attachments`,
    ).catch(() => ({ data: [] }))) as { data?: Array<Record<string, unknown>> }
    const attachments = (attachmentsPayload.data ?? []).map((item) => ({
      id: String(item.id || ''),
      filename: String(item.filename || 'attachment'),
      contentType: String(item.content_type || ''),
      downloadUrl: typeof item.download_url === 'string' ? item.download_url : undefined,
    }))
    let text = typeof payload.text === 'string' ? payload.text : null
    if (!text) {
      for (const attachment of attachments) {
        if (!attachment.downloadUrl) continue
        if (!/text\/plain|text\/csv|application\/json/i.test(attachment.contentType)) continue
        const file = await fetch(attachment.downloadUrl)
        if (!file.ok) continue
        const body = await file.text()
        text = `${text || ''}\n${body}`.trim()
      }
    }
    return {
      id: String(payload.id || emailId),
      from: String(payload.from || ''),
      to: asStringArray(payload.to),
      subject: String(payload.subject || ''),
      text,
      html: typeof payload.html === 'string' ? payload.html : null,
      attachments,
    }
  },
}

let receivingClient: ReceivingClient = liveReceivingClient

export function getReceivingClient(): ReceivingClient {
  return receivingClient
}

export function setReceivingClient(client: ReceivingClient | null) {
  receivingClient = client ?? liveReceivingClient
}
