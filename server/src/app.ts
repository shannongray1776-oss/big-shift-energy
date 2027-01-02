import cookieParser from 'cookie-parser'
import cors from 'cors'
import express, { type NextFunction, type Request, type Response } from 'express'
import { billingAllowsAccess, checkoutBlockReason, isFoundingInviteValid, normalizeCheckoutSelection } from './billing.js'
import { generateAdminJoinCode, generateAgencyJoinCode, generateStaffJoinCode, normalizeJoinCode } from './codes.js'
import { hashPassword, hashToken, normalizeEmail, randomToken, verifyPassword } from './crypto.js'
import { pool, withBypass, withTenant, withUser, type DbClient } from './db.js'
import { env, stripeCheckoutEnabled } from './env.js'
import { createCheckoutSessionForFacility, handleStripeEvent, syncAdditionalBuildingBilling } from './stripeBilling.js'
import { createLiveStripeGateway } from './stripeClient.js'
import { brandedEmailHtml, manualStaffEmail, passwordResetEmail, sendAppEmail } from './mail.js'
import { renderSignedPtoPdf } from './ptoApprovalPdf.js'
import { publicPushConfig, sendPush } from './push.js'
import {
  canManageSchedule,
  effectiveView,
  isAdminAccess,
  isStaffAccess,
  publicAccess,
  type AppView,
} from './accessViews.js'
import { loadFacility, loadSnapshot, saveSnapshot, type MembershipRole } from './snapshot.js'
import {
  decideConfirmation,
  loadAgencySyncStatus,
  processReceivedEmail,
  regenerateInboundAddress,
  rememberWebhookEvent,
} from './agencyInbound.js'
import { readSvixHeaders, verifyResendWebhook } from './resendWebhook.js'

const COOKIE = 'bse_session'
const SESSION_DAYS = 14

type AuthedRequest = Request & {
  userId?: string
  userEmail?: string
  userName?: string
  sessionId?: string
  facilityId?: string
  membershipRole?: MembershipRole
  appView?: AppView
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: env.isProd ? ('none' as const) : ('lax' as const),
    secure: env.isProd,
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
  }
}

function asyncHandler(fn: (req: AuthedRequest, res: Response, next: NextFunction) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req as AuthedRequest, res, next)).catch(next)
  }
}

async function readSession(req: AuthedRequest) {
  const token = req.cookies?.[COOKIE]
  if (!token) return null
  const hashed = hashToken(token)
  return withBypass(async (client) => {
    const result = await client.query(
      `SELECT s.id, s.user_id, s.current_facility_id, s.expires_at, u.email, u.name
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1`,
      [hashed],
    )
    const row = result.rows[0]
    if (!row) return null
    if (new Date(row.expires_at).getTime() < Date.now()) {
      await client.query('DELETE FROM sessions WHERE id = $1', [row.id])
      return null
    }
    return row as {
      id: string
      user_id: string
      current_facility_id: string | null
      email: string
      name: string
    }
  })
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const session = await readSession(req)
  if (!session) {
    res.status(401).json({ error: 'Sign in required.' })
    return
  }
  req.userId = session.user_id
  req.userEmail = session.email
  req.userName = session.name
  req.sessionId = session.id
  req.facilityId = (req.header('x-facility-id') || session.current_facility_id || undefined) ?? undefined
  next()
}

async function requireFacility(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.userId) {
    res.status(401).json({ error: 'Sign in required.' })
    return
  }
  const headerId = req.header('x-facility-id')
  const paramId = typeof req.params.facilityId === 'string' ? req.params.facilityId : undefined
  const requested = headerId || paramId || req.facilityId
  if (!requested) {
    res.status(400).json({ error: 'Choose a building first.' })
    return
  }
  const membership = await withUser(req.userId, async (client) => {
    const result = await client.query(
      `SELECT role FROM facility_memberships WHERE user_id = $1 AND facility_id = $2`,
      [req.userId, requested],
    )
    return result.rows[0] as { role: MembershipRole } | undefined
  })
  if (!membership) {
    res.status(404).json({ error: 'Building not found.' })
    return
  }
  const facility = await withTenant(requested, req.userId, (client) => loadFacility(client, requested))
  if (!facility) {
    res.status(404).json({ error: 'Building not found.' })
    return
  }
  if (!billingAllowsAccess(facility.billing_status)) {
    res.status(402).json({ error: 'Update billing to keep using this building.', billingRequired: true })
    return
  }
  req.facilityId = requested
  req.membershipRole = membership.role
  req.appView = effectiveView(membership.role, req)
  next()
}

function requireNotStaffView(req: AuthedRequest, res: Response, next: NextFunction) {
  if (isStaffAccess(req.membershipRole, req.appView)) {
    res.status(403).json({ error: 'Staff View cannot open supervisor or admin tools.' })
    return
  }
  next()
}

function requireAdminView(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!isAdminAccess(req.membershipRole, req.appView)) {
    res.status(403).json({ error: 'Admin View is required for that action.' })
    return
  }
  next()
}

function requireScheduleManager(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!canManageSchedule(req.membershipRole, req.appView)) {
    res.status(403).json({ error: 'You do not have access to that action.' })
    return
  }
  next()
}

function requireRole(...roles: MembershipRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.membershipRole || !roles.includes(req.membershipRole)) {
      res.status(403).json({ error: 'You do not have access to that action.' })
      return
    }
    next()
  }
}

async function issueSession(client: DbClient, userId: string, facilityId: string | null) {
  const token = randomToken()
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000)
  await client.query(
    `INSERT INTO sessions (user_id, token_hash, current_facility_id, expires_at) VALUES ($1,$2,$3,$4)`,
    [userId, hashToken(token), facilityId, expires.toISOString()],
  )
  return token
}

async function membershipsFor(userId: string) {
  return withUser(userId, async (client) => {
    const result = await client.query(
      `SELECT f.id, f.name, f.state_code, f.beds, f.billing_status, m.role, m.staff_role
       FROM facility_memberships m
       JOIN facilities f ON f.id = m.facility_id
       WHERE m.user_id = $1
       ORDER BY f.name`,
      [userId],
    )
    return result.rows.map((row) => ({ ...row, ...publicAccess(row.role as MembershipRole) }))
  })
}

