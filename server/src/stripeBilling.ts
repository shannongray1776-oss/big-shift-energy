import type Stripe from 'stripe'
import {
  checkoutBlockReason,
  customerIdOf,
  normalizeCheckoutSelection,
  subscriptionRecordFromStripe,
  type CheckoutSelection,
  type MappedSubscription,
} from './billing.js'
import { withBypass, type DbClient } from './db.js'
import { env, stripeCheckoutEnabled } from './env.js'
import {
  FOUNDING_TRIAL_DAYS,
  STANDARD_TRIAL_DAYS,
  STRIPE_LOOKUP_KEYS,
} from './stripeCatalog.js'
import { resolvePriceId, type StripeGateway } from './stripeClient.js'

export interface CheckoutLineItem {
  price: string
  quantity: number
  tax_rates?: string[]
}

export async function buildCheckoutLineItems(
  gateway: StripeGateway,
  selection: CheckoutSelection,
): Promise<CheckoutLineItem[]> {
  const tax = env.stripeTaxRateId ? { tax_rates: [env.stripeTaxRateId] } : {}
  if (selection.plan === 'founding') {
    return [{ price: await resolvePriceId(gateway, STRIPE_LOOKUP_KEYS.foundingMonthly), quantity: 1, ...tax }]
  }
  const baseKey = selection.interval === 'year' ? STRIPE_LOOKUP_KEYS.buildingAnnual : STRIPE_LOOKUP_KEYS.buildingMonthly
  const items: CheckoutLineItem[] = [{ price: await resolvePriceId(gateway, baseKey), quantity: 1, ...tax }]
  if (selection.agencySync) {
    items.push({ price: await resolvePriceId(gateway, STRIPE_LOOKUP_KEYS.agencySyncMonthly), quantity: 1, ...tax })
  }
  return items
}

export async function createCheckoutSessionForFacility(
  gateway: StripeGateway,
  input: {
    facilityId: string
    userId: string
    email: string
    name: string
    facilityName: string
    selection: CheckoutSelection
    existingCustomerId?: string | null
  },
): Promise<{ url: string }> {
  const blocked = checkoutBlockReason(input.selection)
  if (blocked) {
    const error = new Error(blocked) as Error & { status: number }
    error.status = 403
    throw error
  }
  const customerId =
    input.existingCustomerId ||
    (
      await gateway.createCustomer({
        email: input.email,
        name: input.name,
        facilityId: input.facilityId,
        userId: input.userId,
      })
    ).id
  const trialDays = input.selection.plan === 'founding' ? FOUNDING_TRIAL_DAYS : STANDARD_TRIAL_DAYS
  const appUrl = env.appUrl.replace(/\/$/, '')
  const metadata = {
    facility_id: input.facilityId,
    user_id: input.userId,
    plan: input.selection.plan,
    billing_interval: input.selection.interval,
    agency_sync: input.selection.agencySync ? 'true' : 'false',
  }
  const session = await gateway.createCheckoutSession({
    mode: 'subscription',
    customer: customerId,
    client_reference_id: input.facilityId,
    payment_method_collection: 'always',
    line_items: await buildCheckoutLineItems(gateway, input.selection),
    success_url: `${appUrl}/app?checkout=success`,
    cancel_url: `${appUrl}/billing?checkout=canceled`,
    metadata,
    subscription_data: {
      trial_period_days: trialDays,
      metadata,
    },
  })
  if (!session.url) {
    throw new Error('Stripe did not return a checkout URL.')
  }
  await withBypass((client) =>
    client.query(
      `UPDATE subscriptions
       SET stripe_customer_id = $2,
           plan = $3,
           billing_interval = $4,
           agency_sync = $5,
           updated_at = now()
       WHERE facility_id = $1`,
      [input.facilityId, customerId, input.selection.plan, input.selection.interval, input.selection.agencySync],
    ),
  )
  return { url: session.url }
}

async function facilityIdsForSubscription(client: DbClient, mapped: MappedSubscription, fallbackFacilityId?: string | null) {
  const ids = new Set<string>()
  if (mapped.facilityId) ids.add(mapped.facilityId)
  if (fallbackFacilityId) ids.add(fallbackFacilityId)
  if (mapped.stripeSubscriptionId) {
    const bySub = await client.query(`SELECT facility_id FROM subscriptions WHERE stripe_subscription_id = $1`, [
      mapped.stripeSubscriptionId,
    ])
    for (const row of bySub.rows) ids.add(row.facility_id as string)
  }
  if (mapped.stripeCustomerId) {
    const byCustomer = await client.query(`SELECT facility_id FROM subscriptions WHERE stripe_customer_id = $1`, [
      mapped.stripeCustomerId,
    ])
    for (const row of byCustomer.rows) ids.add(row.facility_id as string)
  }
  return [...ids]
}

