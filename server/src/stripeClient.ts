import Stripe from 'stripe'
import { env, stripeCheckoutEnabled } from './env.js'
import { STRIPE_PRICE_FALLBACKS, type StripeLookupKey } from './stripeCatalog.js'

export interface StripePriceGateway {
  findPriceIdByLookupKey(lookupKey: string): Promise<string | null>
}

export interface StripeGateway extends StripePriceGateway {
  createCustomer(input: { email: string; name: string; facilityId: string; userId: string }): Promise<{ id: string }>
  createCheckoutSession(input: Stripe.Checkout.SessionCreateParams): Promise<{ id: string; url: string | null }>
  createPortalSession(input: { customerId: string; returnUrl: string }): Promise<{ url: string }>
  retrieveSubscription(id: string): Promise<Stripe.Subscription>
  updateSubscriptionItems(
    subscriptionId: string,
    items: Array<{ id?: string; price?: string; quantity?: number; deleted?: boolean }>,
  ): Promise<Stripe.Subscription>
  constructEvent(payload: Buffer, signature: string, secret: string): Stripe.Event
}

let stripeSingleton: Stripe | null = null
const priceCache = new Map<string, string>()

export function getStripe(): Stripe {
  if (!stripeCheckoutEnabled()) {
    throw new Error('Stripe is not configured.')
  }
  if (!stripeSingleton) {
    stripeSingleton = new Stripe(env.stripeSecretKey)
  }
  return stripeSingleton
}

export function createLiveStripeGateway(): StripeGateway {
  const stripe = getStripe()
  return {
    async findPriceIdByLookupKey(lookupKey) {
      const listed = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 })
      return listed.data[0]?.id ?? null
    },
    async createCustomer(input) {
      const customer = await stripe.customers.create({
        email: input.email,
        name: input.name,
        metadata: { facility_id: input.facilityId, user_id: input.userId },
      })
      return { id: customer.id }
    },
    async createCheckoutSession(input) {
      const session = await stripe.checkout.sessions.create(input)
      return { id: session.id, url: session.url }
    },
    async createPortalSession(input) {
      const session = await stripe.billingPortal.sessions.create({
        customer: input.customerId,
        return_url: input.returnUrl,
      })
      return { url: session.url }
    },
    retrieveSubscription(id) {
      return stripe.subscriptions.retrieve(id)
    },
    updateSubscriptionItems(subscriptionId, items) {
      return stripe.subscriptions.update(subscriptionId, {
        items,
        proration_behavior: 'create_prorations',
      })
    },
    constructEvent(payload, signature, secret) {
      return stripe.webhooks.constructEvent(payload, signature, secret)
    },
  }
}

export async function resolvePriceId(gateway: StripePriceGateway, lookupKey: StripeLookupKey): Promise<string> {
  const cached = priceCache.get(lookupKey)
  if (cached) return cached
  try {
    const found = await gateway.findPriceIdByLookupKey(lookupKey)
    if (found) {
      priceCache.set(lookupKey, found)
      return found
    }
  } catch (error) {
    console.error(`Stripe lookup_key ${lookupKey} failed; using the catalog fallback.`, error)
  }
  const fallback = STRIPE_PRICE_FALLBACKS[lookupKey]
  priceCache.set(lookupKey, fallback)
  return fallback
}

export function clearPriceCache() {
  priceCache.clear()
}
