import { generateAdminJoinCode, generateAgencyJoinCode, generateStaffJoinCode } from './codes.js'
import { hashPassword, normalizeEmail } from './crypto.js'
import { withBypass, type DbClient } from './db.js'

export const PLAY_DEMO_BUILDING = 'Sunrise Demo Care Center'

const STAFF: Array<{
  name: string
  role: 'RN' | 'LPN' | 'CNA'
  kind: 'regular' | 'agency'
  agencyName?: string
  email: string
}> = [
  { name: 'Mira Solenne', role: 'RN', kind: 'regular', email: 'mira.solenne@example.com' },
  { name: 'Calder Finch', role: 'RN', kind: 'regular', email: 'calder.finch@example.com' },
  { name: 'Opal Renner', role: 'RN', kind: 'agency', agencyName: 'Agency Partner North', email: 'opal.renner@example.com' },
  { name: 'Juniper Hale', role: 'LPN', kind: 'regular', email: 'juniper.hale@example.com' },
  { name: 'Ellis Marlow', role: 'LPN', kind: 'regular', email: 'ellis.marlow@example.com' },
  { name: 'Priya Linden', role: 'LPN', kind: 'regular', email: 'priya.linden@example.com' },
  { name: 'Rowan Keene', role: 'LPN', kind: 'agency', agencyName: 'Agency Partner South', email: 'rowan.keene@example.com' },
  { name: 'Soren Adler', role: 'LPN', kind: 'regular', email: 'soren.adler@example.com' },
  { name: 'Tamsin Cole', role: 'CNA', kind: 'regular', email: 'tamsin.cole@example.com' },
  { name: 'Bram Ellison', role: 'CNA', kind: 'regular', email: 'bram.ellison@example.com' },
  { name: 'Nola Ferris', role: 'CNA', kind: 'regular', email: 'nola.ferris@example.com' },
  { name: 'Ivo Hartwell', role: 'CNA', kind: 'regular', email: 'ivo.hartwell@example.com' },
  { name: 'Sable Quinn', role: 'CNA', kind: 'regular', email: 'sable.quinn@example.com' },
  { name: 'Pia Norwood', role: 'CNA', kind: 'regular', email: 'pia.norwood@example.com' },
  { name: 'Lumen Briggs', role: 'CNA', kind: 'regular', email: 'lumen.briggs@example.com' },
  { name: 'Edda Voss', role: 'CNA', kind: 'regular', email: 'edda.voss@example.com' },
  { name: 'Corin Hale', role: 'CNA', kind: 'agency', agencyName: 'Agency Partner North', email: 'corin.hale@example.com' },
  { name: 'Willa Dent', role: 'CNA', kind: 'agency', agencyName: 'Agency Partner South', email: 'willa.dent@example.com' },
  { name: 'Maren Ives', role: 'CNA', kind: 'regular', email: 'maren.ives@example.com' },
  { name: 'Oren Pell', role: 'CNA', kind: 'regular', email: 'oren.pell@example.com' },
]

export interface PlayReviewerSeedResult {
  skipped: boolean
  facilityId?: string
  staff: number
  assignments: number
  callOffs: number
  announcements: number
  chatMessages: number
  needsHint: number
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return isoDate(date)
}

function mondayOfWeek(iso: string): string {
  const date = new Date(`${iso}T12:00:00Z`)
  const weekday = date.getUTCDay()
  const offset = weekday === 0 ? -6 : 1 - weekday
  date.setUTCDate(date.getUTCDate() + offset)
  return isoDate(date)
}

export function playReviewerWindow(today = isoDate(new Date())): string[] {
  const start = mondayOfWeek(today)
  return Array.from({ length: 14 }, (_, index) => addDays(start, index))
}

function staffByRole(role: 'RN' | 'LPN' | 'CNA') {
  return STAFF.filter((person) => person.role === role)
}

