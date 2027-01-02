import { randomBytes } from 'node:crypto'
import { withBypass, withTenant, type DbClient } from './db.js'
import { env } from './env.js'
import { parseAgencyEmail, stripResidentInfo, htmlToText, type ParsedAgencyEmail } from './agencyParse.js'
import {
  assignmentFromConfirmation,
  matchConfirmation,
  wouldDropBelowMinimum,
  type MatchAssignment,
} from './agencyMatch.js'
import { getReceivingClient } from './agencyReceiving.js'

export const AGENCY_INBOUND_DOMAIN = (process.env.AGENCY_INBOUND_DOMAIN || 'agency.bigshiftenergy.app').toLowerCase()

export interface AgencySyncStatus {
  enabled: boolean
  trial: boolean
  address: string | null
  pending: AgencyConfirmationRow[]
  log: AgencyLogRow[]
}

export interface AgencyConfirmationRow {
  id: string
  kind: string
  status: string
  workerName: string | null
  credential: string | null
  date: string | null
  shift: string | null
  unit: string | null
  agencyName: string | null
  confidence: number | null
  matchedNeed: boolean
  matchedAssignmentId: string | null
  timeLabel: string | null
  createdAt: string
}

export interface AgencyLogRow {
  id: string
  at: string
  outcome: string
  detail: string | null
  subject: string | null
  parseType: string | null
}

function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24)
  return slug || 'building'
}

function randomSuffix(): string {
  return randomBytes(4).toString('hex')
}

export function extractEmailAddress(value: string): string {
  const angled = value.match(/<([^>]+)>/)
  return (angled?.[1] || value).trim().toLowerCase()
}

export function inboundDomain(): string {
  return (env.agencyInboundDomain || AGENCY_INBOUND_DOMAIN).toLowerCase()
}

async function subscriptionFlags(client: DbClient, facilityId: string) {
  const result = await client.query(
    `SELECT agency_sync, agency_sync_trial FROM subscriptions WHERE facility_id = $1`,
    [facilityId],
  )
  const row = result.rows[0] as { agency_sync?: boolean; agency_sync_trial?: boolean } | undefined
  return {
    paid: Boolean(row?.agency_sync),
    trial: Boolean(row?.agency_sync_trial),
    enabled: Boolean(row?.agency_sync || row?.agency_sync_trial),
  }
}

export async function facilityHasAssistant(facilityId: string): Promise<boolean> {
  return withBypass(async (client) => (await subscriptionFlags(client, facilityId)).enabled)
}

async function activeAddress(client: DbClient, facilityId: string): Promise<string | null> {
  const result = await client.query(
    `SELECT address FROM agency_inbound_addresses WHERE facility_id = $1 AND active = true ORDER BY created_at DESC LIMIT 1`,
    [facilityId],
  )
  return (result.rows[0]?.address as string | undefined) ?? null
}

export async function ensureInboundAddress(facilityId: string, facilityName: string): Promise<string> {
  return withBypass(async (client) => {
    const existing = await activeAddress(client, facilityId)
    if (existing) return existing
    return insertAddress(client, facilityId, facilityName)
  })
}

async function insertAddress(client: DbClient, facilityId: string, facilityName: string): Promise<string> {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const local = `${slugify(facilityName)}-${randomSuffix()}`
    const address = `${local}@${inboundDomain()}`
    try {
      await client.query(
        `INSERT INTO agency_inbound_addresses (facility_id, address, local_part, active) VALUES ($1,$2,$3,true)`,
        [facilityId, address, local],
      )
      return address
    } catch (error) {
      if ((error as { code?: string }).code !== '23505') throw error
    }
  }
  throw new Error('Could not allocate an inbound address.')
}

export async function regenerateInboundAddress(facilityId: string, facilityName: string): Promise<string> {
  return withBypass(async (client) => {
    await client.query(
      `UPDATE agency_inbound_addresses SET active = false, retired_at = now() WHERE facility_id = $1 AND active = true`,
      [facilityId],
    )
    return insertAddress(client, facilityId, facilityName)
  })
}

function isoDate(value: unknown): string | null {
  if (!value) return null
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return String(value).slice(0, 10)
}

function mapConfirmation(row: Record<string, unknown>): AgencyConfirmationRow {
  return {
    id: String(row.id),
    kind: String(row.kind),
    status: String(row.status),
    workerName: (row.worker_name as string | null) ?? null,
    credential: (row.credential as string | null) ?? null,
    date: isoDate(row.shift_date),
    shift: (row.shift as string | null) ?? null,
    unit: (row.unit as string | null) ?? null,
    agencyName: (row.agency_name as string | null) ?? null,
    confidence: row.confidence == null ? null : Number(row.confidence),
    matchedNeed: Boolean(row.matched_need),
    matchedAssignmentId: (row.matched_assignment_id as string | null) ?? null,
    timeLabel: (row.time_label as string | null) ?? null,
    createdAt: new Date(String(row.created_at)).toISOString(),
  }
}

