export const STRIPE_LOOKUP_KEYS = {
  buildingMonthly: 'bse_building_monthly',
  buildingAnnual: 'bse_building_annual',
  additionalBuildingMonthly: 'bse_additional_building_monthly',
  agencySyncMonthly: 'bse_agency_sync_monthly',
  foundingMonthly: 'bse_founding_monthly',
} as const

export type StripeLookupKey = (typeof STRIPE_LOOKUP_KEYS)[keyof typeof STRIPE_LOOKUP_KEYS]

/** Live catalog fallbacks. Runtime lookup_key wins when Stripe returns a price. */
export const STRIPE_PRICE_FALLBACKS: Record<StripeLookupKey, string> = {
  bse_building_monthly: 'price_1UtCZ2RxbgJEQFTM0oXQm0hV',
  bse_building_annual: 'price_1UtCZ4RxbgJEQFTMf0dUiOUh',
  bse_additional_building_monthly: 'price_1UtCZ7RxbgJEQFTMLkUugKj9',
  bse_agency_sync_monthly: 'price_1UtCZCRxbgJEQFTMLr8C2y3d',
  bse_founding_monthly: 'price_1UtCZFRxbgJEQFTMTeQIdGO3',
}

export const STANDARD_TRIAL_DAYS = 14
export const FOUNDING_TRIAL_DAYS = 90
