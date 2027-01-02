import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import request from 'supertest'
import pg from 'pg'
import { closePool, createApp } from '../server/src/app'
import { parseAgencyEmailRegex, stripResidentInfo } from '../server/src/agencyParse'
import { matchConfirmation, openNeedForSlot, wouldDropBelowMinimum } from '../server/src/agencyMatch'
import { setReceivingClient } from '../server/src/agencyReceiving'
import { signResendWebhook, verifyResendWebhook } from '../server/src/resendWebhook'

const migrateUrl = process.env.MIGRATE_DATABASE_URL || process.env.DATABASE_URL || ''
const appUrl =
  process.env.TEST_DATABASE_URL ||
  process.env.DATABASE_URL?.replace('://bse:', '://bse_app:').replace('bse_dev_password', 'bse_app_dev') ||
  ''
const webhookSecret = process.env.RESEND_WEBHOOK_SECRET || ''

const describeDb = migrateUrl ? describe : describe.skip

const SAMPLE_EMAILS = {
  portalConfirm: {
    subject: 'Shift confirmation',
    text: [
      'Northline Staffing confirmation',
      'Clinician: Maya Chen, LPN',
      'Facility unit: 1st Floor',
      'Date: January 4, 2027',
      'Shift: 1st Shift 7A-3P',
      'Status: Confirmed',
      'Resident Jane Doe MRN 99881 in room 12',
    ].join('\n'),
  },
  htmlCancel: {
    subject: 'Cancellation notice',
    html: '<p>Please cancel <strong>Owen Patel LPN</strong> for 2nd Floor Night Shift on 01/05/2027. Worker will not work this shift.</p>',
  },
  timeRange: {
    subject: 'Booking accepted',
    text: 'Assigned RN Harper Quinn for House coverage on March 12, 2027 from 7:00 AM to 3:00 PM. Agency: Lakeside Relief.',
  },
  aidePickup: {
    subject: 'Aide pickup confirmed',
    text: 'CNA/Aide Riley Brooks confirmed for 2nd Floor 2nd shift on January 6, 2027. Agency: Harbor Pool.',
  },
  other: {
    subject: 'Portal newsletter',
    text: 'Your weekly agency staffing portal digest is ready.',
  },
}

function signed(payload: unknown, id = `msg_${Date.now()}`) {
  const body = JSON.stringify(payload)
  const timestamp = String(Math.floor(Date.now() / 1000))
  return {
    body,
    headers: {
      'svix-id': id,
      'svix-timestamp': timestamp,
      'svix-signature': signResendWebhook(body, webhookSecret, id, timestamp),
    },
  }
}

describe('agency email parsing', () => {
  it('strips resident lines and parses several fictional confirmation formats', () => {
    const stripped = stripResidentInfo(SAMPLE_EMAILS.portalConfirm.text)
    expect(stripped).not.toMatch(/resident|MRN|room 12/i)

    const confirm = parseAgencyEmailRegex(SAMPLE_EMAILS.portalConfirm)
    expect(confirm).toMatchObject({
      type: 'confirmation',
      workerName: 'Maya Chen',
      credential: 'LPN',
      date: '2027-01-04',
      shift: '1',
      unit: '1st Floor',
    })

    const cancel = parseAgencyEmailRegex({
      subject: SAMPLE_EMAILS.htmlCancel.subject,
      text: 'Please cancel Owen Patel LPN for 2nd Floor Night Shift on 01/05/2027. Worker will not work this shift.',
    })
    expect(cancel).toMatchObject({
      type: 'cancellation',
      workerName: 'Owen Patel',
      credential: 'LPN',
      date: '2027-01-05',
      shift: '3',
      unit: '2nd Floor',
    })

    const timed = parseAgencyEmailRegex(SAMPLE_EMAILS.timeRange)
    expect(timed.credential).toBe('RN')
    expect(timed.shift).toBe('1')
    expect(timed.unit).toBe('House')
    expect(timed.date).toBe('2027-03-12')
    expect(timed.workerName).toBe('Harper Quinn')

    const aide = parseAgencyEmailRegex(SAMPLE_EMAILS.aidePickup)
    expect(aide).toMatchObject({
      type: 'confirmation',
      credential: 'CNA',
      unit: '2nd Floor',
      shift: '2',
      date: '2027-01-06',
    })

    expect(parseAgencyEmailRegex(SAMPLE_EMAILS.other).type).toBe('other')
  })
})