export async function loadAgencySyncStatus(
  facilityId: string,
  userId: string,
  facilityName: string,
): Promise<AgencySyncStatus> {
  const flags = await withBypass((client) => subscriptionFlags(client, facilityId))
  let address: string | null = null
  if (flags.enabled) address = await ensureInboundAddress(facilityId, facilityName)
  return withTenant(facilityId, userId, async (client) => {
    const pending = await client.query(
      `SELECT * FROM agency_confirmations WHERE facility_id = $1 AND status = 'pending' ORDER BY created_at DESC`,
      [facilityId],
    )
    const log = await client.query(
      `SELECT id, outcome, detail, subject, parse_type, created_at
       FROM agency_inbound_log WHERE facility_id = $1 ORDER BY created_at DESC LIMIT 30`,
      [facilityId],
    )
    return {
      enabled: flags.enabled,
      trial: flags.trial && !flags.paid,
      address,
      pending: pending.rows.map((row) => mapConfirmation(row)),
      log: log.rows.map((row) => ({
        id: String(row.id),
        at: new Date(String(row.created_at)).toISOString(),
        outcome: String(row.outcome),
        detail: (row.detail as string | null) ?? null,
        subject: (row.subject as string | null) ?? null,
        parseType: (row.parse_type as string | null) ?? null,
      })),
    }
  })
}

async function loadAssignments(client: DbClient, facilityId: string): Promise<MatchAssignment[]> {
  const result = await client.query(
    `SELECT id, name, role, zone, shift, date, length, kind, called_off, ncns, canceled, pto, hours, agency_name
     FROM assignments WHERE facility_id = $1`,
    [facilityId],
  )
  return result.rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    role: String(row.role),
    zone: String(row.zone),
    shift: String(row.shift),
    date: isoDate(row.date) || '',
    length: Number(row.length) === 0.5 ? 0.5 : 1,
    kind: String(row.kind),
    calledOff: Boolean(row.called_off),
    ncns: Boolean(row.ncns),
    canceled: Boolean(row.canceled),
    pto: Boolean(row.pto),
    hours: row.hours == null ? null : Number(row.hours),
    agencyName: (row.agency_name as string | null) ?? null,
  }))
}

async function writeLog(
  client: DbClient,
  input: {
    id: string
    facilityId: string
    emailId?: string | null
    recipient: string
    sender?: string | null
    subject?: string | null
    parseType?: string | null
    outcome: string
    detail?: string | null
    confirmationId?: string | null
  },
) {
  await client.query(
    `INSERT INTO agency_inbound_log (
       id, facility_id, resend_email_id, recipient, sender, subject, parse_type, outcome, detail, confirmation_id
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     ON CONFLICT DO NOTHING`,
    [
      input.id,
      input.facilityId,
      input.emailId ?? null,
      input.recipient,
      input.sender ?? null,
      input.subject ? stripResidentInfo(input.subject).slice(0, 180) : null,
      input.parseType ?? null,
      input.outcome,
      input.detail ?? null,
      input.confirmationId ?? null,
    ],
  )
}

export async function lookupFacilityByRecipient(recipients: string[]): Promise<{
  facilityId: string
  facilityName: string
  address: string
} | null> {
  const normalized = recipients.map(extractEmailAddress).filter((item) => item.endsWith(`@${inboundDomain()}`))
  if (!normalized.length) return null
  return withBypass(async (client) => {
    const result = await client.query(
      `SELECT a.facility_id, a.address, f.name
       FROM agency_inbound_addresses a
       JOIN facilities f ON f.id = a.facility_id
       WHERE a.active = true AND lower(a.address) = ANY($1::text[])
       LIMIT 1`,
      [normalized],
    )
    const row = result.rows[0]
    if (!row) return null
    return { facilityId: String(row.facility_id), facilityName: String(row.name), address: String(row.address) }
  })
}

