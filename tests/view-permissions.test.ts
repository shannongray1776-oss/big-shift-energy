import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import request from 'supertest'
import pg from 'pg'
import { createApp } from '../server/src/app'
import { authorizedViews, defaultView, effectiveView } from '../server/src/accessViews'

const migrateUrl = process.env.MIGRATE_DATABASE_URL || process.env.DATABASE_URL || ''
const appUrl =
  process.env.TEST_DATABASE_URL ||
  process.env.DATABASE_URL?.replace('://bse:', '://bse_app:').replace('bse_dev_password', 'bse_app_dev') ||
  ''

const describeDb = migrateUrl ? describe : describe.skip

describe('application view helpers', () => {
  it('gives RN supervisors Staff View and RN Supervisor View only', () => {
    expect(authorizedViews('scheduler')).toEqual(['staff', 'supervisor'])
    expect(defaultView('scheduler')).toBe('supervisor')
    expect(authorizedViews('staff')).toEqual(['staff'])
    expect(authorizedViews('owner_admin')).toEqual(['staff', 'supervisor', 'admin'])
  })

  it('ignores a requested view the account is not allowed to open', () => {
    const req = { header: () => 'admin', query: {} } as never
    expect(effectiveView('scheduler', req)).toBe('supervisor')
    expect(effectiveView('staff', req)).toBe('staff')
  })
})

