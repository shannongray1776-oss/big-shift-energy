import { config } from 'dotenv'

config()

export const env = {
  databaseUrl: process.env.DATABASE_URL || '',
  migrateDatabaseUrl: process.env.MIGRATE_DATABASE_URL || process.env.DATABASE_URL || '',
  sessionSecret: process.env.SESSION_SECRET || 'dev-only-session-secret-change-me',
  appUrl: process.env.APP_URL || 'http://localhost:5173',
  resendApiKey: process.env.RESEND_API_KEY || '',
  resendEmailsUrl: process.env.RESEND_EMAILS_URL || 'https://api.resend.com/emails',
  port: Number(process.env.PORT || 3001),
  host: process.env.HOST || '0.0.0.0',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:4173')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean),
  billingEnforce: process.env.BILLING_ENFORCE === 'true',
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
}