async function ensureFacility(client: DbClient): Promise<string> {
  const existing = await client.query(`SELECT id FROM facilities WHERE name = $1 ORDER BY created_at LIMIT 1`, [
    PLAY_DEMO_BUILDING,
  ])
  if (existing.rows[0]?.id) {
    const facilityId = existing.rows[0].id as string
    await client.query(
      `UPDATE facilities
       SET state_code = 'PA', rules_mode = 'pa', beds = 90, billing_status = 'active', calendar_month = $2
       WHERE id = $1`,
      [facilityId, isoDate(new Date()).slice(0, 7)],
    )
    return facilityId
  }
  const created = await client.query(
    `INSERT INTO facilities (name, state_code, rules_mode, beds, billing_status, calendar_month)
     VALUES ($1,'PA','pa',90,'active',$2)
     RETURNING id`,
    [PLAY_DEMO_BUILDING, isoDate(new Date()).slice(0, 7)],
  )
  return created.rows[0].id as string
}

async function ensureUnitsAndCodes(client: DbClient, facilityId: string) {
  await client.query(
    `INSERT INTO facility_units (facility_id, name, sort_order)
     VALUES ($1,'1st Floor',0),($1,'2nd Floor',1)
     ON CONFLICT (facility_id, name) DO NOTHING`,
    [facilityId],
  )
  const codes = await client.query(`SELECT audience FROM invite_codes WHERE facility_id = $1`, [facilityId])
  const have = new Set(codes.rows.map((row) => row.audience as string))
  const needed: Array<['staff' | 'agency' | 'admin', string]> = [
    ['staff', generateStaffJoinCode()],
    ['agency', generateAgencyJoinCode()],
    ['admin', generateAdminJoinCode()],
  ]
  for (const [audience, code] of needed) {
    if (have.has(audience)) continue
    await client.query(`INSERT INTO invite_codes (facility_id, audience, code) VALUES ($1,$2,$3)`, [
      facilityId,
      audience,
      code,
    ])
  }
}

async function ensureSubscription(client: DbClient, facilityId: string) {
  await client.query(
    `INSERT INTO subscriptions (facility_id, status, plan, billing_interval)
     VALUES ($1,'active','standard','month')
     ON CONFLICT (facility_id) DO UPDATE
       SET status = 'active', plan = 'standard', updated_at = now()`,
    [facilityId],
  )
}

async function ensureReviewer(client: DbClient, facilityId: string, email: string, password: string) {
  const passwordHash = await hashPassword(password)
  const user = await client.query(
    `INSERT INTO users (email, password_hash, name)
     VALUES ($1,$2,'Play Reviewer')
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, name = 'Play Reviewer'
     RETURNING id`,
    [email, passwordHash],
  )
  const userId = user.rows[0].id as string
  await client.query(`DELETE FROM facility_memberships WHERE user_id = $1 AND facility_id <> $2`, [userId, facilityId])
  await client.query(
    `INSERT INTO facility_memberships (user_id, facility_id, role, staff_role)
     VALUES ($1,$2,'owner_admin','RN')
     ON CONFLICT (user_id, facility_id) DO UPDATE SET role = 'owner_admin', staff_role = 'RN'`,
    [userId, facilityId],
  )
  return userId
}

async function ensureStaff(client: DbClient, facilityId: string) {
  for (const person of STAFF) {
    const existing = await client.query(`SELECT id FROM staff WHERE facility_id = $1 AND email = $2`, [
      facilityId,
      person.email,
    ])
    if (existing.rows[0]?.id) {
      await client.query(
        `UPDATE staff
         SET name = $3, role = $4, kind = $5, email_alerts_enabled = false, active = true
         WHERE id = $1 AND facility_id = $2`,
        [existing.rows[0].id, facilityId, person.name, person.role, person.kind],
      )
    } else {
      await client.query(
        `INSERT INTO staff (facility_id, name, role, kind, email, email_alerts_enabled, active)
         VALUES ($1,$2,$3,$4,$5,false,true)`,
        [facilityId, person.name, person.role, person.kind, person.email],
      )
    }
  }
  await client.query(`DELETE FROM staff WHERE facility_id = $1 AND (email IS NULL OR email <> ALL($2::text[]))`, [
    facilityId,
    STAFF.map((person) => person.email),
  ])
}