describe('webhook signatures', () => {
  it('accepts a valid Svix signature and rejects a tampered payload', () => {
    const payload = JSON.stringify({ type: 'email.received', data: { email_id: 'em_1' } })
    const timestamp = String(Math.floor(Date.now() / 1000))
    const signature = signResendWebhook(payload, webhookSecret, 'msg_ok', timestamp)
    expect(
      verifyResendWebhook(payload, { id: 'msg_ok', timestamp, signature }, webhookSecret),
    ).toMatchObject({ type: 'email.received' })
    expect(() =>
      verifyResendWebhook(`${payload} `, { id: 'msg_ok', timestamp, signature }, webhookSecret),
    ).toThrow(/signature/i)
  })
})

describe('NEED matching', () => {
  const date = '2027-01-04'
  const shortFloor = [
    { id: 'rn', name: 'House RN', role: 'RN', zone: 'House', shift: '1', date, length: 1, kind: 'regular' },
    { id: 'lpn1', name: 'A', role: 'LPN', zone: '1st Floor', shift: '1', date, length: 1, kind: 'regular' },
    { id: 'cna1', name: 'B', role: 'CNA', zone: '1st Floor', shift: '1', date, length: 1, kind: 'regular' },
    { id: 'cna2', name: 'C', role: 'CNA', zone: '1st Floor', shift: '1', date, length: 1, kind: 'regular' },
    { id: 'cna3', name: 'D', role: 'CNA', zone: '1st Floor', shift: '1', date, length: 1, kind: 'regular' },
  ]

  it('matches an open LPN NEED on the same date, shift, credential, and unit', () => {
    expect(openNeedForSlot(shortFloor, { date, shift: '1', role: 'LPN', zone: '1st Floor' })).toBe(true)
    const match = matchConfirmation(
      { type: 'confirmation', workerName: 'Maya Chen', credential: 'LPN', date, shift: '1', unit: '1st Floor' },
      shortFloor,
    )
    expect(match.matchedNeed).toBe(true)
  })

  it('reopens a NEED after cancel only when coverage falls below minimum', () => {
    const covered = [
      ...shortFloor,
      { id: 'lpn2', name: 'Maya Chen', role: 'LPN', zone: '1st Floor', shift: '1', date, length: 1, kind: 'agency' },
    ]
    expect(wouldDropBelowMinimum(covered, 'lpn2')).toBe(true)
    const extra = [
      ...covered,
      { id: 'lpn3', name: 'Extra LPN', role: 'LPN', zone: '1st Floor', shift: '1', date, length: 1, kind: 'regular' },
    ]
    expect(wouldDropBelowMinimum(extra, 'lpn2')).toBe(false)
  })
})