describeDb('server-side staff and supervisor view permissions', () => {
  const app = createApp()
  const owner = request.agent(app)
  const supervisor = request.agent(app)
  const staff = request.agent(app)
  let facilityId = ''
  let staffCode = ''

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
      email: 'owner.views@example.com',
      password: 'password-a-1',
      name: 'Avery Owner',
    })
    const login = await owner.post('/api/auth/login').send({ email: 'owner.views@example.com', password: 'password-a-1' })
    expect(login.status).toBe(200)

    const created = await owner.post('/api/facilities').send({
      name: 'Maple Ridge Care',
      state: 'PA',
      rulesMode: 'pa',
      beds: 96,
      units: ['1st Floor', '2nd Floor'],
    })
    expect(created.status).toBe(201)
    facilityId = created.body.facility.id
    staffCode = created.body.codes.staff

    const joinedSupervisor = await supervisor.post('/api/join').send({
      code: staffCode,
      name: 'Riley Supervisor',
      email: 'riley.supervisor@example.com',
      password: 'password-s-1',
      role: 'RN',
    })
    expect(joinedSupervisor.status).toBe(201)

    const joinedStaff = await staff.post('/api/join').send({
      code: staffCode,
      name: 'Jamie Aide',
      email: 'jamie.aide@example.com',
      password: 'password-c-1',
      role: 'CNA',
    })
    expect(joinedStaff.status).toBe(201)

    const db = new pg.Client({ connectionString: migrateUrl })
    await db.connect()
    await db.query(`SELECT set_config('app.bypass_rls', 'on', false)`)
    await db.query(
      `UPDATE facility_memberships SET role = 'scheduler'
       WHERE facility_id = $1 AND user_id = (SELECT id FROM users WHERE email = 'riley.supervisor@example.com')`,
      [facilityId],
    )
    await db.end()

    await owner.put('/api/census').set('X-Facility-Id', facilityId).set('X-View', 'admin').send({
      date: '2027-01-01',
      censusCount: 84,
    })
    await owner.post('/api/assignments').set('X-Facility-Id', facilityId).set('X-View', 'admin').send({
      name: 'Riley Supervisor',
      role: 'RN',
      zone: 'House',
      shift: '1',
      date: '2027-01-01',
    })
  })

  afterAll(async () => {
    const { closePool } = await import('../server/src/app')
    await closePool()
  })

  it('lets a supervisor open RN Supervisor View and blocks Staff View from supervisor tools', async () => {
    const me = await supervisor.get('/api/auth/me')
    expect(me.status).toBe(200)
    expect(me.body.facilities[0].views).toEqual(['staff', 'supervisor'])

    const supervisorBoard = await supervisor.get('/api/snapshot').set('X-Facility-Id', facilityId).set('X-View', 'supervisor')
    expect(supervisorBoard.status).toBe(200)
    expect(supervisorBoard.body.state.assignments.length).toBeGreaterThan(0)
    expect(supervisorBoard.body.state.callOffs).toEqual([])
    expect(supervisorBoard.body.inviteCodes.staff).toBe('')

    const staffViewWrite = await supervisor
      .put('/api/census')
      .set('X-Facility-Id', facilityId)
      .set('X-View', 'staff')
      .send({ date: '2027-01-01', censusCount: 80 })
    expect(staffViewWrite.status).toBe(403)

    const staffViewAssignment = await supervisor
      .post('/api/assignments')
      .set('X-Facility-Id', facilityId)
      .set('X-View', 'staff')
      .send({ name: 'Should Fail', role: 'CNA', zone: '1st Floor', shift: '1', date: '2027-01-01' })
    expect(staffViewAssignment.status).toBe(403)

    const supervisorCensus = await supervisor
      .put('/api/census')
      .set('X-Facility-Id', facilityId)
      .set('X-View', 'supervisor')
      .send({ date: '2027-01-01', censusCount: 84 })
    expect(supervisorCensus.status).toBe(200)
  })

  it('keeps Call-Off Log, Change Review data, invite codes, and PDF email admin-only', async () => {
    const supervisorCallOffs = await supervisor.get('/api/call-offs').set('X-Facility-Id', facilityId).set('X-View', 'supervisor')
    expect(supervisorCallOffs.status).toBe(403)

    const supervisorInvites = await supervisor.get('/api/invite-codes').set('X-Facility-Id', facilityId).set('X-View', 'supervisor')
    expect(supervisorInvites.status).toBe(403)

    const supervisorPdfEmail = await supervisor
      .post('/api/pto/email-signed')
      .set('X-Facility-Id', facilityId)
      .set('X-View', 'supervisor')
      .send({ email: 'riley.supervisor@example.com' })
    expect(supervisorPdfEmail.status).toBe(403)

    const adminCallOffs = await owner.get('/api/call-offs').set('X-Facility-Id', facilityId).set('X-View', 'admin')
    expect(adminCallOffs.status).toBe(200)

    const adminSnapshot = await owner.get('/api/snapshot').set('X-Facility-Id', facilityId).set('X-View', 'admin')
    expect(adminSnapshot.status).toBe(200)
    expect(adminSnapshot.body.inviteCodes.staff).toBeTruthy()
  })

  it('blocks staff from supervisor view and lets Staff View submit PTO', async () => {
    const staffSupervisor = await staff.get('/api/snapshot').set('X-Facility-Id', facilityId).set('X-View', 'supervisor')
    expect(staffSupervisor.status).toBe(200)
    expect(staffSupervisor.body.state.callOffs).toEqual([])

    const staffCensus = await staff
      .put('/api/census')
      .set('X-Facility-Id', facilityId)
      .set('X-View', 'supervisor')
      .send({ date: '2027-01-01', censusCount: 70 })
    expect(staffCensus.status).toBe(403)

    const staffCallOffs = await staff.get('/api/call-offs').set('X-Facility-Id', facilityId).set('X-View', 'staff')
    expect(staffCallOffs.status).toBe(403)

    const pto = await supervisor
      .post('/api/pto')
      .set('X-Facility-Id', facilityId)
      .set('X-View', 'staff')
      .send({
        kind: 'PTO',
        staffName: 'Riley Supervisor',
        role: 'RN',
        startDate: '2027-01-02',
        endDate: '2027-01-02',
        shift: '1',
        zone: 'House',
        note: 'Family appointment',
      })
    expect(pto.status).toBe(201)
  })

  it('does not let Staff View rewrite the facility schedule through snapshot save', async () => {
    const before = await owner.get('/api/snapshot').set('X-Facility-Id', facilityId).set('X-View', 'admin')
    const attempt = await supervisor
      .put('/api/snapshot')
      .set('X-Facility-Id', facilityId)
      .set('X-View', 'staff')
      .send({
        state: {
          assignments: [],
          censusByDate: { '2027-01-01': 1 },
        },
      })
    expect(attempt.status).toBe(200)
    const after = await owner.get('/api/snapshot').set('X-Facility-Id', facilityId).set('X-View', 'admin')
    expect(after.body.state.assignments.length).toBe(before.body.state.assignments.length)
    expect(after.body.state.censusByDate['2027-01-01']).toBe(84)
  })
})