function assignmentId(facilityId: string, date: string, shift: string, slot: string) {
  return `play-${facilityId}-${date}-${shift}-${slot}`
}

async function refreshSchedule(client: DbClient, facilityId: string, dates: string[]) {
  await client.query(`DELETE FROM call_offs WHERE facility_id = $1`, [facilityId])
  await client.query(`DELETE FROM assignments WHERE facility_id = $1`, [facilityId])
  await client.query(`DELETE FROM census_days WHERE facility_id = $1`, [facilityId])

  const rns = staffByRole('RN')
  const lpns = staffByRole('LPN')
  const cnas = staffByRole('CNA')
  let assignments = 0
  const today = isoDate(new Date())

  for (const date of dates) {
    await client.query(`INSERT INTO census_days (facility_id, date, census_count) VALUES ($1,$2,84)`, [facilityId, date])
    for (const shift of ['1', '2', '3'] as const) {
      const shortToday = date === today && shift === '1'
      const rows: Array<{
        slot: string
        name: string
        role: 'RN' | 'LPN' | 'CNA'
        zone: string
        kind: 'regular' | 'agency'
        agencyName?: string
        calledOff?: boolean
        canceled?: boolean
      }> = [
        { slot: 'rn', ...pick(rns, shift === '3' ? 2 : 0), zone: 'House' },
        { slot: 'lpn-1a', ...pick(lpns, 0), zone: '1st Floor' },
        { slot: 'lpn-2a', ...pick(lpns, 2), zone: '2nd Floor' },
      ]
      if (shift !== '3') {
        rows.push(
          { slot: 'lpn-1b', ...pick(lpns, 1), zone: '1st Floor' },
          { slot: 'lpn-2b', ...pick(lpns, 3), zone: '2nd Floor' },
        )
      } else {
        rows.push({ slot: 'lpn-night', ...pick(lpns, 4), zone: '1st Floor' })
      }
      const cnaCount = shift === '3' ? 4 : 8
      for (let index = 0; index < cnaCount; index += 1) {
        if (shortToday && index === 7) continue
        rows.push({
          slot: `cna-${index}`,
          ...pick(cnas, index),
          zone: index < cnaCount / 2 ? '1st Floor' : '2nd Floor',
        })
      }
      if (shortToday) {
        rows.push({ slot: 'calloff', ...pick(cnas, 1), zone: '1st Floor', calledOff: true })
        rows.push({ slot: 'canceled', ...pick(lpns, 1), zone: '2nd Floor', canceled: true })
      }
      for (const row of rows) {
        await client.query(
          `INSERT INTO assignments (
             id, facility_id, name, role, zone, shift, date, length, kind, called_off, canceled, agency_name, tag
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,1,$8,$9,$10,$11,$12)`,
          [
            assignmentId(facilityId, date, shift, row.slot),
            facilityId,
            row.name,
            row.role,
            row.zone,
            shift,
            date,
            row.kind,
            Boolean(row.calledOff),
            Boolean(row.canceled),
            row.agencyName ?? null,
            row.kind === 'agency' ? 'Agency' : null,
          ],
        )
        assignments += 1
      }
    }
  }

  const callOffPerson = cnas[1]
  await client.query(
    `INSERT INTO call_offs (id, facility_id, name, role, date, shift, zone, source, kind)
     VALUES ($1,$2,$3,'CNA',$4,'1','1st Floor','call-off','regular')`,
    [`play-${facilityId}-calloff`, facilityId, callOffPerson.name, today],
  )

  return { assignments, callOffs: 1, needsHint: 2 }
}

