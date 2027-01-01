import { afterAll, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import pg from 'pg'
import { closePool, createApp } from '../server/src/app'
import { env } from '../server/src/env'
import {
  billingAllowsAccess,
  checkoutBlockReason,
  isFoundingInviteValid,
  mapStripeStatus,
  normalizeCheckoutSelection,
  subscriptionRecordFromStripe,
  STRIPE_SUBSCRIPTION_STATUSES,
} from '../server/src/billing'
import { buildCheckoutLineItems } from '../server/src/stripeBilling'
import { clearPriceCache, resolvePriceId, type StripeGateway } from '../server/src/stripeClient'
import { STRIPE_LOOKUP_KEYS, STRIPE_PRICE_FALLBACKS } from '../server/src/stripeCatalog'

function mockGateway(overrides: Partial<StripeGateway> = {}): StripeGateway {
  return {
    findPriceIdByLookupKey: vi.fn(async () => null),
    createCustomer: vi.fn(async () => ({ id: 'cus_test' })),
    createCheckoutSession: vi.fn(async () => ({ id: 'cs_test', url: 'https://checkout.stripe.test/session' })),
    createPortalSession: vi.fn(async () => ({ url: 'https://billing.stripe.test/session' })),
    retrieveSubscription: vi.fn(async () => {
      throw new Error('retrieveSubscription should be mocked per test')
    }),
    updateSubscriptionItems: vi.fn(async () => {
      throw new Error('updateSubscriptionItems should be mocked per test')
    }),
    constructEvent: vi.fn(() => {
      throw new Error('constructEvent should be mocked per test')
    }),
    ...overrides,
  }
}

describe('Stripe status mapping', () => {
  it('maps every Stripe subscription status and stores trial and period dates', () => {
    for (const status of STRIPE_SUBSCRIPTION_STATUSES) {
      expect(mapStripeStatus(status)).toBe(status)
    }
    expect(mapStripeStatus('canceled')).toBe('canceled')
    expect(mapStripeStatus('not-a-status')).toBe('incomplete')

    const mapped = subscriptionRecordFromStripe({
      id: 'sub_test',
      status: 'trialing',
      customer: 'cus_test',
      trial_end: 1_800_000_000,
      current_period_end: 1_800_086_400,
      metadata: {
        facility_id: 'fac_test',
        plan: 'standard',
        billing_interval: 'month',
        agency_sync: 'true',
      },
    })
    expect(mapped).toMatchObject({
      stripeSubscriptionId: 'sub_test',
      stripeCustomerId: 'cus_test',
      status: 'trialing',
      facilityId: 'fac_test',
      plan: 'standard',
      billingInterval: 'month',
      agencySync: true,
    })
    expect(mapped.trialEnd).toBe(new Date(1_800_000_000 * 1000).toISOString())
    expect(mapped.currentPeriodEnd).toBe(new Date(1_800_086_400 * 1000).toISOString())
  })

  it('reads the period end from a subscription item when the subscription field is absent', () => {
    const mapped = subscriptionRecordFromStripe({
      id: 'sub_item',
      status: 'past_due',
      customer: { id: 'cus_item' },
      items: { data: [{ current_period_end: 1_900_000_000 }] },
    })
    expect(mapped.status).toBe('past_due')
    expect(mapped.stripeCustomerId).toBe('cus_item')
    expect(mapped.currentPeriodEnd).toBe(new Date(1_900_000_000 * 1000).toISOString())
  })
})

describe('billing enforcement', () => {
  it('never blocks when enforcement is off', () => {
    expect(billingAllowsAccess('canceled', false)).toBe(true)
    expect(billingAllowsAccess('unpaid', false)).toBe(true)
  })

  it('blocks canceled, unpaid, and incomplete_expired, and keeps a grace period for past_due', () => {
    expect(billingAllowsAccess('canceled', true)).toBe(false)
    expect(billingAllowsAccess('unpaid', true)).toBe(false)
    expect(billingAllowsAccess('incomplete_expired', true)).toBe(false)
    expect(billingAllowsAccess('past_due', true)).toBe(true)
    expect(billingAllowsAccess('trialing', true)).toBe(true)
    expect(billingAllowsAccess('active', true)).toBe(true)
  })
})

describe('founding invite gating', () => {
  const codes = 'invite-one, invite-two'

  it('accepts only configured invitation codes', () => {
    expect(isFoundingInviteValid('invite-one', codes)).toBe(true)
    expect(isFoundingInviteValid(' invite-two ', codes)).toBe(true)
    expect(isFoundingInviteValid('invite-three', codes)).toBe(false)
    expect(isFoundingInviteValid('', codes)).toBe(false)
    expect(isFoundingInviteValid('invite-one', '')).toBe(false)
  })

  it('refuses founding checkout without a valid invitation code', () => {
    const founding = normalizeCheckoutSelection({ plan: 'founding', foundingInviteCode: 'nope' })
    expect(checkoutBlockReason(founding, codes)).toMatch(/invitation only/i)
    const allowed = normalizeCheckoutSelection({ plan: 'founding', foundingInviteCode: 'invite-one' })
    expect(checkoutBlockReason(allowed, codes)).toBeNull()
    const standard = normalizeCheckoutSelection({ plan: 'founding-please' })
    expect(standard.plan).toBe('standard')
  })

  it('keeps annual checkout on the base plan only', () => {
    const annual = normalizeCheckoutSelection({ plan: 'standard', interval: 'year', agencySync: true })
    expect(annual.interval).toBe('year')
    expect(annual.agencySync).toBe(false)
  })
})

describe('price lookup with Stripe mocks', () => {
  it('prefers lookup_key and falls back to the catalog id without calling live Stripe', async () => {
    clearPriceCache()
    const gateway = mockGateway({
      findPriceIdByLookupKey: vi.fn(async (key) => (key === STRIPE_LOOKUP_KEYS.buildingMonthly ? 'price_test_monthly' : null)),
    })
    await expect(resolvePriceId(gateway, STRIPE_LOOKUP_KEYS.buildingMonthly)).resolves.toBe('price_test_monthly')
    clearPriceCache()
    await expect(resolvePriceId(gateway, STRIPE_LOOKUP_KEYS.buildingAnnual)).resolves.toBe(
      STRIPE_PRICE_FALLBACKS.bse_building_annual,
    )
    expect(gateway.findPriceIdByLookupKey).toHaveBeenCalled()
  })

  it('builds monthly checkout items, including the optional add-on', async () => {
    clearPriceCache()
    const gateway = mockGateway({
      findPriceIdByLookupKey: vi.fn(async (key) => `price_mock_${key}`),
    })
    const items = await buildCheckoutLineItems(
      gateway,
      normalizeCheckoutSelection({ plan: 'standard', interval: 'month', agencySync: true }),
    )
    expect(items.map((item) => item.price)).toEqual([
      'price_mock_bse_building_monthly',
      'price_mock_bse_agency_sync_monthly',
    ])
  })
})

const migrateUrl = process.env.MIGRATE_DATABASE_URL || ''
const describeDb = migrateUrl ? describe : describe.skip

describeDb('founding invite gating on the API', () => {
  const app = createApp()
  const owner = request.agent(app)

  afterAll(async () => {
    await closePool()
  })

  it('defaults new buildings to standard and rejects founding without a valid invite', async () => {
    const previousCodes = env.foundingInviteCodes
    const previousStripe = env.stripeSecretKey
    env.foundingInviteCodes = 'founding-test-code'
    env.stripeSecretKey = ''
    try {
      await request(app).post('/api/auth/register').send({
        email: 'billing.owner@example.com',
        password: 'password-bill-1',
        name: 'Billing Owner',
      })
      const login = await owner.post('/api/auth/login').send({
        email: 'billing.owner@example.com',
        password: 'password-bill-1',
      })
      expect(login.status).toBe(200)

      const denied = await owner.post('/api/facilities').send({ name: 'Invite Needed', plan: 'founding' })
      expect(denied.status).toBe(403)

      const standard = await owner.post('/api/facilities').send({ name: 'Standard Building', plan: 'founding-please' })
      expect(standard.status).toBe(201)

      const invited = await owner.post('/api/facilities').send({
        name: 'Founding Building',
        plan: 'founding',
        foundingInviteCode: 'founding-test-code',
      })
      expect(invited.status).toBe(201)

      const checkout = await owner.post('/api/billing/checkout').send({
        facilityId: standard.body.facility.id,
        plan: 'standard',
        interval: 'month',
      })
      expect(checkout.status).toBe(503)
      expect(checkout.body.fallback).toBe('inquiry')

      const admin = new pg.Client({ connectionString: migrateUrl })
      await admin.connect()
      await admin.query(`SELECT set_config('app.bypass_rls', 'on', false)`)
      const plans = await admin.query(
        `SELECT f.name, s.plan FROM facilities f JOIN subscriptions s ON s.facility_id = f.id WHERE f.name = ANY($1::text[])`,
        [['Standard Building', 'Founding Building']],
      )
      await admin.end()
      expect(plans.rows.find((row) => row.name === 'Standard Building')?.plan).toBe('standard')
      expect(plans.rows.find((row) => row.name === 'Founding Building')?.plan).toBe('founding')
    } finally {
      env.foundingInviteCodes = previousCodes
      env.stripeSecretKey = previousStripe
    }
  })
})
