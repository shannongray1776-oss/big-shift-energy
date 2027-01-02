import { config } from 'dotenv'

config()

export const env = {
  databaseUrl: process.env.DATABASE_URL || '',
  migrateDatabaseUrl: process.env.MIGRATE_DATABASE_URL || process.env.DATABASE_URL || '',
  sessionSecret: process.env.SESSION_SECRET || 'dev-only-session-secret-change-me',
  appUrl: process.env.APP_URL || 'http://localhost:5173',
  resendApiKey: process.env.RESEND_API_KEY || '',
  resendEmailsUrl: process.env.RESEND_EMAILS_URL || 'https://api.resend.com/emails',
  resendWebhookSecret: process.env.RESEND_WEBHOOK_SECRET || '',
  agencyInboundDomain: process.env.AGENCY_INBOUND_DOMAIN || 'agency.bigshiftenergy.app',
  port: Number(process.env.PORT || 3001),
  host: process.env.HOST || '0.0.0.0',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:4173')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean),
  billingEnforce: process.env.BILLING_ENFORCE === 'true',
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || '',
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
  stripePublishableKey: process.env.STRIPE_PUBLISHABLE_KEY || '',
  stripeTaxRateId: process.env.STRIPE_TAX_RATE_ID || '',
  foundingInviteCodes: process.env.FOUNDING_INVITE_CODES || '',
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
}

export function stripeCheckoutEnabled(): boolean {
  return Boolean(env.stripeSecretKey)
}