export async function applyMappedSubscription(
  mapped: MappedSubscription,
  fallbackFacilityId?: string | null,
): Promise<string[]> {
  return withBypass(async (client) => {
    const facilityIds = await facilityIdsForSubscription(client, mapped, fallbackFacilityId)
    for (const facilityId of facilityIds) {
      await client.query(`UPDATE facilities SET billing_status = $2 WHERE id = $1`, [facilityId, mapped.status])
      await client.query(
        `UPDATE subscriptions
         SET status = $2,
             stripe_customer_id = COALESCE($3, stripe_customer_id),
             stripe_subscription_id = COALESCE($4, stripe_subscription_id),
             trial_end = COALESCE($5, trial_end),
             current_period_end = COALESCE($6, current_period_end),
             plan = COALESCE($7, plan),
             billing_interval = COALESCE($8, billing_interval),
             agency_sync = CASE WHEN $9 THEN true ELSE agency_sync END,
             updated_at = now()
         WHERE facility_id = $1`,
        [
          facilityId,
          mapped.status,
          mapped.stripeCustomerId,
          mapped.stripeSubscriptionId,
          mapped.trialEnd,
          mapped.currentPeriodEnd,
          mapped.plan,
          mapped.billingInterval,
          mapped.agencySync,
        ],
      )
    }
    return facilityIds
  })
}

async function eventAlreadyProcessed(eventId: string): Promise<boolean> {
  return withBypass(async (client) => {
    const existing = await client.query(`SELECT 1 FROM stripe_webhook_events WHERE id = $1`, [eventId])
    return Boolean(existing.rowCount)
  })
}

async function markEventProcessed(event: Stripe.Event): Promise<void> {
  await withBypass((client) =>
    client.query(`INSERT INTO stripe_webhook_events (id, type) VALUES ($1,$2) ON CONFLICT (id) DO NOTHING`, [
      event.id,
      event.type,
    ]),
  )
}

async function subscriptionFromInvoice(gateway: StripeGateway, invoice: Stripe.Invoice): Promise<Stripe.Subscription | null> {
  const raw = invoice as Stripe.Invoice & {
    subscription?: string | { id?: string } | null
    parent?: { subscription_details?: { subscription?: string | { id?: string } | null } }
  }
  const value = raw.subscription ?? raw.parent?.subscription_details?.subscription
  const id = typeof value === 'string' ? value : value?.id
  if (!id) return null
  return gateway.retrieveSubscription(id)
}

export async function handleStripeEvent(gateway: StripeGateway, event: Stripe.Event): Promise<{ duplicate: boolean }> {
  if (await eventAlreadyProcessed(event.id)) return { duplicate: true }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session
    const facilityId = session.client_reference_id || session.metadata?.facility_id || null
    const subscriptionId = typeof session.subscription === 'string' ? session.subscription : session.subscription?.id
    if (subscriptionId) {
      const subscription = await gateway.retrieveSubscription(subscriptionId)
      const mapped = subscriptionRecordFromStripe(subscription)
      if (!mapped.facilityId && facilityId) mapped.facilityId = facilityId
      if (!mapped.stripeCustomerId) mapped.stripeCustomerId = customerIdOf(session.customer)
      await applyMappedSubscription(mapped, facilityId)
    } else if (facilityId) {
      await applyMappedSubscription(
        {
          stripeSubscriptionId: null,
          stripeCustomerId: customerIdOf(session.customer),
          status: 'incomplete',
          trialEnd: null,
          currentPeriodEnd: null,
          facilityId,
          plan: session.metadata?.plan || null,
          billingInterval: session.metadata?.billing_interval || null,
          agencySync: session.metadata?.agency_sync === 'true',
        },
        facilityId,
      )
    }
    await markEventProcessed(event)
    return { duplicate: false }
  }

  if (
    event.type === 'customer.subscription.created' ||
    event.type === 'customer.subscription.updated' ||
    event.type === 'customer.subscription.deleted'
  ) {
    const subscription = event.data.object as Stripe.Subscription
    const mapped = subscriptionRecordFromStripe(subscription)
    if (event.type === 'customer.subscription.deleted') mapped.status = 'canceled'
    await applyMappedSubscription(mapped)
    await markEventProcessed(event)
    return { duplicate: false }
  }

  if (event.type === 'invoice.paid' || event.type === 'invoice.payment_failed') {
    const invoice = event.data.object as Stripe.Invoice
    const subscription = await subscriptionFromInvoice(gateway, invoice)
    if (subscription) {
      const mapped = subscriptionRecordFromStripe(subscription)
      if (event.type === 'invoice.payment_failed' && mapped.status === 'active') mapped.status = 'past_due'
      await applyMappedSubscription(mapped)
    }
    await markEventProcessed(event)
    return { duplicate: false }
  }

  await markEventProcessed(event)
  return { duplicate: false }
}

