import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import request from 'supertest'
import pg from 'pg'
import { createApp } from '../server/src/app'
import { hashPassword } from '../server/src/crypto'

const migrateUrl = process.env.MIGRATE_DATABASE_URL || process.env.DATABASE_URL || ''
const appUrl =
  process.env.TEST_DATABASE_URL ||
  process.env.DATABASE_URL?.replace('://bse:', '://bse_app:').replace('bse_dev_password', 'bse_app_dev') ||
  ''

const describeDb = migrateUrl ? describe : describe.skip

describeDb('auth, tenancy, and row-level security', () => {
  const app = createApp()
  const ownerA = request.agent(app)
  const ownerB = request.agent(app)
  let facilityA = ''
  let facilityB = ''
  let staffCodeA = ''
  let agencyCodeA = ''

  beforeAll(async () => {
    process.env.DATABASE_URL = appUrl || process.env.DATABASE_URL
    const admin = new pg.Client({ connectionString: migrateUrl })
    await admin.connect()
    await admin.query(`SELECT set_config('app.bypass_rls', 'on', false)`)
    await admin.query('DELETE FROM sessions')
    await admin.query('DELETE FROM password_reset_tokens')
    await admin.query('DELETE FROM facility_memberships')
    await admin.query('DELETE FROM facilities')
    await admin.query('DELETE FROM users')
    await admin.end()

    await request(app).post('/api/auth/register').send({
      email: 'owner.a@example.com',
      password: 'password-a-1',
      name: 'Avery Owner',
    })
    await request(app).post('/api/auth/register').send({
      email: 'owner.b@example.com',
      password: 'password-b-1',
      name: 'Blair Owner',
    })

    const loginA = await ownerA.post('/api/auth/login').send({ email: 'owner.a@example.com', password: 'password-a-1' })
    expect(loginA.status).toBe(200)
    expect(loginA.headers['set-cookie']?.join(';')).toMatch(/HttpOnly/i)

    const loginB = await ownerB.post('/api/auth/login').send({ email: 'owner.b@example.com', password: 'password-b-1' })
    expect(loginB.status).toBe(200)

    const createdA = await ownerA.post('/api/facilities').send({
      name: 'Maple Ridge Care',
      state: 'PA',
      rulesMode: 'pa',
      beds: 96,
      units: ['1st Floor', '2nd Floor'],
    })
    expect(createdA.status).toBe(201)
    facilityA = createdA.body.facility.id
    staffCodeA = createdA.body.codes.staff
    agencyCodeA = createdA.body.codes.agency

    const createdB = await ownerB.post('/api/facilities').send({
      name: 'Cedar Hall Nursing',
      state: 'OH',
      rulesMode: 'custom',
      beds: 80,
      units: ['North', 'South'],
      customMinimums: { houseRn: 1, lpnPerUnit: { '1': 2, '2': 2, '3': 1 }, cnaPerUnit: { '1': 4, '2': 4, '3': 2 } },
    })
    expect(createdB.status).toBe(201)
    facilityB = createdB.body.facility.id
  })

  afterAll(async () => {
    const { closePool } = await import('../server/src/app')
    await closePool()
  })

  it('signs in with an HTTP-only cookie and signs out', async () => {
    const me = await ownerA.get('/api/auth/me')
    expect(me.status).toBe(200)
    expect(me.body.user.email).toBe('owner.a@example.com')
    const agent = request.agent(app)
    await agent.post('/api/auth/login').send({ email: 'owner.a@example.com', password: 'password-a-1' })
    const out = await agent.post('/api/auth/logout')
    expect(out.status).toBe(200)
    const after = await agent.get('/api/auth/me')
    expect(after.status).toBe(401)
  })

  it('stores PA and custom facility setup without resident fields', async () => {
    const a = await ownerA.get(`/api/facilities/${facilityA}`).set('X-Facility-Id', facilityA)
    expect(a.status).toBe(200)
    expect(a.body.state).toBe('PA')
    expect(a.body.rulesMode).toBe('pa')
    const b = await ownerB.get(`/api/facilities/${facilityB}`).set('X-Facility-Id', facilityB)
    expect(b.body.rulesMode).toBe('custom')
    const census = await ownerA.put('/api/census').set('X-Facility-Id', facilityA).send({
      date: '2026-12-25',
      censusCount: 84,
      residentName: 'Should fail',
    })
    expect(census.status).toBe(400)
  })

  it('lets a user belong to two buildings and switch', async () => {
    const extra = await ownerA.post('/api/facilities').send({ name: 'Avery Second Building', state: 'PA', beds: 40 })
    expect(extra.status).toBe(201)
    const switched = await ownerA.post('/api/session/facility').send({ facilityId: extra.body.facility.id })
    expect(switched.status).toBe(200)
    const back = await ownerA.post('/api/session/facility').send({ facilityId: facilityA })
    expect(back.status).toBe(200)
  })

  it('creates accounts from per-building invite codes', async () => {
    const staff = request.agent(app)
    const joined = await staff.post('/api/join').send({
      code: staffCodeA,
      name: 'Casey Aide',
      email: 'casey.aide@example.com',
      password: 'password-c-1',
      role: 'CNA',
    })
    expect(joined.status).toBe(201)
    expect(joined.body.role).toBe('staff')
    expect(joined.body.facilityId).toBe(facilityA)

    const agency = request.agent(app)
    const agencyJoin = await agency.post('/api/join').send({
      code: agencyCodeA,
      name: 'Agency Nurse',
      email: 'agency.nurse@example.com',
      password: 'password-d-1',
      role: 'LPN',
      agency: 'AllShifts',
    })
    expect(agencyJoin.status).toBe(201)
    expect(agencyJoin.body.role).toBe('agency')
    const pto = await agency.get('/api/pto').set('X-Facility-Id', facilityA)
    expect(pto.status).toBe(403)
    const snapshot = await agency.get('/api/snapshot').set('X-Facility-Id', facilityA)
    expect(snapshot.body.state.ptoRequests).toEqual([])
  })

  it('blocks building A from reading or writing building B through every tenant endpoint', async () => {
    await ownerB.post('/api/staff').set('X-Facility-Id', facilityB).send({ name: 'Blair Nurse', role: 'RN' })
    await ownerB.post('/api/assignments').set('X-Facility-Id', facilityB).send({
      name: 'Blair Nurse',
      role: 'RN',
      zone: 'House',
      shift: '1',
      date: '2026-12-25',
    })
    await ownerB.put('/api/census').set('X-Facility-Id', facilityB).send({ date: '2026-12-25', censusCount: 70 })
    await ownerB.post('/api/chat').set('X-Facility-Id', facilityB).send({ body: 'Cedar only', threadId: 'all-staffing' })
    await ownerB.post('/api/announcements').set('X-Facility-Id', facilityB).send({ title: 'Cedar news', body: 'B only' })
    await ownerB.post('/api/pto').set('X-Facility-Id', facilityB).send({
      staffName: 'Blair Nurse',
      startDate: '2026-12-26',
      endDate: '2026-12-26',
    })

    const paths = [
      '/api/staff',
      '/api/assignments',
      '/api/census',
      '/api/chat',
      '/api/announcements',
      '/api/pto',
      '/api/invite-codes',
      '/api/email-alert-log',
      '/api/snapshot',
      `/api/facilities/${facilityB}`,
    ]
    for (const path of paths) {
      const read = await ownerA.get(path).set('X-Facility-Id', facilityB)
      expect(read.status, path).toBe(404)
    }

    const writes = [
      ownerA.post('/api/staff').set('X-Facility-Id', facilityB).send({ name: 'Intruder', role: 'CNA' }),
      ownerA.post('/api/assignments').set('X-Facility-Id', facilityB).send({
        name: 'Intruder',
        role: 'CNA',
        zone: '1st Floor',
        shift: '1',
        date: '2026-12-25',
      }),
      ownerA.put('/api/census').set('X-Facility-Id', facilityB).send({ date: '2026-12-25', censusCount: 12 }),
      ownerA.post('/api/chat').set('X-Facility-Id', facilityB).send({ body: 'nope' }),
      ownerA.post('/api/announcements').set('X-Facility-Id', facilityB).send({ title: 'nope', body: 'nope' }),
      ownerA.post('/api/pto').set('X-Facility-Id', facilityB).send({ staffName: 'Intruder', startDate: '2026-12-25' }),
      ownerA.put('/api/snapshot').set('X-Facility-Id', facilityB).send({ state: { censusByDate: { '2026-12-25': 1 } } }),
      ownerA.patch(`/api/facilities/${facilityB}`).set('X-Facility-Id', facilityB).send({ name: 'Hijacked' }),
    ]
    for (const write of writes) {
      const result = await write
      expect(result.status).toBe(404)
    }

    const ownStaff = await ownerA.get('/api/staff').set('X-Facility-Id', facilityA)
    expect(ownStaff.status).toBe(200)
    expect(JSON.stringify(ownStaff.body)).not.toMatch(/Blair Nurse|Cedar/)
  })

  it('enforces RLS even if a query forgets the facility filter', async () => {
    const client = new pg.Client({ connectionString: appUrl || migrateUrl })
    await client.connect()
    try {
      await client.query('BEGIN')
      await client.query(`SELECT set_config('app.bypass_rls', 'off', true)`)
      await client.query(`SELECT set_config('app.facility_id', $1, true)`, [facilityA])
      const leaked = await client.query(`SELECT name FROM assignments`)
      expect(leaked.rows.every((row) => row.name !== 'Blair Nurse')).toBe(true)
      await client.query('ROLLBACK')
    } finally {
      await client.end()
    }
  })

  it('issues a password reset token and accepts a new password', async () => {
    const forgot = await request(app).post('/api/auth/forgot-password').send({ email: 'owner.a@example.com' })
    expect(forgot.status).toBe(200)
    const admin = new pg.Client({ connectionString: migrateUrl })
    await admin.connect()
    await admin.query(`SELECT set_config('app.bypass_rls', 'on', false)`)
    const tokenRow = await admin.query(`SELECT token_hash FROM password_reset_tokens ORDER BY created_at DESC LIMIT 1`)
    expect(tokenRow.rowCount).toBe(1)
    await admin.end()
    // The raw token is only emailed/logged; recreate the flow by inserting a known token.
    const { hashToken } = await import('../server/src/crypto')
    const writer = new pg.Client({ connectionString: migrateUrl })
    await writer.connect()
    const user = await writer.query(`SELECT id FROM users WHERE email = 'owner.b@example.com'`)
    await writer.query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1,$2, now() + interval '1 hour')`,
      [user.rows[0].id, hashToken('reset-token-b')],
    )
    await writer.end()
    const reset = await request(app).post('/api/auth/reset-password').send({ token: 'reset-token-b', password: 'password-b-2' })
    expect(reset.status).toBe(200)
    const login = await request(app).post('/api/auth/login').send({ email: 'owner.b@example.com', password: 'password-b-2' })
    expect(login.status).toBe(200)
  })

  it('hashes passwords with argon2', async () => {
    const hashed = await hashPassword('password-a-1')
    expect(hashed.startsWith('$argon2')).toBe(true)
  })

  it('keeps parity workspace, pickups, call-offs, and email holds inside one building', async () => {
    const saved = await ownerA.put('/api/workspace').set('X-Facility-Id', facilityA).send({
      workspace: {
        outage: { status: 'all_clear', headline: 'No facility outages reported', summary: 'Maple Ridge systems are operating normally.', impacts: [], prepSteps: [] },
        notes: [{ id: 'note-a', date: '2026-12-31', body: 'Confirm House RN before 6:45 AM', urgent: true }],
        rotations: [{ staffName: 'Riley Hart', role: 'CNA', week1: [{ weekday: 0, timeRange: '6A-2P', hours: 7.5 }], week2: [] }],
      },
    })
    expect(saved.status).toBe(200)

    const other = request.agent(app)
    await other.post('/api/auth/login').send({ email: 'owner.b@example.com', password: 'password-b-2' })
    const leak = await other.get('/api/workspace').set('X-Facility-Id', facilityA)
    expect(leak.status).toBe(404)

    const own = await ownerA.get('/api/workspace').set('X-Facility-Id', facilityA)
    expect(own.status).toBe(200)
    expect(own.body.workspace.notes[0].body).toMatch(/House RN/)
    expect(JSON.stringify(own.body)).not.toMatch(/Huntingdon|HP Staffing|SolReviva/)

    const pickup = await ownerA.post('/api/open-shifts/pickup').set('X-Facility-Id', facilityA).send({
      staffName: 'Riley Hart',
      role: 'CNA',
      date: '2026-12-31',
      shift: '1',
      window: 'full',
    })
    expect(pickup.status).toBe(201)
    expect(pickup.body.request.note).toMatch(/7\.5h/)

    const stolenPickup = await other.post('/api/open-shifts/pickup').set('X-Facility-Id', facilityA).send({
      staffName: 'Intruder',
      role: 'CNA',
      date: '2026-12-31',
    })
    expect(stolenPickup.status).toBe(404)

    const calloffs = await ownerA.get('/api/call-offs').set('X-Facility-Id', facilityA)
    expect(calloffs.status).toBe(200)
    const otherCalloffs = await other.get('/api/call-offs').set('X-Facility-Id', facilityA)
    expect(otherCalloffs.status).toBe(404)

    const mail = await ownerA.post('/api/email/all-staff').set('X-Facility-Id', facilityA).send({
      subject: 'Holiday huddle',
      body: 'Confirm coverage',
    })
    expect(mail.status).toBe(200)
    expect(mail.body.held).toBe(true)
    expect(mail.body.automaticPaused).toBe(true)
  })
})