export async function processReceivedEmail(event: {
  emailId: string
  from?: string
  to?: string[]
  subject?: string
}): Promise<{ outcome: string; facilityId?: string }> {
  const recipients = event.to ?? []
  const routed = await lookupFacilityByRecipient(recipients)
  if (!routed) {
    console.log(`[agency-inbound] ignored unknown recipient email=${event.emailId}`)
    return { outcome: 'unknown_address' }
  }

  const enabled = await facilityHasAssistant(routed.facilityId)
  if (!enabled) {
    console.log(`[agency-inbound] skipped add-on off facility=${routed.facilityId} email=${event.emailId}`)
    return { outcome: 'addon_required', facilityId: routed.facilityId }
  }

  const existing = await withBypass(async (client) => {
    const result = await client.query(
      `SELECT id FROM agency_inbound_log WHERE facility_id = $1 AND resend_email_id = $2`,
      [routed.facilityId, event.emailId],
    )
    return result.rows[0]
  })
  if (existing) return { outcome: 'duplicate', facilityId: routed.facilityId }

  let content
  try {
    content = await getReceivingClient().getEmail(event.emailId)
  } catch (error) {
    console.log(`[agency-inbound] fetch failed facility=${routed.facilityId} email=${event.emailId}`)
    await withBypass((client) =>
      writeLog(client, {
        id: `log-${routed.facilityId}-${event.emailId}`,
        facilityId: routed.facilityId,
        emailId: event.emailId,
        recipient: routed.address,
        sender: event.from ?? null,
        subject: event.subject ?? null,
        outcome: 'fetch_failed',
        detail: 'Could not retrieve the message body.',
      }),
    )
    throw error
  }

  const text = stripResidentInfo(content.text?.trim() || (content.html ? htmlToText(content.html) : ''))
  const parsed = await parseAgencyEmail({
    subject: content.subject || event.subject,
    text,
    html: content.html || undefined,
    from: content.from || event.from,
  })

  return withBypass(async (client) => {
    const assignments = await loadAssignments(client, routed.facilityId)
    const match = matchConfirmation(parsed, assignments)
    const logId = `log-${routed.facilityId}-${event.emailId}`
    let confirmationId: string | null = null
    let outcome = 'ignored'
    let detail = 'No schedule change. The message was not a confirmation or cancellation.'

    if (parsed.type === 'confirmation' || parsed.type === 'cancellation') {
      confirmationId = `agc-${routed.facilityId}-${event.emailId}`
      outcome = parsed.type === 'confirmation' ? 'pending_confirmation' : 'pending_cancellation'
      detail =
        parsed.type === 'confirmation'
          ? `Agency confirmation ready for review${match.matchedNeed ? '' : ' (no matching open NEED)'}.`
          : `Agency cancellation ready for review${match.matchedAssignmentId ? '' : ' (no matching agency assignment)'}.`
      await client.query(
        `INSERT INTO agency_confirmations (
           id, facility_id, inbound_log_id, kind, status, worker_name, credential, shift_date, shift, unit,
           agency_name, confidence, matched_need, matched_assignment_id, time_label, parsed
         ) VALUES ($1,$2,$3,$4,'pending',$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         ON CONFLICT (id) DO NOTHING`,
        [
          confirmationId,
          routed.facilityId,
          logId,
          parsed.type,
          parsed.workerName,
          parsed.credential,
          parsed.date,
          parsed.shift,
          match.zone,
          parsed.agencyName,
          parsed.confidence,
          match.matchedNeed,
          match.matchedAssignmentId,
          parsed.timeLabel,
          {
            type: parsed.type,
            workerName: parsed.workerName,
            credential: parsed.credential,
            date: parsed.date,
            shift: parsed.shift,
            unit: match.zone,
            agencyName: parsed.agencyName,
            confidence: parsed.confidence,
            source: parsed.source,
          },
        ],
      )
    }

    await writeLog(client, {
      id: logId,
      facilityId: routed.facilityId,
      emailId: event.emailId,
      recipient: routed.address,
      sender: content.from || event.from || null,
      subject: content.subject || event.subject || null,
      parseType: parsed.type,
      outcome,
      detail,
      confirmationId,
    })
    console.log(`[agency-inbound] facility=${routed.facilityId} email=${event.emailId} outcome=${outcome}`)
    return { outcome, facilityId: routed.facilityId }
  })
}

