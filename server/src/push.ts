import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const webpush = require('web-push') as typeof import('web-push')

export function vapidConfig() {
  const publicKey = String(process.env.VAPID_PUBLIC_KEY || '').trim()
  const privateKey = String(process.env.VAPID_PRIVATE_KEY || '').trim()
  const subject = String(process.env.VAPID_SUBJECT || '').trim() || 'mailto:alerts@bigshiftenergy.app'
  return { enabled: Boolean(publicKey && privateKey), publicKey, privateKey, subject }
}

export function publicPushConfig() {
  const config = vapidConfig()
  return { enabled: config.enabled, publicKey: config.enabled ? config.publicKey : null }
}

export async function sendPush(
  subscription: { endpoint: string; keys?: { p256dh?: string; auth?: string } },
  payload: { title: string; body: string },
): Promise<boolean> {
  const config = vapidConfig()
  if (!config.enabled) return false
  webpush.setVapidDetails(config.subject, config.publicKey, config.privateKey)
  await webpush.sendNotification(subscription as import('web-push').PushSubscription, JSON.stringify(payload))
  return true
}