async function createFacilityForOwner(
  client: DbClient,
  userId: string,
  input: {
    name: string
    state?: string
    rulesMode?: 'pa' | 'custom'
    beds?: number
    units?: string[]
    customMinimums?: Record<string, unknown>
    plan?: 'standard' | 'founding'
  },
) {
  const facility = await client.query(
    `INSERT INTO facilities (name, state_code, rules_mode, beds, billing_status, custom_minimums, calendar_month)
     VALUES ($1,$2,$3,$4,'trialing',$5,$6)
     RETURNING id, name, state_code, rules_mode, beds, billing_status, custom_minimums`,
    [
      input.name.trim(),
      (input.state || 'PA').toUpperCase(),
      input.rulesMode === 'custom' ? 'custom' : 'pa',
      Number(input.beds) || 0,
      input.customMinimums ?? {},
      new Date().toISOString().slice(0, 7),
    ],
  )
  const row = facility.rows[0]
  const units = input.units?.length ? input.units : ['1st Floor', '2nd Floor']
  for (const [index, name] of units.entries()) {
    await client.query(`INSERT INTO facility_units (facility_id, name, sort_order) VALUES ($1,$2,$3)`, [
      row.id,
      name,
      index,
    ])
  }
  await client.query(
    `INSERT INTO facility_memberships (user_id, facility_id, role) VALUES ($1,$2,'owner_admin')`,
    [userId, row.id],
  )
  await client.query(`INSERT INTO subscriptions (facility_id, status, plan) VALUES ($1,'trialing',$2)`, [
    row.id,
    input.plan === 'founding' ? 'founding' : 'standard',
  ])
  const codes = {
    staff: generateStaffJoinCode(),
    agency: generateAgencyJoinCode(),
    admin: generateAdminJoinCode(),
  }
  await client.query(`INSERT INTO invite_codes (facility_id, audience, code) VALUES ($1,'staff',$2),($1,'agency',$3),($1,'admin',$4)`, [
    row.id,
    codes.staff,
    codes.agency,
    codes.admin,
  ])
  return { facility: row, codes }
}

