import { env } from './env.js'

const BLOCKED = new Set(['canceled'])

export function billingAllowsAccess(status: string | null | undefined): boolean {
  if (!env.billingEnforce) return true
  if (!status) return true
  return !BLOCKED.has(status)
}
