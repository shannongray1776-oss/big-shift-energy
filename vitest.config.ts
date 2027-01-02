import { defineConfig } from 'vitest/config'

process.env.MIGRATE_DATABASE_URL ||=
  process.env.MIGRATE_DATABASE_URL || 'postgresql://bse:bse_dev_password@127.0.0.1:5432/bse_test'
process.env.DATABASE_URL ||= 'postgresql://bse_app:bse_app_dev@127.0.0.1:5432/bse_test'
process.env.TEST_DATABASE_URL ||= process.env.DATABASE_URL
process.env.SESSION_SECRET ||= 'test-session-secret'
process.env.APP_URL ||= 'http://localhost:5173'
process.env.NODE_ENV ||= 'test'
process.env.RESEND_WEBHOOK_SECRET ||= `whsec_${Buffer.from('bse-test-webhook-secret').toString('base64')}`
process.env.AGENCY_INBOUND_DOMAIN ||= 'agency.bigshiftenergy.app'

export default defineConfig({
  test: {
    fileParallelism: false,
  },
})
