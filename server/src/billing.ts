import { timingSafeEqual } from 'node:crypto'
import { env } from './env.js'

export const STRIPE_SUBSCRIPTION_STATUSES = [
  'trialing',
  'active',
  'past_due',
  'unpaid',
  'canceled',
  'incomplete',
  'incomplete_expired',
  'paused',
] as const

export type StripeSubscriptionStatus = (typeof STRIPE_SUBSCRIPTION_STATUSES)[number]

const BLOCKED = new Set(['canceled', 'unpaid', 'incomplete_expired'])

export function mapStripeStatus(status: string | null | undefined): StripeSubscriptionStatus {
  if (status && (STRIPE_SUBSCRIPTION_STATUSES as readonly string[]).includes(status)) {
    return status as StripeSubscriptionStatus
  }
  return 'incomplete'
}

export function billingAllowsAccess(status: string | null | undefined, enforce = env.billingEnforce): boolean {
  if (!enforce) return true
  if (!status) return true
  return !BLOCKED.has(status)
}

export function foundingInviteCodes(raw = env.foundingInviteCodes): string[] {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left)
  const b = Buffer.from(right)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export function isFoundingInviteValid(code: string | null | undefined, raw = env.foundingInviteCodes): boolean {
  const candidate = String(code || '').trim()
  if (!candidate) return false
  return foundingInviteCodes(raw).some((allowed) => safeEqual(candidate, allowed))
}

export function unixToIso(value: number | null | undefined): string | null {
  if (!value || !Number.isFinite(value)) return null
  return new Date(value * 1000).toISOString()
}

export interface StripeSubscriptionLike {
  id?: string
  status?: string | null
  customer?: string | { id?: string } | null
  trial_end?: number | null
  current_period_end?: number | null
  metadata?: Record<string, string> | null
  items?: {
    data?: Array<{
      current_period_end?: number | null
      price?: { id?: string; lookup_key?: string | null } | string | null
      quantity?: number | null
    }>
  } | null
}

export interface MappedSubscription {
  stripeSubscriptionId: string | null
  stripeCustomerId: string | null
  status: StripeSubscriptionStatus
  trialEnd: string | null
  currentPeriodEnd: string | null
  facilityId: string | null
  plan: string | null
  billingInterval: string | null
  agencySync: boolean
}

export function customerIdOf(customer: StripeSubscriptionLike['customer']): string | null {
  if (!customer) return null
  if (typeof customer === 'string') return customer
  return customer.id || null
}

export function subscriptionRecordFromStripe(subscription: StripeSubscriptionLike): MappedSubscription {
  const itemPeriod = subscription.items?.data?.find((item) => item.current_period_end)?.current_period_end
  const metadata = subscription.metadata || {}
  return {
    stripeSubscriptionId: subscription.id || null,
    stripeCustomerId: customerIdOf(subscription.customer),
    status: mapStripeStatus(subscription.status),
    trialEnd: unixToIso(subscription.trial_end),
    currentPeriodEnd: unixToIso(subscription.current_period_end ?? itemPeriod ?? null),
    facilityId: metadata.facility_id || metadata.facilityId || null,
    plan: metadata.plan || null,
    billingInterval: metadata.billing_interval || metadata.interval || null,
    agencySync: metadata.agency_sync === 'true',
  }
}

export type BillingPlan = 'standard' | 'founding'
export type BillingInterval = 'month' | 'year'

export interface CheckoutSelection {
  plan: BillingPlan
  interval: BillingInterval
  agencySync: boolean
  foundingInviteCode?: string
}

export function normalizeCheckoutSelection(input: {
  plan?: string | null
  interval?: string | null
  agencySync?: boolean | null
  foundingInviteCode?: string | null
}): CheckoutSelection {
  const plan: BillingPlan = input.plan === 'founding' ? 'founding' : 'standard'
  const interval: BillingInterval = input.interval === 'year' || input.interval === 'annual' ? 'year' : 'month'
  return {
    plan,
    interval: plan === 'founding' ? 'month' : interval,
    agencySync: Boolean(input.agencySync) && plan === 'standard' && interval === 'month',
    foundingInviteCode: input.foundingInviteCode || undefined,
  }
}

export function checkoutBlockReason(selection: CheckoutSelection, inviteCodes = env.foundingInviteCodes): string | null {
  if (selection.plan === 'founding' && !isFoundingInviteValid(selection.foundingInviteCode, inviteCodes)) {
    return 'Founding Facilities are available by invitation only.'
  }
  return null
}
