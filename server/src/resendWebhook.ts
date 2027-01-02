import { createHmac, timingSafeEqual } from 'node:crypto'

const MAX_SKEW_SECONDS = 5 * 60

export interface ResendWebhookHeaders {
  id?: string
  timestamp?: string
  signature?: string
}

function decodeSecret(secret: string): Buffer {
  const trimmed = secret.trim()
  const raw = trimmed.startsWith('whsec_') ? trimmed.slice(6) : trimmed
  return Buffer.from(raw, 'base64')
}

function signaturesMatch(expected: string, header: string): boolean {
  const expectedBuf = Buffer.from(expected)
  for (const part of header.split(' ')) {
    const value = part.includes(',') ? part.slice(part.indexOf(',') + 1) : part
    const actualBuf = Buffer.from(value)
    if (actualBuf.length === expectedBuf.length && timingSafeEqual(actualBuf, expectedBuf)) return true
  }
  return false
}

export function signResendWebhook(payload: string, secret: string, id: string, timestamp: string): string {
  const digest = createHmac('sha256', decodeSecret(secret)).update(`${id}.${timestamp}.${payload}`).digest('base64')
  return `v1,${digest}`
}

export function verifyResendWebhook(payload: string, headers: ResendWebhookHeaders, secret: string): unknown {
  if (!secret) throw new Error('Webhook secret is not configured.')
  const id = headers.id?.trim()
  const timestamp = headers.timestamp?.trim()
  const signature = headers.signature?.trim()
  if (!id || !timestamp || !signature) throw new Error('Missing webhook signature headers.')
  const ts = Number(timestamp)
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > MAX_SKEW_SECONDS) {
    throw new Error('Webhook timestamp is outside the allowed window.')
  }
  const expected = createHmac('sha256', decodeSecret(secret)).update(`${id}.${timestamp}.${payload}`).digest('base64')
  if (!signaturesMatch(expected, signature)) throw new Error('Webhook signature verification failed.')
  return JSON.parse(payload) as unknown
}

export function readSvixHeaders(req: { header(name: string): string | undefined }): ResendWebhookHeaders {
  return {
    id: req.header('svix-id') || req.header('webhook-id'),
    timestamp: req.header('svix-timestamp') || req.header('webhook-timestamp'),
    signature: req.header('svix-signature') || req.header('webhook-signature'),
  }
}
