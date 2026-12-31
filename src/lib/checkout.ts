export const STRIPE_PAYMENT_LINKS = { foundingPilotUrl: '', launchPlanUrl: '' }
export const LEGAL_ENTITY = 'SolReviva Longevity LLC'

export type CheckoutPlan = 'founding' | 'standard'

export const FOUNDING_PLAN_LABEL =
  'Founding Facilities — by invitation, 3 months free, then $150/mo for life'
export const STANDARD_PLAN_LABEL =
  'Standard — $199/mo per building, 14-day free trial, card required'

export function isStripePaymentLink(url: string): boolean {
  return /^https:\/\/buy\.stripe\.com\/.+/i.test(url.trim())
}

export function stripeUrlForPlan(plan: CheckoutPlan): string {
  const url = plan === 'founding' ? STRIPE_PAYMENT_LINKS.foundingPilotUrl : STRIPE_PAYMENT_LINKS.launchPlanUrl
  return isStripePaymentLink(url) ? url.trim() : ''
}

export function onboardingPathForPlan(plan: CheckoutPlan): string {
  return `/onboarding?plan=${plan}`
}

export function checkoutHrefForPlan(plan: CheckoutPlan): string {
  return stripeUrlForPlan(plan) || onboardingPathForPlan(plan)
}

export function planFromQuery(value: string | null): CheckoutPlan {
  if (value === 'founding') return 'founding'
  return 'standard'
}

export function planLabel(plan: CheckoutPlan): string {
  return plan === 'founding' ? FOUNDING_PLAN_LABEL : STANDARD_PLAN_LABEL
}
