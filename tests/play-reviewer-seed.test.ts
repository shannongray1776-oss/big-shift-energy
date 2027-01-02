import { afterAll, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import pg from 'pg'
import { closePool, createApp } from '../server/src/app'
import { verifyPassword } from '../server/src/crypto'
import { ensurePlayReviewerSeed, PLAY_DEMO_BUILDING } from '../server/src/playReviewerSeed'

const migrateUrl = process.env.MIGRATE_DATABASE_URL || process.env.DATABASE_URL || ''
const describeDb = migrateUrl ? describe : describe.skip

describeDb('Play reviewer seed', () => {
  const app = createApp()
  const password = 'local-review-pass-1'
  const email = 'play-review@example.com'

  afterAll(async () => {
    await closePool()
  })

  it('does nothing unless both reviewer credentials are set', async () => {
    const skipped = await ensurePlayReviewerSeed('', '')
    expect(skipped.skipped).toBe(true)
  })

  it('creates one isolated demo building and stays idempotent', async () => {
    const logs: string[] = []
    const spy = vi.spyOn(console, 'log').mockImplementation((message) => {
      logs.push(String(message))
    })
    const first = await ensurePlayReviewerSeed(email, password)
    const second = await ensurePlayReviewerSeed(email, password)
    spy.mockRestore()

    expect(first.skipped).toBe(false)
    expect(second.staff).toBe(first.staff)
    expect(second.assignments).toBe(first.assignments)
    expect(second.announcements).toBe(2)
    expect(second.chatMessages).toBe(2)
    expect(first.staff).toBe(20)
    expect(logs.join('\n')).toContain('Play reviewer seed: ensured')
    expect(logs.join('\n')).not.toContain(password)

    const admin = new pg.Client({ connectionString: migrateUrl })
    await admin.connect()
    await admin.query(`SELECT set_config('app.bypass_rls', 'on', false)`)
    const buildings = await admin.query(`SELECT id, beds, billing_status, rules_mode FROM facilities WHERE name = $1`, [
      PLAY_DEMO_BUILDING,
    ])
    expect(buildings.rowCount).toBe(1)
    expect(buildings.rows[0].beds).toBe(90)
    expect(buildings.rows[0].billing_status).toBe('active')
    expect(buildings.rows[0].rules_mode).toBe('pa')

    const facilityId = buildings.rows[0].id as string
    const staff = await admin.query(
      `SELECT role, email, email_alerts_enabled, kind FROM staff WHERE facility_id = $1`,
      [facilityId],
    )
    expect(staff.rowCount).toBe(20)
    expect(staff.rows.filter((row) => row.role === 'RN' || row.role === 'LPN')).toHaveLength(8)
    expect(staff.rows.filter((row) => row.role === 'CNA')).toHaveLength(12)
    expect(staff.rows.every((row) => String(row.email).endsWith('@example.com'))).toBe(true)
    expect(staff.rows.every((row) => row.email_alerts_enabled === false)).toBe(true)
    expect(staff.rows.some((row) => row.kind === 'agency')).toBe(true)

    const flags = await admin.query(
      `SELECT
         COUNT(*) FILTER (WHERE called_off)::int AS called_off,
         COUNT(*) FILTER (WHERE canceled)::int AS canceled
       FROM assignments WHERE facility_id = $1`,
      [facilityId],
    )
    expect(flags.rows[0].called_off).toBeGreaterThan(0)
    expect(flags.rows[0].canceled).toBeGreaterThan(0)

    const user = await admin.query(`SELECT password_hash FROM users WHERE email = $1`, [email])
    expect(await verifyPassword(user.rows[0].password_hash, password)).toBe(true)
    const memberships = await admin.query(
      `SELECT f.name, m.role
       FROM facility_memberships m
       JOIN users u ON u.id = m.user_id
       JOIN facilities f ON f.id = m.facility_id
       WHERE u.email = $1`,
      [email],
    )
    expect(memberships.rows).toEqual([{ name: PLAY_DEMO_BUILDING, role: 'owner_admin' }])
    await admin.end()

    const agent = request.agent(app)
    const login = await agent.post('/api/auth/login').send({ email, password })
    expect(login.status).toBe(200)
    expect(login.body.facilities).toHaveLength(1)
    expect(login.body.facilities[0].name).toBe(PLAY_DEMO_BUILDING)
    expect(login.body.facilities[0].views).toEqual(['staff', 'supervisor', 'admin'])
    const snapshot = await agent.get('/api/snapshot').set('X-Facility-Id', facilityId)
    expect(snapshot.status).toBe(200)
    expect(snapshot.body.facility.name).toBe(PLAY_DEMO_BUILDING)
    expect(snapshot.body.facility.billingStatus).toBe('active')
    expect(snapshot.body.announcements.length).toBeGreaterThanOrEqual(2)
    expect(snapshot.body.chat.length).toBeGreaterThanOrEqual(2)
  })
})