function pick(
  people: Array<{ name: string; role: 'RN' | 'LPN' | 'CNA'; kind: 'regular' | 'agency'; agencyName?: string }>,
  index: number,
) {
  const person = people[index % people.length]
  return { name: person.name, role: person.role, kind: person.kind, agencyName: person.agencyName }
}

async function ensureAnnouncementsAndChat(client: DbClient, facilityId: string) {
  const announcements = [
    {
      id: `play-${facilityId}-ann-1`,
      title: 'Morning staffing huddle',
      body: 'Sunrise Demo Care Center starts the day with census 84. Review open coverage before the floor meeting.',
    },
    {
      id: `play-${facilityId}-ann-2`,
      title: 'Weekend coverage note',
      body: 'A 1st Floor CNA called off today. Fill the open NEED from the Daily Schedule if the minimum is short.',
    },
  ]
  for (const item of announcements) {
    await client.query(
      `INSERT INTO announcements (id, facility_id, title, body, pinned, priority)
       VALUES ($1,$2,$3,$4,false,'normal')
       ON CONFLICT (facility_id, id) DO UPDATE SET title = EXCLUDED.title, body = EXCLUDED.body`,
      [item.id, facilityId, item.title, item.body],
    )
  }

  const messages = [
    {
      id: `play-${facilityId}-chat-1`,
      body: 'Demo note: 2nd Floor day shift is one CNA short. Please check the open NEED before posting agency coverage.',
    },
    {
      id: `play-${facilityId}-chat-2`,
      body: 'Census is holding at 84. No resident details are stored in this demo building.',
    },
  ]
  for (const item of messages) {
    await client.query(
      `INSERT INTO chat_messages (id, facility_id, thread_id, channel, persona, sender, body)
       VALUES ($1,$2,'building','team','adon',$3::jsonb,$4)
       ON CONFLICT (facility_id, id) DO UPDATE SET body = EXCLUDED.body`,
      [item.id, facilityId, JSON.stringify({ name: 'Play Reviewer', role: 'Admin' }), item.body],
    )
  }
}

export async function ensurePlayReviewerSeed(
  email = process.env.PLAY_REVIEWER_EMAIL || '',
  password = process.env.PLAY_REVIEWER_PASSWORD || '',
): Promise<PlayReviewerSeedResult> {
  const normalized = normalizeEmail(email)
  if (!normalized || !password) {
    return { skipped: true, staff: 0, assignments: 0, callOffs: 0, announcements: 0, chatMessages: 0, needsHint: 0 }
  }

  const dates = playReviewerWindow()
  const result = await withBypass(async (client) => {
    const facilityId = await ensureFacility(client)
    await ensureUnitsAndCodes(client, facilityId)
    await ensureSubscription(client, facilityId)
    await ensureReviewer(client, facilityId, normalized, password)
    await ensureStaff(client, facilityId)
    const schedule = await refreshSchedule(client, facilityId, dates)
    await ensureAnnouncementsAndChat(client, facilityId)
    const staff = await client.query(`SELECT COUNT(*)::int AS count FROM staff WHERE facility_id = $1`, [facilityId])
    const announcements = await client.query(`SELECT COUNT(*)::int AS count FROM announcements WHERE facility_id = $1`, [
      facilityId,
    ])
    const chat = await client.query(`SELECT COUNT(*)::int AS count FROM chat_messages WHERE facility_id = $1`, [facilityId])
    return {
      skipped: false,
      facilityId,
      staff: staff.rows[0].count as number,
      assignments: schedule.assignments,
      callOffs: schedule.callOffs,
      announcements: announcements.rows[0].count as number,
      chatMessages: chat.rows[0].count as number,
      needsHint: schedule.needsHint,
    }
  })

  console.log(
    `Play reviewer seed: ensured staff=${result.staff} assignments=${result.assignments} callOffs=${result.callOffs} announcements=${result.announcements} chat=${result.chatMessages}`,
  )
  return result
}