export function createApp() {
  const app = express()
  app.set('trust proxy', 1)
  app.use(
    cors({
      origin: env.corsOrigins,
      credentials: true,
    }),
  )
  app.post(
    '/api/stripe/webhook',
    express.raw({ type: 'application/json' }),
    asyncHandler(async (req, res) => {
      if (!stripeCheckoutEnabled() || !env.stripeWebhookSecret) {
        res.status(503).json({ error: 'Stripe webhooks are not configured.' })
        return
      }
      const signature = req.header('stripe-signature')
      if (!signature || !Buffer.isBuffer(req.body)) {
        res.status(400).json({ error: 'Missing Stripe signature.' })
        return
      }
      let event
      try {
        event = createLiveStripeGateway().constructEvent(req.body, signature, env.stripeWebhookSecret)
      } catch {
        res.status(400).json({ error: 'Stripe signature verification failed.' })
        return
      }
      const result = await handleStripeEvent(createLiveStripeGateway(), event)
      res.json({ received: true, duplicate: result.duplicate })
    }),
  )
  app.post(
    '/api/resend/webhook',
    express.raw({ type: 'application/json' }),
    asyncHandler(async (req, res) => {
      if (!env.resendWebhookSecret) {
        res.status(503).json({ error: 'Inbound email webhooks are not configured.' })
        return
      }
      if (!Buffer.isBuffer(req.body)) {
        res.status(400).json({ error: 'Missing webhook payload.' })
        return
      }
      const payload = req.body.toString('utf8')
      let event: { type?: string; data?: { email_id?: string; from?: string; to?: string[]; subject?: string } }
      try {
        event = verifyResendWebhook(payload, readSvixHeaders(req), env.resendWebhookSecret) as typeof event
      } catch {
        res.status(400).json({ error: 'Webhook signature verification failed.' })
        return
      }
      const eventId = req.header('svix-id') || req.header('webhook-id') || ''
      if (eventId) {
        const fresh = await rememberWebhookEvent(eventId, String(event.type || 'unknown'))
        if (!fresh) {
          res.json({ received: true, duplicate: true })
          return
        }
      }
      if (event.type === 'email.received' && event.data?.email_id) {
        const result = await processReceivedEmail({
          emailId: event.data.email_id,
          from: event.data.from,
          to: event.data.to,
          subject: event.data.subject,
        })
        res.json({ received: true, outcome: result.outcome })
        return
      }
      res.json({ received: true, ignored: true })
    }),
  )
  app.use(express.json({ limit: '2mb' }))
  app.use(cookieParser(env.sessionSecret))

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'big-shift-energy-api' })
  })

  app.get('/api/billing/config', (_req, res) => {
    res.json({
      checkoutEnabled: stripeCheckoutEnabled(),
      publishableKey: env.stripePublishableKey || null,
    })
  })

  app.post(
    '/api/billing/founding-invite',
    asyncHandler(async (req, res) => {
      if (!isFoundingInviteValid(String(req.body?.code || ''))) {
        res.status(403).json({ error: 'That founding invitation code is not valid.' })
        return
      }
      res.json({ ok: true })
    }),
  )

  app.post(
    '/api/auth/register',
    asyncHandler(async (req, res) => {
      const email = normalizeEmail(String(req.body?.email || ''))
      const password = String(req.body?.password || '')
      const name = String(req.body?.name || '').trim()
      if (!email || !password || password.length < 8 || !name) {
        res.status(400).json({ error: 'Name, email, and a password of at least 8 characters are required.' })
        return
      }
      const passwordHash = await hashPassword(password)
      try {
        const created = await withBypass(async (client) => {
          const user = await client.query(
            `INSERT INTO users (email, password_hash, name) VALUES ($1,$2,$3) RETURNING id, email, name`,
            [email, passwordHash, name],
          )
          return user.rows[0]
        })
        res.status(201).json({ user: created })
      } catch (error) {
        if ((error as { code?: string }).code === '23505') {
          res.status(409).json({ error: 'An account with that email already exists.' })
          return
        }
        throw error
      }
    }),
  )

  app.post(
    '/api/auth/login',
    asyncHandler(async (req, res) => {
      const email = normalizeEmail(String(req.body?.email || ''))
      const password = String(req.body?.password || '')
      const user = await withBypass(async (client) => {
        const result = await client.query(`SELECT id, email, name, password_hash FROM users WHERE email = $1`, [email])
        return result.rows[0] as { id: string; email: string; name: string; password_hash: string } | undefined
      })
      if (!user || !(await verifyPassword(user.password_hash, password))) {
        res.status(401).json({ error: 'Email or password is incorrect.' })
        return
      }
      const buildings = await membershipsFor(user.id)
      const current = buildings[0]?.id ?? null
      const token = await withBypass((client) => issueSession(client, user.id, current))
      res.cookie(COOKIE, token, cookieOptions())
      res.json({
        user: { id: user.id, email: user.email, name: user.name },
        facilities: buildings,
        currentFacilityId: current,
      })
    }),
  )

  app.post(
    '/api/auth/logout',
    asyncHandler(async (req, res) => {
      const token = req.cookies?.[COOKIE]
      if (token) {
        await withBypass((client) => client.query(`DELETE FROM sessions WHERE token_hash = $1`, [hashToken(token)]))
      }
      res.clearCookie(COOKIE, { ...cookieOptions(), maxAge: 0 })
      res.json({ ok: true })
    }),
  )

  app.post(
    '/api/account/email',
    requireAuth,
    asyncHandler(async (req, res) => {
      const email = normalizeEmail(String(req.body?.email || ''))
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Enter a valid email address.' })
        return
      }
      try {
        await withBypass(async (client) => {
          await client.query(`UPDATE users SET email = $2 WHERE id = $1`, [req.userId, email])
          await client.query(`UPDATE staff SET email = $2 WHERE user_id = $1`, [req.userId, email])
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : ''
        if (message.includes('users_email') || message.includes('duplicate')) {
          res.status(409).json({ error: 'An account with that email already exists.' })
          return
        }
        throw error
      }
      res.json({ email })
    }),
  )

  app.post(
    '/api/staff/:staffId/email',
    requireAuth,
    requireFacility,
    requireRole('owner_admin'),
    asyncHandler(async (req, res) => {
      const staffId = String(req.params.staffId || '')
      const email = normalizeEmail(String(req.body?.email || ''))
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Enter a valid email address.' })
        return
      }
      const row = await withTenant(req.facilityId!, req.userId!, async (client) => {
        const updated = await client.query(
          `UPDATE staff SET email = $3 WHERE facility_id = $1 AND id = $2 RETURNING id, user_id, email`,
          [req.facilityId, staffId, email],
        )
        return updated.rows[0] as { id: string; user_id: string | null; email: string } | undefined
      })
      if (!row) {
        res.status(404).json({ error: 'Staff record not found.' })
        return
      }
      if (row.user_id) {
        await withBypass((client) => client.query(`UPDATE users SET email = $2 WHERE id = $1`, [row.user_id, email]))
      }
      res.json({ staff: row })
    }),
  )

  app.get(
    '/api/auth/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const facilities = await membershipsFor(req.userId!)
      res.json({
        user: { id: req.userId, email: req.userEmail, name: req.userName },
        facilities,
        currentFacilityId: req.facilityId ?? facilities[0]?.id ?? null,
      })
    }),
  )

  app.post(
    '/api/auth/forgot-password',
    asyncHandler(async (req, res) => {
      const email = normalizeEmail(String(req.body?.email || ''))
      const user = await withBypass(async (client) => {
        const result = await client.query(`SELECT id, email FROM users WHERE email = $1`, [email])
        return result.rows[0] as { id: string; email: string } | undefined
      })
      if (user) {
        const token = randomToken()
        await withBypass((client) =>
          client.query(
            `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1,$2, now() + interval '2 hours')`,
            [user.id, hashToken(token)],
          ),
        )
        const resetUrl = `${env.appUrl.replace(/\/$/, '')}/reset-password?token=${token}`
        const content = passwordResetEmail(resetUrl)
        await sendAppEmail({ to: user.email, ...content })
      }
      res.json({ ok: true })
    }),
  )

  app.post(
    '/api/auth/reset-password',
    asyncHandler(async (req, res) => {
      const token = String(req.body?.token || '')
      const password = String(req.body?.password || '')
      if (!token || password.length < 8) {
        res.status(400).json({ error: 'A valid reset link and a password of at least 8 characters are required.' })
        return
      }
      const passwordHash = await hashPassword(password)
      const updated = await withBypass(async (client) => {
        const result = await client.query(
          `SELECT id, user_id FROM password_reset_tokens
           WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()`,
          [hashToken(token)],
        )
        const row = result.rows[0]
        if (!row) return false
        await client.query(`UPDATE users SET password_hash = $2 WHERE id = $1`, [row.user_id, passwordHash])
        await client.query(`UPDATE password_reset_tokens SET used_at = now() WHERE id = $1`, [row.id])
        await client.query(`DELETE FROM sessions WHERE user_id = $1`, [row.user_id])
        return true
      })
      if (!updated) {
        res.status(400).json({ error: 'That reset link is invalid or expired.' })
        return
      }
      res.json({ ok: true })
    }),
  )

  app.post(
    '/api/session/facility',
    requireAuth,
    asyncHandler(async (req, res) => {
      const facilityId = String(req.body?.facilityId || '')
      const membership = await withUser(req.userId!, async (client) => {
        const result = await client.query(
          `SELECT role FROM facility_memberships WHERE user_id = $1 AND facility_id = $2`,
          [req.userId, facilityId],
        )
        return result.rows[0]
      })
      if (!membership) {
        res.status(404).json({ error: 'Building not found.' })
        return
      }
      await withBypass((client) =>
        client.query(`UPDATE sessions SET current_facility_id = $2 WHERE id = $1`, [req.sessionId, facilityId]),
      )
      res.json({ currentFacilityId: facilityId, role: membership.role })
    }),
  )

  app.get(
    '/api/facilities',
    requireAuth,
    asyncHandler(async (req, res) => {
      res.json({ facilities: await membershipsFor(req.userId!) })
    }),
  )

  app.post(
    '/api/facilities',
    requireAuth,
    asyncHandler(async (req, res) => {
      const name = String(req.body?.name || '').trim()
      if (!name) {
        res.status(400).json({ error: 'Building name is required.' })
        return
      }
      if (req.body?.residentName || req.body?.residents) {
        res.status(400).json({ error: 'Census is counts only. Resident records are not stored.' })
        return
      }
      const selection = normalizeCheckoutSelection({
        plan: req.body?.plan,
        interval: req.body?.interval,
        agencySync: req.body?.agencySync,
        foundingInviteCode: req.body?.foundingInviteCode,
      })
      if (selection.plan === 'founding') {
        const blocked = checkoutBlockReason(selection)
        if (blocked) {
          res.status(403).json({ error: blocked })
          return
        }
      }
      const created = await withBypass((client) =>
        createFacilityForOwner(client, req.userId!, {
          name,
          state: req.body?.state,
          rulesMode: req.body?.rulesMode,
          beds: req.body?.beds,
          units: req.body?.units,
          customMinimums: req.body?.customMinimums,
          plan: selection.plan,
        }),
      )
      await withBypass((client) =>
        client.query(`UPDATE sessions SET current_facility_id = $2 WHERE id = $1`, [req.sessionId, created.facility.id]),
      )
      let billing: { synced: boolean; reason?: string } | undefined
      if (stripeCheckoutEnabled()) {
        try {
          billing = await syncAdditionalBuildingBilling(createLiveStripeGateway(), {
            userId: req.userId!,
            newFacilityId: created.facility.id,
          })
        } catch (error) {
          console.error(error)
          billing = { synced: false, reason: 'stripe_update_failed' }
        }
      }
      res.status(201).json({ ...created, billing })
    }),
  )

  app.get(
    '/api/billing',
    requireAuth,
    asyncHandler(async (req, res) => {
      const facilityId = req.header('x-facility-id') || req.facilityId
      if (!facilityId) {
        res.status(400).json({ error: 'Choose a building first.' })
        return
      }
      const membership = await withUser(req.userId!, async (client) => {
        const result = await client.query(
          `SELECT role FROM facility_memberships WHERE user_id = $1 AND facility_id = $2`,
          [req.userId, facilityId],
        )
        return result.rows[0] as { role: MembershipRole } | undefined
      })
      if (!membership || membership.role !== 'owner_admin') {
        res.status(403).json({ error: 'Only the building owner can manage billing.' })
        return
      }
      const row = await withBypass(async (client) => {
        const result = await client.query(
          `SELECT f.id, f.name, f.billing_status, s.plan, s.status, s.billing_interval, s.agency_sync,
                  s.trial_end, s.current_period_end, s.stripe_customer_id
           FROM facilities f
           JOIN subscriptions s ON s.facility_id = f.id
           WHERE f.id = $1`,
          [facilityId],
        )
        return result.rows[0]
      })
      if (!row) {
        res.status(404).json({ error: 'Building not found.' })
        return
      }
      res.json({
        facilityId: row.id,
        facilityName: row.name,
        status: row.status || row.billing_status,
        plan: row.plan || 'standard',
        interval: row.billing_interval,
        agencySync: Boolean(row.agency_sync),
        trialEnd: row.trial_end,
        currentPeriodEnd: row.current_period_end,
        checkoutEnabled: stripeCheckoutEnabled(),
        canOpenPortal: Boolean(row.stripe_customer_id) && stripeCheckoutEnabled(),
        accessAllowed: billingAllowsAccess(row.status || row.billing_status),
      })
    }),
  )

  app.post(
    '/api/billing/checkout',
    requireAuth,
    asyncHandler(async (req, res) => {
      if (!stripeCheckoutEnabled()) {
        res.status(503).json({ error: 'Card checkout is not configured yet.', fallback: 'inquiry' })
        return
      }
      const facilityId = String(req.body?.facilityId || req.header('x-facility-id') || req.facilityId || '')
      const membership = await withUser(req.userId!, async (client) => {
        const result = await client.query(
          `SELECT role FROM facility_memberships WHERE user_id = $1 AND facility_id = $2`,
          [req.userId, facilityId],
        )
        return result.rows[0] as { role: MembershipRole } | undefined
      })
      if (!membership || membership.role !== 'owner_admin') {
        res.status(403).json({ error: 'Only the building owner can start checkout.' })
        return
      }
      const selection = normalizeCheckoutSelection({
        plan: req.body?.plan,
        interval: req.body?.interval,
        agencySync: req.body?.agencySync,
        foundingInviteCode: req.body?.foundingInviteCode,
      })
      if (req.body?.agencySync && selection.interval === 'year') {
        res.status(400).json({
          error: 'Annual checkout covers the building plan only. Ask about add-ons by inquiry.',
          fallback: 'inquiry',
        })
        return
      }
      const blocked = checkoutBlockReason(selection)
      if (blocked) {
        res.status(403).json({ error: blocked })
        return
      }
      const facility = await withBypass(async (client) => {
        const result = await client.query(
          `SELECT f.name, s.stripe_customer_id
           FROM facilities f JOIN subscriptions s ON s.facility_id = f.id
           WHERE f.id = $1`,
          [facilityId],
        )
        return result.rows[0] as { name: string; stripe_customer_id: string | null } | undefined
      })
      if (!facility) {
        res.status(404).json({ error: 'Building not found.' })
        return
      }
      const session = await createCheckoutSessionForFacility(createLiveStripeGateway(), {
        facilityId,
        userId: req.userId!,
        email: req.userEmail || '',
        name: req.userName || facility.name,
        facilityName: facility.name,
        selection,
        existingCustomerId: facility.stripe_customer_id,
      })
      res.json(session)
    }),
  )

  app.post(
    '/api/billing/portal',
    requireAuth,
    asyncHandler(async (req, res) => {
      if (!stripeCheckoutEnabled()) {
        res.status(503).json({ error: 'Billing management is not configured yet.' })
        return
      }
      const facilityId = String(req.body?.facilityId || req.header('x-facility-id') || req.facilityId || '')
      const membership = await withUser(req.userId!, async (client) => {
        const result = await client.query(
          `SELECT role FROM facility_memberships WHERE user_id = $1 AND facility_id = $2`,
          [req.userId, facilityId],
        )
        return result.rows[0] as { role: MembershipRole } | undefined
      })
      if (!membership || membership.role !== 'owner_admin') {
        res.status(403).json({ error: 'Only the building owner can manage billing.' })
        return
      }
      const customer = await withBypass(async (client) => {
        const result = await client.query(`SELECT stripe_customer_id FROM subscriptions WHERE facility_id = $1`, [facilityId])
        return result.rows[0]?.stripe_customer_id as string | undefined
      })
      if (!customer) {
        res.status(400).json({ error: 'This building does not have a Stripe customer yet.' })
        return
      }
      const portal = await createLiveStripeGateway().createPortalSession({
        customerId: customer,
        returnUrl: `${env.appUrl.replace(/\/$/, '')}/billing`,
      })
      res.json(portal)
    }),
  )

  app.get(
    '/api/facilities/:facilityId',
    requireAuth,
    requireFacility,
    asyncHandler(async (req, res) => {
      const snapshot = await withTenant(req.facilityId!, req.userId!, (client) =>
        loadSnapshot(client, req.facilityId!, req.membershipRole!, req.appView),
      )
      res.json(snapshot?.facility)
    }),
  )

  app.patch(
    '/api/facilities/:facilityId',
    requireAuth,
    requireFacility,
    requireRole('owner_admin'),
    asyncHandler(async (req, res) => {
      if (req.body?.residentName || req.body?.residents) {
        res.status(400).json({ error: 'Census is counts only. Resident records are not stored.' })
        return
      }
      await withTenant(req.facilityId!, req.userId!, async (client) => {
        await client.query(
          `UPDATE facilities SET
             name = COALESCE($2, name),
             state_code = COALESCE($3, state_code),
             rules_mode = COALESCE($4, rules_mode),
             beds = COALESCE($5, beds),
             custom_minimums = COALESCE($6, custom_minimums)
           WHERE id = $1`,
          [
            req.facilityId,
            req.body?.name ?? null,
            req.body?.state ?? null,
            req.body?.rulesMode ?? null,
            req.body?.beds ?? null,
            req.body?.customMinimums ?? null,
          ],
        )
        if (Array.isArray(req.body?.units)) {
          await client.query(`DELETE FROM facility_units WHERE facility_id = $1`, [req.facilityId])
          for (const [index, name] of (req.body.units as string[]).entries()) {
            await client.query(`INSERT INTO facility_units (facility_id, name, sort_order) VALUES ($1,$2,$3)`, [
              req.facilityId,
              name,
              index,
            ])
          }
        }
      })
      const facility = await withTenant(req.facilityId!, req.userId!, (client) => loadFacility(client, req.facilityId!))
      res.json({ facility })
    }),
  )

  app.get(
    '/api/snapshot',
    requireAuth,
    requireFacility,
    asyncHandler(async (req, res) => {
      const snapshot = await withTenant(req.facilityId!, req.userId!, (client) =>
        loadSnapshot(client, req.facilityId!, req.membershipRole!, req.appView),
      )
      res.json(snapshot)
    }),
  )

  app.put(
    '/api/snapshot',
    requireAuth,
    requireFacility,
    asyncHandler(async (req, res) => {
      if (isStaffAccess(req.membershipRole, req.appView)) {
        const allowed = {
          chat: req.body?.chat,
          workspace: req.body?.workspace,
          state: {
            ptoRequests: req.membershipRole === 'agency' || req.appView === 'agency' ? undefined : req.body?.state?.ptoRequests,
            shiftRequests: req.body?.state?.shiftRequests,
          },
        }
        await withTenant(req.facilityId!, req.userId!, (client) =>
          saveSnapshot(client, req.facilityId!, req.membershipRole!, allowed),
        )
      } else {
        const incoming = { ...(req.body ?? {}) } as {
          state?: Record<string, unknown>
          announcements?: unknown[]
          chat?: unknown[]
          inviteCodes?: { staff?: string; agency?: string; admin?: string }
          emailLog?: unknown[]
          workspace?: Record<string, unknown>
        }
        if (!isAdminAccess(req.membershipRole, req.appView)) {
          if (incoming.state) {
            incoming.state = { ...incoming.state, callOffs: undefined }
          }
          incoming.inviteCodes = undefined
          incoming.emailLog = undefined
          const current = await withTenant(req.facilityId!, req.userId!, (client) =>
            loadSnapshot(client, req.facilityId!, 'owner_admin', 'admin'),
          )
          incoming.workspace = {
            ...(current?.workspace ?? {}),
            ...(incoming.workspace ?? {}),
            history: (current?.workspace as { history?: unknown } | undefined)?.history,
            adminNotifications: (current?.workspace as { adminNotifications?: unknown } | undefined)?.adminNotifications,
            previousAssignments: (current?.workspace as { previousAssignments?: unknown } | undefined)?.previousAssignments,
          }
        }
        await withTenant(req.facilityId!, req.userId!, (client) =>
          saveSnapshot(client, req.facilityId!, req.membershipRole!, incoming),
        )
      }
      const snapshot = await withTenant(req.facilityId!, req.userId!, (client) =>
        loadSnapshot(client, req.facilityId!, req.membershipRole!, req.appView),
      )
      res.json(snapshot)
    }),
  )

  const tenantGet = (sql: string) =>
    asyncHandler(async (req: AuthedRequest, res: Response) => {
      const rows = await withTenant(req.facilityId!, req.userId!, async (client) => {
        const result = await client.query(sql, [req.facilityId])
        return result.rows
      })
      res.json({ rows })
    })

  app.get('/api/staff', requireAuth, requireFacility, tenantGet(`SELECT * FROM staff WHERE facility_id = $1 ORDER BY name`))
  app.get(
    '/api/assignments',
    requireAuth,
    requireFacility,
    tenantGet(`SELECT * FROM assignments WHERE facility_id = $1 ORDER BY date, name`),
  )
  app.get(
    '/api/census',
    requireAuth,
    requireFacility,
    tenantGet(`SELECT date, census_count FROM census_days WHERE facility_id = $1 ORDER BY date`),
  )
  app.get(
    '/api/chat',
    requireAuth,
    requireFacility,
    tenantGet(`SELECT * FROM chat_messages WHERE facility_id = $1 ORDER BY created_at`),
  )
  app.get(
    '/api/announcements',
    requireAuth,
    requireFacility,
    tenantGet(`SELECT * FROM announcements WHERE facility_id = $1 ORDER BY created_at DESC`),
  )
  app.get(
    '/api/invite-codes',
    requireAuth,
    requireFacility,
    requireAdminView,
    tenantGet(`SELECT audience, code FROM invite_codes WHERE facility_id = $1`),
  )
  app.get(
    '/api/email-alert-log',
    requireAuth,
    requireFacility,
    requireRole('owner_admin', 'scheduler'),
    requireNotStaffView,
    tenantGet(`SELECT id, kind, payload, created_at FROM email_alert_log WHERE facility_id = $1 ORDER BY created_at DESC`),
  )

  app.get(
    '/api/pto',
    requireAuth,
    requireFacility,
    asyncHandler(async (req, res) => {
      if (req.membershipRole === 'agency') {
        res.status(403).json({ error: 'Agency accounts cannot see time-off requests.' })
        return
      }
      const rows = await withTenant(req.facilityId!, req.userId!, async (client) => {
        const result = await client.query(`SELECT * FROM pto_requests WHERE facility_id = $1`, [req.facilityId])
        return result.rows
      })
      res.json({ rows })
    }),
  )

  app.post(
    '/api/staff',
    requireAuth,
    requireFacility,
    requireScheduleManager,
    asyncHandler(async (req, res) => {
      const row = await withTenant(req.facilityId!, req.userId!, async (client) => {
        const result = await client.query(
          `INSERT INTO staff (facility_id, name, role, kind, email) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
          [req.facilityId, String(req.body?.name || ''), String(req.body?.role || 'CNA'), req.body?.kind === 'agency' ? 'agency' : 'regular', req.body?.email ?? null],
        )
        return result.rows[0]
      })
      res.status(201).json({ row })
    }),
  )

  app.post(
    '/api/assignments',
    requireAuth,
    requireFacility,
    requireScheduleManager,
    asyncHandler(async (req, res) => {
      const id = String(req.body?.id || `asg-${Date.now()}`)
      const row = await withTenant(req.facilityId!, req.userId!, async (client) => {
        const result = await client.query(
          `INSERT INTO assignments (id, facility_id, name, role, zone, shift, date, length, kind, called_off)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,false) RETURNING *`,
          [
            id,
            req.facilityId,
            String(req.body?.name || ''),
            String(req.body?.role || 'CNA'),
            String(req.body?.zone || '1st Floor'),
            String(req.body?.shift || '1'),
            String(req.body?.date),
            Number(req.body?.length) === 0.5 ? 0.5 : 1,
            req.body?.kind === 'agency' ? 'agency' : 'regular',
          ],
        )
        return result.rows[0]
      })
      res.status(201).json({ row })
    }),
  )

  app.put(
    '/api/census',
    requireAuth,
    requireFacility,
    requireScheduleManager,
    asyncHandler(async (req, res) => {
      if (req.body?.residentName || req.body?.resident || req.body?.residents) {
        res.status(400).json({ error: 'Census is counts only. Resident records are not stored.' })
        return
      }
      const date = String(req.body?.date || '')
      const censusCount = Number(req.body?.censusCount ?? req.body?.census)
      if (!date || !Number.isFinite(censusCount) || censusCount < 0) {
        res.status(400).json({ error: 'Census date and count are required.' })
        return
      }
      await withTenant(req.facilityId!, req.userId!, (client) =>
        client.query(
          `INSERT INTO census_days (facility_id, date, census_count) VALUES ($1,$2,$3)
           ON CONFLICT (facility_id, date) DO UPDATE SET census_count = EXCLUDED.census_count`,
          [req.facilityId, date, Math.round(censusCount)],
        ),
      )
      res.json({ date, censusCount: Math.round(censusCount) })
    }),
  )

  app.post(
    '/api/chat',
    requireAuth,
    requireFacility,
    asyncHandler(async (req, res) => {
      const id = String(req.body?.id || `chat-${Date.now()}`)
      const row = await withTenant(req.facilityId!, req.userId!, async (client) => {
        const result = await client.query(
          `INSERT INTO chat_messages (id, facility_id, thread_id, sender, body) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
          [id, req.facilityId, String(req.body?.threadId || 'all-staffing'), req.body?.sender ?? {}, String(req.body?.body || '')],
        )
        return result.rows[0]
      })
      res.status(201).json({ row })
    }),
  )

  app.post(
    '/api/announcements',
    requireAuth,
    requireFacility,
    requireScheduleManager,
    asyncHandler(async (req, res) => {
      const id = String(req.body?.id || `ann-${Date.now()}`)
      const row = await withTenant(req.facilityId!, req.userId!, async (client) => {
        const result = await client.query(
          `INSERT INTO announcements (id, facility_id, title, body, priority) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
          [id, req.facilityId, String(req.body?.title || ''), String(req.body?.body || ''), req.body?.priority ?? 'normal'],
        )
        return result.rows[0]
      })
      res.status(201).json({ row })
    }),
  )

  app.post(
    '/api/pto',
    requireAuth,
    requireFacility,
    asyncHandler(async (req, res) => {
      if (req.membershipRole === 'agency') {
        res.status(403).json({ error: 'Agency accounts cannot see or request time off.' })
        return
      }
      const id = String(req.body?.id || `pto-${Date.now()}`)
      const row = await withTenant(req.facilityId!, req.userId!, async (client) => {
        const result = await client.query(
          `INSERT INTO pto_requests (id, facility_id, kind, status, staff_name, role, start_date, end_date, shift, zone, note)
           VALUES ($1,$2,$3,'pending',$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
          [
            id,
            req.facilityId,
            req.body?.kind === 'Unpaid Time Off' ? 'Unpaid Time Off' : 'PTO',
            String(req.body?.staffName || req.userName || ''),
            String(req.body?.role || 'CNA'),
            String(req.body?.startDate),
            String(req.body?.endDate || req.body?.startDate),
            String(req.body?.shift || '1'),
            String(req.body?.zone || '1st Floor'),
            String(req.body?.note || ''),
          ],
        )
        return result.rows[0]
      })
      res.status(201).json({ row })
    }),
  )

  app.post(
    '/api/email-alerts',
    requireAuth,
    requireFacility,
    requireScheduleManager,
    asyncHandler(async (req, res) => {
      await withTenant(req.facilityId!, req.userId!, (client) =>
        client.query(`INSERT INTO email_alert_log (facility_id, kind, payload) VALUES ($1,$2,$3)`, [
          req.facilityId,
          'production',
          req.body ?? {},
        ]),
      )
      res.json({ ok: true, queued: true })
    }),
  )

  app.get(
    '/api/join/:code',
    asyncHandler(async (req, res) => {
      const code = normalizeJoinCode(String(Array.isArray(req.params.code) ? req.params.code[0] : req.params.code || ''))
      const found = await withBypass(async (client) => {
        const result = await client.query(
          `SELECT i.audience, i.code, f.id, f.name
           FROM invite_codes i JOIN facilities f ON f.id = i.facility_id
           WHERE i.code = $1`,
          [code],
        )
        return result.rows[0]
      })
      if (!found) {
        res.status(404).json({ error: 'Invite code not found.' })
        return
      }
      res.json({ audience: found.audience, code: found.code, facilityName: found.name })
    }),
  )

  app.post(
    '/api/join',
    asyncHandler(async (req, res) => {
      const code = normalizeJoinCode(String(req.body?.code || ''))
      const email = normalizeEmail(String(req.body?.email || ''))
      const password = String(req.body?.password || '')
      const name = String(req.body?.name || '').trim()
      const staffRole = String(req.body?.role || 'CNA')
      const agencyName = req.body?.agency ? String(req.body.agency) : null
      if (!code || !email || password.length < 8 || !name) {
        res.status(400).json({ error: 'Invite code, name, email, and a password of at least 8 characters are required.' })
        return
      }
      const passwordHash = await hashPassword(password)
      try {
        const joined = await withBypass(async (client) => {
          const invite = await client.query(`SELECT facility_id, audience FROM invite_codes WHERE code = $1`, [code])
          const row = invite.rows[0]
          if (!row) return null
          const role: MembershipRole =
            row.audience === 'admin' ? 'owner_admin' : row.audience === 'agency' ? 'agency' : 'staff'
          let user = (await client.query(`SELECT id, email, name FROM users WHERE email = $1`, [email])).rows[0]
          if (!user) {
            user = (
              await client.query(`INSERT INTO users (email, password_hash, name) VALUES ($1,$2,$3) RETURNING id, email, name`, [
                email,
                passwordHash,
                name,
              ])
            ).rows[0]
          } else {
            const existing = await client.query(`SELECT password_hash FROM users WHERE id = $1`, [user.id])
            if (!(await verifyPassword(existing.rows[0].password_hash, password))) {
              throw Object.assign(new Error('Email or password is incorrect.'), { status: 401 })
            }
          }
          await client.query(
            `INSERT INTO facility_memberships (user_id, facility_id, role, staff_role, agency_name)
             VALUES ($1,$2,$3,$4,$5)
             ON CONFLICT (user_id, facility_id) DO UPDATE SET role = EXCLUDED.role`,
            [user.id, row.facility_id, role, role === 'owner_admin' ? null : staffRole, agencyName],
          )
          await client.query(
            `INSERT INTO staff (facility_id, user_id, name, role, kind, email)
             VALUES ($1,$2,$3,$4,$5,$6)`,
            [row.facility_id, user.id, name, staffRole === 'RN' || staffRole === 'LPN' ? staffRole : 'CNA', role === 'agency' ? 'agency' : 'regular', email],
          )
          const token = await issueSession(client, user.id, row.facility_id)
          return { user, token, facilityId: row.facility_id, role }
        })
        if (!joined) {
          res.status(404).json({ error: 'Invite code not found.' })
          return
        }
        res.cookie(COOKIE, joined.token, cookieOptions())
        res.status(201).json({ user: joined.user, facilityId: joined.facilityId, role: joined.role })
      } catch (error) {
        const status = (error as { status?: number }).status
        if (status) {
          res.status(status).json({ error: (error as Error).message })
          return
        }
        throw error
      }
    }),
  )

  app.get(
    '/api/workspace',
    requireAuth,
    requireFacility,
    asyncHandler(async (req, res) => {
      const snapshot = await withTenant(req.facilityId!, req.userId!, (client) =>
        loadSnapshot(client, req.facilityId!, req.membershipRole!, req.appView),
      )
      res.json({ workspace: snapshot?.workspace ?? {}, facility: snapshot?.facility })
    }),
  )

  app.put(
    '/api/workspace',
    requireAuth,
    requireFacility,
    asyncHandler(async (req, res) => {
      const incoming = (req.body?.workspace ?? req.body ?? {}) as Record<string, unknown>
      let workspace = incoming
      if (!isAdminAccess(req.membershipRole, req.appView)) {
        const current = await withTenant(req.facilityId!, req.userId!, (client) =>
          loadSnapshot(client, req.facilityId!, 'owner_admin', 'admin'),
        )
        workspace = {
          ...(current?.workspace ?? {}),
          ...incoming,
          history: (current?.workspace as { history?: unknown } | undefined)?.history,
          adminNotifications: (current?.workspace as { adminNotifications?: unknown } | undefined)?.adminNotifications,
          previousAssignments: (current?.workspace as { previousAssignments?: unknown } | undefined)?.previousAssignments,
        }
      }
      await withTenant(req.facilityId!, req.userId!, (client) =>
        saveSnapshot(client, req.facilityId!, req.membershipRole!, { workspace }),
      )
      res.json({ ok: true })
    }),
  )

  app.get(
    '/api/members',
    requireAuth,
    requireFacility,
    requireAdminView,
    asyncHandler(async (req, res) => {
      const rows = await withTenant(req.facilityId!, req.userId!, async (client) => {
        const result = await client.query(
          `SELECT m.user_id, m.role, m.staff_role, u.name, u.email
           FROM facility_memberships m
           JOIN users u ON u.id = m.user_id
           WHERE m.facility_id = $1
           ORDER BY u.name`,
          [req.facilityId],
        )
        return result.rows.map((row) => ({ ...row, ...publicAccess(row.role as MembershipRole) }))
      })
      res.json({ rows })
    }),
  )

  app.patch(
    '/api/members/:userId',
    requireAuth,
    requireFacility,
    requireAdminView,
    asyncHandler(async (req, res) => {
      const userId = String(req.params.userId || '')
      const role = String(req.body?.role || '')
      if (!['scheduler', 'staff', 'agency'].includes(role)) {
        res.status(400).json({ error: 'Choose RN Supervisor, staff, or agency access.' })
        return
      }
      if (userId === req.userId) {
        res.status(400).json({ error: 'You cannot change your own building access here.' })
        return
      }
      const updated = await withTenant(req.facilityId!, req.userId!, async (client) => {
        const result = await client.query(
          `UPDATE facility_memberships SET role = $3 WHERE facility_id = $1 AND user_id = $2 AND role <> 'owner_admin' RETURNING user_id, role`,
          [req.facilityId, userId, role],
        )
        return result.rows[0]
      })
      if (!updated) {
        res.status(404).json({ error: 'Account not found.' })
        return
      }
      res.json({ member: { ...updated, ...publicAccess(updated.role as MembershipRole) } })
    }),
  )

  app.get(
    '/api/call-offs',
    requireAuth,
    requireFacility,
    requireAdminView,
    asyncHandler(async (req, res) => {
      const snapshot = await withTenant(req.facilityId!, req.userId!, (client) =>
        loadSnapshot(client, req.facilityId!, req.membershipRole!, req.appView),
      )
      res.json({ rows: snapshot?.state.callOffs ?? [] })
    }),
  )

  app.post(
    '/api/open-shifts/pickup',
    requireAuth,
    requireFacility,
    asyncHandler(async (req, res) => {
      const snapshot = await withTenant(req.facilityId!, req.userId!, (client) =>
        loadSnapshot(client, req.facilityId!, req.membershipRole!, req.appView),
      )
      const request = {
        id: String(req.body?.id || `pickup-${Date.now()}`),
        kind: 'pickup',
        status: 'pending',
        staffName: String(req.body?.staffName || req.userName || ''),
        role: req.body?.role || 'CNA',
        date: req.body?.date,
        shift: req.body?.shift || '1',
        zone: req.body?.zone || '1st Floor',
        window: req.body?.window || 'full',
        timeLabel: req.body?.timeLabel || '',
        note: req.body?.hours === 4 || req.body?.window !== 'full' ? 'Half shift pickup · 4.0h' : 'Full shift pickup · 7.5h',
      }
      const shiftRequests = [request, ...(snapshot?.state.shiftRequests ?? [])]
      await withTenant(req.facilityId!, req.userId!, (client) =>
        saveSnapshot(client, req.facilityId!, 'owner_admin', { state: { shiftRequests } }),
      )
      res.status(201).json({ request })
    }),
  )

  app.post(
    '/api/email/all-staff',
    requireAuth,
    requireFacility,
    requireScheduleManager,
    asyncHandler(async (req, res) => {
      const enabled = process.env.MANUAL_EMAILS_ENABLED === '1'
      const paused = process.env.EMAIL_ALERTS_PAUSED !== '0'
      let sent = 0
      if (enabled) {
        const staff = await withTenant(req.facilityId!, req.userId!, async (client) => {
          const result = await client.query(
            `SELECT COALESCE(NULLIF(u.email, ''), s.email) AS email
             FROM staff s
             LEFT JOIN users u ON u.id = s.user_id
             WHERE s.facility_id = $1 AND s.active = true AND COALESCE(s.disabled, false) = false`,
            [req.facilityId],
          )
          return result.rows as { email: string | null }[]
        })
        const content = manualStaffEmail(String(req.body?.subject || 'Big Shift Energy'), String(req.body?.body || ''))
        for (const person of staff) {
          if (!person.email) continue
          const result = await sendAppEmail({
            to: person.email,
            ...content,
          })
          if (result.sent || result.logged) sent += 1
        }
      }
      await withTenant(req.facilityId!, req.userId!, (client) =>
        client.query(`INSERT INTO email_alert_log (facility_id, kind, payload) VALUES ($1,$2,$3)`, [
          req.facilityId,
          'manual-all-staff',
          { subject: req.body?.subject, body: req.body?.body, held: !enabled, automaticPaused: paused, sent },
        ]),
      )
      res.json({
        held: !enabled,
        automaticPaused: paused,
        sent,
        feedback: enabled ? `Email all staff sent to ${sent} account${sent === 1 ? '' : 's'}.` : 'Email is currently on hold and nothing was sent.',
      })
    }),
  )

  app.post(
    '/api/pto/email-signed',
    requireAuth,
    requireFacility,
    requireAdminView,
    asyncHandler(async (req, res) => {
      const enabled = process.env.MANUAL_EMAILS_ENABLED === '1'
      const email = String(req.body?.email || '')
      if (!email) {
        res.status(400).json({ error: 'No email on file for this employee.' })
        return
      }
      if (!enabled) {
        res.status(409).json({ error: 'Email is currently on hold and nothing was sent.', held: true })
        return
      }
      if (!req.body?.signaturePng || !req.body?.signerName) {
        res.status(409).json({ error: 'Sign the approval before emailing it to the staff member.' })
        return
      }
      const facility = await withTenant(req.facilityId!, req.userId!, async (client) => {
        const result = await client.query(`SELECT name FROM facilities WHERE id = $1`, [req.facilityId])
        return String(result.rows[0]?.name || 'Facility')
      })
      const pdf = await renderSignedPtoPdf({
        facilityName: facility,
        requestId: String(req.body?.id || ''),
        staffName: String(req.body?.staffName || ''),
        role: String(req.body?.role || ''),
        kind: String(req.body?.kind || 'PTO'),
        dates: String(req.body?.dates || ''),
        shift: String(req.body?.shift || ''),
        zone: String(req.body?.zone || ''),
        note: String(req.body?.note || ''),
        signerName: String(req.body.signerName),
        signerTitle: String(req.body?.signerTitle || ''),
        signedAt: String(req.body?.signedAt || ''),
        signaturePng: String(req.body.signaturePng),
        amendmentLine: String(req.body?.amendmentLine || ''),
      })
      const subject = 'Your PTO request has been approved'
      const text = 'Your PTO request has been approved. The signed approval form is attached for your records.'
      const result = await sendAppEmail({
        to: email,
        subject,
        text,
        html: brandedEmailHtml(`<p>${text}</p>`),
        attachments: [{ filename: 'pto-approval.pdf', content: pdf.toString('base64') }],
      })
      res.json({ ok: true, sent: result.sent || result.logged ? 1 : 0, recipient: email })
    }),
  )

  app.post(
    '/api/email/pickup-confirm',
    requireAuth,
    requireFacility,
    requireScheduleManager,
    asyncHandler(async (req, res) => {
      const enabled = process.env.MANUAL_EMAILS_ENABLED === '1'
      let sent = 0
      if (enabled && req.body?.email) {
        const content = manualStaffEmail(
          String(req.body?.subject || 'Shift pickup confirmation'),
          String(req.body?.body || 'Your shift pickup was recorded.'),
        )
        const result = await sendAppEmail({ to: String(req.body.email), ...content })
        if (result.sent || result.logged) sent = 1
      }
      res.json({
        held: !enabled,
        sent,
        feedback: enabled ? 'Pickup confirmation sent.' : 'Email is currently on hold and nothing was sent.',
      })
    }),
  )

  app.post(
    '/api/staff/:staffId/disable',
    requireAuth,
    requireFacility,
    requireRole('owner_admin'),
    asyncHandler(async (req, res) => {
      const staffId = String(req.params.staffId || '')
      await withTenant(req.facilityId!, req.userId!, (client) =>
        client.query(`UPDATE staff SET disabled = $3, active = $4 WHERE facility_id = $1 AND id = $2`, [
          req.facilityId,
          staffId,
          Boolean(req.body?.disabled),
          !req.body?.disabled,
        ]),
      )
      res.json({ ok: true })
    }),
  )

  app.get('/api/push/config', requireAuth, (_req, res) => {
    res.json(publicPushConfig())
  })

  app.post(
    '/api/push/subscribe',
    requireAuth,
    requireFacility,
    asyncHandler(async (req, res) => {
      const endpoint = String(req.body?.endpoint || '')
      if (!endpoint) {
        res.status(400).json({ error: 'Push subscription is missing.' })
        return
      }
      await withTenant(req.facilityId!, req.userId!, (client) =>
        client.query(
          `INSERT INTO push_subscriptions (facility_id, user_id, endpoint, payload)
           VALUES ($1,$2,$3,$4)
           ON CONFLICT (facility_id, endpoint) DO UPDATE SET payload = EXCLUDED.payload, user_id = EXCLUDED.user_id`,
          [req.facilityId, req.userId, endpoint, req.body ?? {}],
        ),
      )
      res.json({ ok: true, enabled: publicPushConfig().enabled })
    }),
  )

  app.post(
    '/api/push/test',
    requireAuth,
    requireFacility,
    asyncHandler(async (req, res) => {
      const rows = await withTenant(req.facilityId!, req.userId!, async (client) => {
        const result = await client.query(`SELECT payload FROM push_subscriptions WHERE facility_id = $1`, [req.facilityId])
        return result.rows as { payload: { endpoint: string; keys?: { p256dh?: string; auth?: string } } }[]
      })
      let sent = 0
      for (const row of rows) {
        try {
          if (await sendPush(row.payload, { title: 'Big Shift Energy', body: 'Building notifications are on.' })) sent += 1
        } catch {
          // Keep going if one device subscription is stale.
        }
      }
      res.json({ sent, enabled: publicPushConfig().enabled })
    }),
  )

  app.get(
    '/api/agency-sync',
    requireAuth,
    requireFacility,
    requireScheduleManager,
    asyncHandler(async (req, res) => {
      const facility = await withTenant(req.facilityId!, req.userId!, (client) => loadFacility(client, req.facilityId!))
      const status = await loadAgencySyncStatus(req.facilityId!, req.userId!, facility?.name || 'Building')
      res.json(status)
    }),
  )

  app.post(
    '/api/agency-sync/address/regenerate',
    requireAuth,
    requireFacility,
    requireAdminView,
    asyncHandler(async (req, res) => {
      const facility = await withTenant(req.facilityId!, req.userId!, (client) => loadFacility(client, req.facilityId!))
      const status = await loadAgencySyncStatus(req.facilityId!, req.userId!, facility?.name || 'Building')
      if (!status.enabled) {
        res.status(402).json({ error: 'The AI Staffing Assistant add-on is required to manage this address.' })
        return
      }
      const address = await regenerateInboundAddress(req.facilityId!, facility?.name || 'Building')
      res.json({ address })
    }),
  )

  app.post(
    '/api/agency-sync/confirmations/:confirmationId/approve',
    requireAuth,
    requireFacility,
    requireScheduleManager,
    asyncHandler(async (req, res) => {
      const result = await decideConfirmation({
        facilityId: req.facilityId!,
        userId: req.userId!,
        confirmationId: String(req.params.confirmationId || ''),
        action: 'approve',
        edits: req.body ?? {},
      })
      res.json(result)
    }),
  )

  app.post(
    '/api/agency-sync/confirmations/:confirmationId/dismiss',
    requireAuth,
    requireFacility,
    requireScheduleManager,
    asyncHandler(async (req, res) => {
      const result = await decideConfirmation({
        facilityId: req.facilityId!,
        userId: req.userId!,
        confirmationId: String(req.params.confirmationId || ''),
        action: 'dismiss',
      })
      res.json(result)
    }),
  )

  app.get(
    '/api/revision',
    requireAuth,
    requireFacility,
    asyncHandler(async (req, res) => {
      const snapshot = await withTenant(req.facilityId!, req.userId!, (client) =>
        loadSnapshot(client, req.facilityId!, req.membershipRole!, req.appView),
      )
      res.json({ revision: JSON.stringify(snapshot?.state.assignments?.length ?? 0), snapshot })
    }),
  )

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status = (error as { status?: number }).status || 500
    const message = status === 500 ? 'Something went wrong.' : (error as Error).message
    if (status === 500) console.error(error)
    res.status(status).json({ error: message })
  })

  return app
}

export async function closePool() {
  await pool.end()
}
