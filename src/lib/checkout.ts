export const STRIPE_PAYMENT_LINKS = { foundingPilotUrl: '', launchPlanUrl: '' }
export const LEGAL_ENTITY = 'SolReviva Longevity LLC'

export type CheckoutPlan = 'founding' | 'launch'

export const FOUNDING_PLAN_LABEL = 'Founding Pilot — 90 days free, then $150/mo for life'
export const LAUNCH_PLAN_LABEL = 'Launch Plan — $105/mo × 3 mo, then $199/mo'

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
  return value === 'launch' ? 'launch' : 'founding'
}

export function planLabel(plan: CheckoutPlan): string {
  return plan === 'launch' ? LAUNCH_PLAN_LABEL : FOUNDING_PLAN_LABEL
}