export async function syncAdditionalBuildingBilling(
  gateway: StripeGateway,
  input: { userId: string; newFacilityId: string },
): Promise<{ synced: boolean; reason?: string }> {
  if (!stripeCheckoutEnabled()) return { synced: false, reason: 'stripe_unconfigured' }
  const owner = await withBypass(async (client) => {
    const result = await client.query(
      `SELECT s.facility_id, s.stripe_subscription_id, s.stripe_customer_id, s.plan, s.billing_interval, s.agency_sync, s.status
       FROM facility_memberships m
       JOIN subscriptions s ON s.facility_id = m.facility_id
       WHERE m.user_id = $1 AND m.role = 'owner_admin' AND s.stripe_subscription_id IS NOT NULL
       ORDER BY s.created_at
       LIMIT 1`,
      [input.userId],
    )
    const count = await client.query(
      `SELECT COUNT(*)::int AS count
       FROM facility_memberships
       WHERE user_id = $1 AND role = 'owner_admin'`,
      [input.userId],
    )
    return { subscription: result.rows[0] as
      | {
          facility_id: string
          stripe_subscription_id: string
          stripe_customer_id: string | null
          plan: string | null
          billing_interval: string | null
          agency_sync: boolean
          status: string
        }
      | undefined, buildingCount: count.rows[0].count as number }
  })
  if (!owner.subscription) return { synced: false, reason: 'no_subscription' }
  if (owner.subscription.plan === 'founding' || owner.subscription.billing_interval === 'year') {
    return { synced: false, reason: 'inquiry_required' }
  }

  const additionalQty = Math.max(0, owner.buildingCount - 1)
  const subscription = await gateway.retrieveSubscription(owner.subscription.stripe_subscription_id)
  const additionalPrice = await resolvePriceId(gateway, STRIPE_LOOKUP_KEYS.additionalBuildingMonthly)
  const agencyPrice = owner.subscription.agency_sync
    ? await resolvePriceId(gateway, STRIPE_LOOKUP_KEYS.agencySyncMonthly)
    : null
  const items: Array<{ id?: string; price?: string; quantity?: number }> = []
  const existingAdditional = subscription.items.data.find((item) => item.price.id === additionalPrice)
  if (additionalQty > 0) {
    items.push(existingAdditional ? { id: existingAdditional.id, quantity: additionalQty } : { price: additionalPrice, quantity: additionalQty })
  }
  if (agencyPrice) {
    const existingAgency = subscription.items.data.find((item) => item.price.id === agencyPrice)
    items.push(
      existingAgency
        ? { id: existingAgency.id, quantity: owner.buildingCount }
        : { price: agencyPrice, quantity: owner.buildingCount },
    )
  }
  if (items.length > 0) {
    await gateway.updateSubscriptionItems(subscription.id, items)
  }
  await withBypass((client) =>
    client.query(
      `UPDATE subscriptions
       SET stripe_customer_id = $2,
           stripe_subscription_id = $3,
           status = $4,
           plan = $5,
           billing_interval = $6,
           agency_sync = $7,
           updated_at = now()
       WHERE facility_id = $1`,
      [
        input.newFacilityId,
        owner.subscription!.stripe_customer_id,
        owner.subscription!.stripe_subscription_id,
        owner.subscription!.status,
        owner.subscription!.plan,
        owner.subscription!.billing_interval,
        owner.subscription!.agency_sync,
      ],
    ),
  )
  await withBypass((client) =>
    client.query(`UPDATE facilities SET billing_status = $2 WHERE id = $1`, [input.newFacilityId, owner.subscription!.status]),
  )
  return { synced: true }
}

export { normalizeCheckoutSelection }