export async function decideConfirmation(input: {
  facilityId: string
  userId: string
  confirmationId: string
  action: 'approve' | 'dismiss'
  edits?: Partial<ParsedAgencyEmail> & { unit?: string | null; date?: string | null; shift?: string | null }
}): Promise<{ confirmation: AgencyConfirmationRow; assignmentId?: string | null; reopenedNeed: boolean }> {
  return withTenant(input.facilityId, input.userId, async (client) => {
    const current = await client.query(`SELECT * FROM agency_confirmations WHERE facility_id = $1 AND id = $2`, [
      input.facilityId,
      input.confirmationId,
    ])
    const row = current.rows[0]
    if (!row) throw Object.assign(new Error('Confirmation not found.'), { status: 404 })
    if (row.status !== 'pending') throw Object.assign(new Error('That confirmation was already reviewed.'), { status: 409 })

    if (input.action === 'dismiss') {
      const updated = await client.query(
        `UPDATE agency_confirmations SET status = 'dismissed', decided_at = now(), decided_by = $3
         WHERE facility_id = $1 AND id = $2 RETURNING *`,
        [input.facilityId, input.confirmationId, input.userId],
      )
      await writeLog(client, {
        id: `log-dismiss-${input.confirmationId}-${Date.now()}`,
        facilityId: input.facilityId,
        recipient: '',
        outcome: 'dismissed',
        detail: 'Scheduler dismissed the agency suggestion. The schedule was not changed.',
        confirmationId: input.confirmationId,
      })
      return { confirmation: mapConfirmation(updated.rows[0]), reopenedNeed: false }
    }

    const workerName = String(input.edits?.workerName || row.worker_name || '').trim()
    const credential = String(input.edits?.credential || row.credential || '')
    const date = String(input.edits?.date || isoDate(row.shift_date) || '')
    const shift = String(input.edits?.shift || row.shift || '')
    const unit = String(input.edits?.unit || row.unit || (credential === 'RN' ? 'House' : '1st Floor'))
    if (!workerName || !['RN', 'LPN', 'CNA'].includes(credential) || !date || !['1', '2', '3'].includes(shift)) {
      throw Object.assign(new Error('Name, credential, date, and shift are required before approving.'), { status: 400 })
    }

    let assignmentId: string | null = null
    let reopenedNeed = false
    if (row.kind === 'cancellation') {
      const assignments = await loadAssignments(client, input.facilityId)
      const match = matchConfirmation(
        {
          type: 'cancellation',
          workerName,
          credential: credential as 'RN' | 'LPN' | 'CNA',
          date,
          shift: shift as '1' | '2' | '3',
          unit,
        },
        assignments,
      )
      assignmentId = match.matchedAssignmentId || row.matched_assignment_id
      if (!assignmentId) {
        throw Object.assign(new Error('No matching agency assignment was found to cancel.'), { status: 409 })
      }
      reopenedNeed = wouldDropBelowMinimum(assignments, assignmentId)
      await client.query(`UPDATE assignments SET canceled = true WHERE facility_id = $1 AND id = $2`, [
        input.facilityId,
        assignmentId,
      ])
    } else {
      assignmentId = `asg-agency-${Date.now()}`
      const assignment = assignmentFromConfirmation({
        id: assignmentId,
        workerName,
        credential: credential as 'RN' | 'LPN' | 'CNA',
        date,
        shift: shift as '1' | '2' | '3',
        unit,
        agencyName: (input.edits?.agencyName as string | undefined) || row.agency_name,
        window: row.shift_window,
      })
      await client.query(
        `INSERT INTO assignments (
           id, facility_id, name, role, zone, shift, date, length, kind, called_off, ncns, canceled, pto, tag, hours, agency_name, shift_window
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'agency',false,false,false,false,'Agency',$9,$10,$11)`,
        [
          assignment.id,
          input.facilityId,
          assignment.name,
          assignment.role,
          assignment.zone,
          assignment.shift,
          assignment.date,
          assignment.length,
          assignment.hours,
          assignment.agencyName,
          assignment.window ?? 'full',
        ],
      )
    }

    const updated = await client.query(
      `UPDATE agency_confirmations SET
         status = 'approved',
         worker_name = $3,
         credential = $4,
         shift_date = $5,
         shift = $6,
         unit = $7,
         matched_assignment_id = $8,
         decided_at = now(),
         decided_by = $9
       WHERE facility_id = $1 AND id = $2 RETURNING *`,
      [input.facilityId, input.confirmationId, workerName, credential, date, shift, unit, assignmentId, input.userId],
    )
    await writeLog(client, {
      id: `log-approve-${input.confirmationId}-${Date.now()}`,
      facilityId: input.facilityId,
      recipient: '',
      outcome: row.kind === 'cancellation' ? 'cancellation_approved' : 'confirmation_approved',
      detail:
        row.kind === 'cancellation'
          ? `${workerName} marked canceled.${reopenedNeed ? ' NEED reopened because coverage fell below minimum.' : ''}`
          : `${workerName} added to the schedule as agency coverage.`,
      confirmationId: input.confirmationId,
    })
    return { confirmation: mapConfirmation(updated.rows[0]), assignmentId, reopenedNeed }
  })
}

export async function rememberWebhookEvent(id: string, type: string): Promise<boolean> {
  return withBypass(async (client) => {
    const result = await client.query(
      `INSERT INTO resend_webhook_events (id, type) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING id`,
      [id, type],
    )
    return Boolean(result.rowCount)
  })
}