describeDb('inbound routing, add-on gating, and approve/cancel effects', () => {
  const app = createApp()
  const owner = request.agent(app)
  let facilityId = ''
  let address = ''
  const inbox = new Map<string, { subject: string; text: string; from: string; to: string[] }>()

  beforeAll(async () => {
    process.env.DATABASE_URL = appUrl || process.env.DATABASE_URL
    setReceivingClient({
      async getEmail(emailId: string) {
        const row = inbox.get(emailId)
        if (!row) throw new Error('missing fixture email')
        return {
          id: emailId,
          from: row.from,
          to: row.to,
          subject: row.subject,
          text: row.text,
          html: null,
          attachments: [],
        }
      },
    })

    const admin = new pg.Client({ connectionString: migrateUrl })
    await admin.connect()
    await admin.query(`SELECT set_config('app.bypass_rls', 'on', false)`)
    await admin.query(`DELETE FROM resend_webhook_events`)
    await admin.query(`DELETE FROM agency_confirmations`)
    await admin.query(`DELETE FROM agency_inbound_log`)
    await admin.query(`DELETE FROM agency_inbound_addresses`)
    await admin.query(`DELETE FROM users WHERE email IN ('assistant.owner@example.com', 'assistant.other@example.com')`)
    await admin.end()

    await request(app).post('/api/auth/register').send({
      email: 'assistant.owner@example.com',
      password: 'password-z-1',
      name: 'Assistant Owner',
    })
    await owner.post('/api/auth/login').send({ email: 'assistant.owner@example.com', password: 'password-z-1' })
    const created = await owner.post('/api/facilities').send({
      name: 'Willowbrook Care',
      state: 'PA',
      beds: 80,
      units: ['1st Floor', '2nd Floor'],
    })
    facilityId = created.body.facility.id
  })

  afterAll(async () => {
    setReceivingClient(null)
    await closePool()
  })

  async function setAddon(flags: { paid?: boolean; trial?: boolean }) {
    const admin = new pg.Client({ connectionString: migrateUrl })
    await admin.connect()
    await admin.query(`SELECT set_config('app.bypass_rls', 'on', false)`)
    await admin.query(`UPDATE subscriptions SET agency_sync = $2, agency_sync_trial = $3 WHERE facility_id = $1`, [
      facilityId,
      Boolean(flags.paid),
      Boolean(flags.trial),
    ])
    await admin.end()
  }

  async function postInbound(emailId: string, to: string[], fixture: { subject: string; text: string }) {
    inbox.set(emailId, {
      ...fixture,
      from: 'Portal Desk <confirm@northline.example>',
      to,
    })
    const event = signed(
      {
        type: 'email.received',
        created_at: new Date().toISOString(),
        data: { email_id: emailId, from: 'confirm@northline.example', to, subject: fixture.subject },
      },
      `msg_${emailId}`,
    )
    return request(app)
      .post('/api/resend/webhook')
      .set(event.headers)
      .set('Content-Type', 'application/json')
      .send(event.body)
  }

  it('rejects unsigned webhook posts', async () => {
    const denied = await request(app)
      .post('/api/resend/webhook')
      .set('Content-Type', 'application/json')
      .send({ type: 'email.received', data: { email_id: 'em_unsigned' } })
    expect(denied.status).toBe(400)
  })

  it('creates a building address only after the add-on or trial is on', async () => {
    const blocked = await owner.get('/api/agency-sync').set('X-Facility-Id', facilityId)
    expect(blocked.status).toBe(200)
    expect(blocked.body.enabled).toBe(false)
    expect(blocked.body.address).toBeNull()

    await setAddon({ trial: true })
    const enabled = await owner.get('/api/agency-sync').set('X-Facility-Id', facilityId)
    expect(enabled.body.enabled).toBe(true)
    expect(enabled.body.address).toMatch(/@agency\.bigshiftenergy\.app$/)
    address = enabled.body.address
  })

  it('ignores unknown recipients and stores nothing when the add-on is off', async () => {
    const unknown = await postInbound('em_unknown', ['nobody@agency.bigshiftenergy.app'], SAMPLE_EMAILS.portalConfirm)
    expect(unknown.status).toBe(200)
    expect(unknown.body.outcome).toBe('unknown_address')

    await setAddon({ paid: false, trial: false })
    const gated = await postInbound('em_gated', [address], SAMPLE_EMAILS.portalConfirm)
    expect(gated.status).toBe(200)
    expect(gated.body.outcome).toBe('addon_required')

    const admin = new pg.Client({ connectionString: migrateUrl })
    await admin.connect()
    await admin.query(`SELECT set_config('app.bypass_rls', 'on', false)`)
    const stored = await admin.query(`SELECT count(*)::int AS n FROM agency_inbound_log WHERE facility_id = $1`, [facilityId])
    expect(stored.rows[0].n).toBe(0)
    await admin.end()
    await setAddon({ trial: true })
  })

  it('routes a confirmation to the building, queues a card, and approve adds agency coverage', async () => {
    await owner.post('/api/assignments').set('X-Facility-Id', facilityId).send({
      id: 'rn-house',
      name: 'House RN',
      role: 'RN',
      zone: 'House',
      shift: '1',
      date: '2027-01-04',
    })
    await owner.post('/api/assignments').set('X-Facility-Id', facilityId).send({
      id: 'lpn-one',
      name: 'Floor LPN',
      role: 'LPN',
      zone: '1st Floor',
      shift: '1',
      date: '2027-01-04',
    })

    const received = await postInbound('em_confirm', [address], SAMPLE_EMAILS.portalConfirm)
    expect(received.status).toBe(200)
    expect(received.body.outcome).toBe('pending_confirmation')

    const status = await owner.get('/api/agency-sync').set('X-Facility-Id', facilityId)
    expect(status.body.pending).toHaveLength(1)
    expect(status.body.pending[0].workerName).toBe('Maya Chen')
    expect(status.body.pending[0].matchedNeed).toBe(true)
    expect(JSON.stringify(status.body)).not.toMatch(/resident|MRN|Jane Doe/i)

    const approved = await owner
      .post(`/api/agency-sync/confirmations/${status.body.pending[0].id}/approve`)
      .set('X-Facility-Id', facilityId)
      .send({})
    expect(approved.status).toBe(200)

    const snapshot = await owner.get('/api/snapshot').set('X-Facility-Id', facilityId)
    const added = snapshot.body.state.assignments.find((row: { name: string }) => row.name === 'Maya Chen')
    expect(added).toMatchObject({ kind: 'agency', role: 'LPN', zone: '1st Floor', tag: 'Agency' })
  })

  it('approves a cancellation by marking the agency assignment canceled', async () => {
    const received = await postInbound('em_cancel', [address], {
      subject: SAMPLE_EMAILS.htmlCancel.subject,
      text: 'Please cancel Maya Chen LPN for 1st Floor 1st Shift on 01/04/2027. Worker will not work this shift.',
    })
    expect(received.body.outcome).toBe('pending_cancellation')
    const status = await owner.get('/api/agency-sync').set('X-Facility-Id', facilityId)
    const card = status.body.pending.find((row: { kind: string }) => row.kind === 'cancellation')
    expect(card.workerName).toBe('Maya Chen')
    const approved = await owner
      .post(`/api/agency-sync/confirmations/${card.id}/approve`)
      .set('X-Facility-Id', facilityId)
      .send({})
    expect(approved.status).toBe(200)
    expect(approved.body.reopenedNeed).toBe(true)
    const snapshot = await owner.get('/api/snapshot').set('X-Facility-Id', facilityId)
    const row = snapshot.body.state.assignments.find((item: { name: string }) => item.name === 'Maya Chen')
    expect(row.canceled).toBe(true)
  })

  it('keeps another building from reading this assistant log', async () => {
    const other = request.agent(app)
    await request(app).post('/api/auth/register').send({
      email: 'assistant.other@example.com',
      password: 'password-y-1',
      name: 'Other Owner',
    })
    await other.post('/api/auth/login').send({ email: 'assistant.other@example.com', password: 'password-y-1' })
    const created = await other.post('/api/facilities').send({ name: 'Other Building', state: 'PA', beds: 40 })
    const leak = await other.get('/api/agency-sync').set('X-Facility-Id', facilityId)
    expect(leak.status).toBe(404)
    const own = await other.get('/api/agency-sync').set('X-Facility-Id', created.body.facility.id)
    expect(own.status).toBe(200)
    expect(own.body.pending).toEqual([])
  })
})
