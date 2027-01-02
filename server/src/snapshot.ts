import type { DbClient } from './db.js'

export type MembershipRole = 'owner_admin' | 'scheduler' | 'staff' | 'agency'

export interface FacilityRecord {
  id: string
  name: string
  state_code: string
  rules_mode: 'pa' | 'custom'
  beds: number
  billing_status: string
  custom_minimums: Record<string, unknown>
  calendar_month: string | null
  schedule_label: string | null
}

const DEFAULT_BUFFERS = {
  '1': { enabled: true, lpn: 1, cna: 2 },
  '2': { enabled: true, lpn: 1, cna: 2 },
  '3': { enabled: true, lpn: 1, cna: 2 },
}

function isoDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return String(value).slice(0, 10)
}

export async function loadFacility(client: DbClient, facilityId: string): Promise<FacilityRecord | null> {
  const result = await client.query(
    `SELECT id, name, state_code, rules_mode, beds, billing_status, custom_minimums, calendar_month, schedule_label
     FROM facilities WHERE id = $1`,
    [facilityId],
  )
  return (result.rows[0] as FacilityRecord | undefined) ?? null
}

export async function loadSnapshot(
  client: DbClient,
  facilityId: string,
  role: MembershipRole,
  view: 'staff' | 'supervisor' | 'admin' | 'agency' = role === 'owner_admin' ? 'admin' : role === 'scheduler' ? 'supervisor' : role === 'agency' ? 'agency' : 'staff',
) {
  const facility = await loadFacility(client, facilityId)
  if (!facility) return null

  const [
    assignments,
    callOffs,
    census,
    extraHours,
    pto,
    requests,
    urgent,
    posts,
    sync,
    buffers,
    announcements,
    chat,
    invites,
    units,
    emailLog,
    workspace,
  ] = await Promise.all([
    client.query(`SELECT * FROM assignments WHERE facility_id = $1 ORDER BY date, shift, name`, [facilityId]),
    client.query(`SELECT * FROM call_offs WHERE facility_id = $1`, [facilityId]),
    client.query(`SELECT date, census_count FROM census_days WHERE facility_id = $1`, [facilityId]),
    client.query(`SELECT * FROM extra_hours WHERE facility_id = $1`, [facilityId]),
    client.query(`SELECT * FROM pto_requests WHERE facility_id = $1`, [facilityId]),
    client.query(`SELECT payload FROM shift_requests WHERE facility_id = $1`, [facilityId]),
    client.query(`SELECT payload FROM urgent_needs WHERE facility_id = $1`, [facilityId]),
    client.query(`SELECT payload FROM agency_posts WHERE facility_id = $1`, [facilityId]),
    client.query(`SELECT payload FROM agency_sync_log WHERE facility_id = $1`, [facilityId]),
    client.query(`SELECT shift, payload FROM shift_buffers WHERE facility_id = $1`, [facilityId]),
    client.query(`SELECT * FROM announcements WHERE facility_id = $1 ORDER BY created_at DESC`, [facilityId]),
    client.query(`SELECT * FROM chat_messages WHERE facility_id = $1 ORDER BY created_at`, [facilityId]),
    client.query(`SELECT audience, code FROM invite_codes WHERE facility_id = $1`, [facilityId]),
    client.query(`SELECT id, name, sort_order FROM facility_units WHERE facility_id = $1 ORDER BY sort_order, name`, [
      facilityId,
    ]),
    client.query(`SELECT id, kind, payload, created_at FROM email_alert_log WHERE facility_id = $1 ORDER BY created_at DESC LIMIT 20`, [
      facilityId,
    ]),
    client.query(`SELECT payload FROM facility_workspace WHERE facility_id = $1`, [facilityId]),
  ])

  const censusByDate: Record<string, number> = {}
  for (const row of census.rows) censusByDate[isoDate(row.date)] = Number(row.census_count)

  const buffersByShift = { ...DEFAULT_BUFFERS }
  for (const row of buffers.rows) {
    buffersByShift[row.shift as '1' | '2' | '3'] = row.payload
  }

  const hidePto = role === 'agency' || view === 'agency'
  const adminView = role === 'owner_admin' && view === 'admin'
  const inviteCodes = { staff: '', agency: '', admin: '' }
  if (adminView) {
    for (const row of invites.rows) {
      if (row.audience === 'staff' || row.audience === 'agency' || row.audience === 'admin') {
        inviteCodes[row.audience as 'staff' | 'agency' | 'admin'] = row.code
      }
    }
  }

  return {
    facility: {
      id: facility.id,
      name: facility.name,
      state: facility.state_code,
      rulesMode: facility.rules_mode,
      beds: facility.beds,
      billingStatus: facility.billing_status,
      customMinimums: facility.custom_minimums,
      units: units.rows,
    },
    state: {
      assignments: assignments.rows.map((row) => ({
        id: row.id,
        name: row.name,
        role: row.role,
        zone: row.zone,
        shift: row.shift,
        date: isoDate(row.date),
        length: Number(row.length) === 0.5 ? 0.5 : 1,
        kind: row.kind,
        calledOff: row.called_off,
        ncns: row.ncns,
        canceled: row.canceled,
        pto: hidePto ? false : row.pto,
        ptoKind: hidePto ? undefined : row.pto_kind ?? undefined,
        window: row.shift_window ?? undefined,
        tag: row.tag ?? undefined,
        hours: row.hours == null ? undefined : Number(row.hours),
        agencyName: row.agency_name ?? undefined,
        customTag: row.custom_tag ?? undefined,
      })),
      callOffs: adminView ? callOffs.rows.map((row) => ({
        id: row.id,
        name: row.name,
        role: row.role,
        date: isoDate(row.date),
        shift: row.shift,
        zone: row.zone,
        source: row.source,
        kind: row.kind ?? undefined,
        reason: row.reason ?? undefined,
        hrNote: row.hr_note ?? undefined,
        agencyName: row.agency_name ?? undefined,
        hours: row.hours == null ? undefined : Number(row.hours),
      })) : [],
      censusByDate,
      extraHours: extraHours.rows.map((row) => ({
        id: row.id,
        date: isoDate(row.date),
        kind: row.kind,
        hours: Number(row.hours),
        note: row.note ?? undefined,
      })),
      calendarMonth: facility.calendar_month ?? undefined,
      scheduleLabel: facility.schedule_label ?? undefined,
      urgentNeeds: urgent.rows.map((row) => row.payload),
      agencyPosts: posts.rows.map((row) => row.payload),
      buffersByShift,
      syncLog: sync.rows.map((row) => row.payload),
      shiftRequests: requests.rows.map((row) => row.payload),
      ptoRequests: hidePto
        ? []
        : pto.rows.map((row) => ({
            id: row.id,
            kind: row.kind,
            status: row.status,
            staffName: row.staff_name,
            role: row.role,
            startDate: isoDate(row.start_date),
            endDate: isoDate(row.end_date),
            shift: row.shift,
            zone: row.zone,
            note: row.note,
            decisionNote: row.decision_note ?? '',
            staffId: row.staff_id ?? undefined,
            staffEmail: row.staff_email ?? undefined,
            adminSignature: row.admin_signature ?? undefined,
            adminSignerName: row.admin_signer_name ?? undefined,
            adminSignerTitle: row.admin_signer_title ?? undefined,
            adminSignedAt: row.admin_signed_at ?? undefined,
            adminSignatureVoid: Boolean(row.admin_signature_void),
            adminSignatureVoidReason: row.admin_signature_void_reason ?? undefined,
            employeeSignature: row.employee_signature ?? undefined,
            employeeSignedAt: row.employee_signed_at ?? undefined,
            signedEmailSentAt: row.signed_email_sent_at ?? undefined,
            signedEmailRecipient: row.signed_email_recipient ?? undefined,
            amendments: Array.isArray(row.amendments) ? row.amendments : [],
          })),
    },
    announcements: announcements.rows.map((row) => ({
      id: row.id,
      title: row.title,
      body: row.body,
      pinned: row.pinned,
      priority: row.priority ?? undefined,
      createdAt: new Date(row.created_at).toISOString(),
      emailAlertStatus: row.email_alert_status ?? undefined,
      attachments: Array.isArray(row.attachments) ? row.attachments : [],
    })),
    chat: chat.rows.map((row) => ({
      id: row.id,
      threadId: row.thread_id,
      channel: row.channel ?? undefined,
      persona: row.persona ?? undefined,
      sender: row.sender,
      body: row.body,
      createdAt: new Date(row.created_at).toISOString(),
      shiftTag: row.shift_tag ?? undefined,
      attachment: row.attachment ?? undefined,
    })),
    inviteCodes,
    emailLog: adminView ? emailLog.rows.map((row) => row.payload) : [],
    workspace: filterWorkspace(workspace.rows[0]?.payload ?? {}, adminView),
  }
}

function filterWorkspace(payload: Record<string, unknown>, adminView: boolean) {
  if (adminView) return payload
  const { history: _history, adminNotifications: _adminNotifications, previousAssignments: _previous, ...rest } = payload
  return rest
}

function assertNoResidentFields(value: unknown, path = 'body'): void {
  if (!value || typeof value !== 'object') return
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertNoResidentFields(item, `${path}[${index}]`))
    return
  }
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (/resident|patient|diagnos|mrn|health.?info/i.test(key)) {
      throw Object.assign(new Error(`Census and facility records cannot include resident fields (${path}.${key})`), {
        status: 400,
      })
    }
    assertNoResidentFields(nested, `${path}.${key}`)
  }
}

export async function saveSnapshot(
  client: DbClient,
  facilityId: string,
  role: MembershipRole,
  body: {
    state?: Record<string, unknown>
    announcements?: unknown[]
    chat?: unknown[]
    inviteCodes?: { staff?: string; agency?: string; admin?: string }
    emailLog?: unknown[]
    workspace?: Record<string, unknown>
  },
) {
  assertNoResidentFields(body)
  const state = (body.state ?? {}) as Record<string, unknown>
  const hidePto = role === 'agency'

  if (typeof state.calendarMonth === 'string' || state.calendarMonth === null) {
    await client.query(`UPDATE facilities SET calendar_month = $2 WHERE id = $1`, [
      facilityId,
      state.calendarMonth ?? null,
    ])
  }
  if (typeof state.scheduleLabel === 'string' || state.scheduleLabel === null) {
    await client.query(`UPDATE facilities SET schedule_label = $2 WHERE id = $1`, [
      facilityId,
      state.scheduleLabel ?? null,
    ])
  }

  if (Array.isArray(state.assignments)) {
    await client.query(`DELETE FROM assignments WHERE facility_id = $1`, [facilityId])
    for (const item of state.assignments as Record<string, unknown>[]) {
      await client.query(
        `INSERT INTO assignments (
           id, facility_id, name, role, zone, shift, date, length, kind,
           called_off, ncns, canceled, pto, pto_kind, shift_window, tag, hours, agency_name, custom_tag
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
        [
          String(item.id),
          facilityId,
          String(item.name ?? ''),
          String(item.role ?? 'CNA'),
          String(item.zone ?? '1st Floor'),
          String(item.shift ?? '1'),
          String(item.date),
          Number(item.length) === 0.5 ? 0.5 : 1,
          item.kind === 'agency' ? 'agency' : 'regular',
          Boolean(item.calledOff),
          Boolean(item.ncns),
          Boolean(item.canceled),
          hidePto ? false : Boolean(item.pto),
          hidePto ? null : (item.ptoKind ?? null),
          item.window ?? null,
          item.tag ?? null,
          item.hours ?? null,
          item.agencyName ?? null,
          item.customTag ?? null,
        ],
      )
    }
  }

  if (state.censusByDate && typeof state.censusByDate === 'object') {
    await client.query(`DELETE FROM census_days WHERE facility_id = $1`, [facilityId])
    for (const [date, count] of Object.entries(state.censusByDate as Record<string, unknown>)) {
      const censusCount = Number(count)
      if (!Number.isFinite(censusCount) || censusCount < 0) {
        throw Object.assign(new Error('Census must be a count'), { status: 400 })
      }
      await client.query(`INSERT INTO census_days (facility_id, date, census_count) VALUES ($1,$2,$3)`, [
        facilityId,
        date,
        Math.round(censusCount),
      ])
    }
  }

  if (Array.isArray(state.callOffs)) {
    await client.query(`DELETE FROM call_offs WHERE facility_id = $1`, [facilityId])
    for (const item of state.callOffs as Record<string, unknown>[]) {
      await client.query(
        `INSERT INTO call_offs (id, facility_id, name, role, date, shift, zone, source, kind, reason, hr_note, agency_name, hours)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [
          String(item.id),
          facilityId,
          String(item.name ?? ''),
          String(item.role ?? ''),
          String(item.date),
          String(item.shift ?? '1'),
          String(item.zone ?? ''),
          String(item.source ?? 'live'),
          item.kind ?? null,
          item.reason ?? null,
          item.hrNote ?? null,
          item.agencyName ?? null,
          item.hours ?? null,
        ],
      )
    }
  }

  if (Array.isArray(state.extraHours)) {
    await client.query(`DELETE FROM extra_hours WHERE facility_id = $1`, [facilityId])
    for (const item of state.extraHours as Record<string, unknown>[]) {
      await client.query(
        `INSERT INTO extra_hours (id, facility_id, date, kind, hours, note) VALUES ($1,$2,$3,$4,$5,$6)`,
        [String(item.id), facilityId, String(item.date), String(item.kind ?? 'regular'), Number(item.hours) || 0, item.note ?? null],
      )
    }
  }

  if (!hidePto && Array.isArray(state.ptoRequests)) {
    await client.query(`DELETE FROM pto_requests WHERE facility_id = $1`, [facilityId])
    for (const item of state.ptoRequests as Record<string, unknown>[]) {
      await client.query(
        `INSERT INTO pto_requests (
           id, facility_id, kind, status, staff_name, role, start_date, end_date, shift, zone, note, decision_note,
           staff_id, staff_email, admin_signature, admin_signer_name, admin_signer_title, admin_signed_at,
           admin_signature_void, admin_signature_void_reason, employee_signature, employee_signed_at,
           signed_email_sent_at, signed_email_recipient, amendments
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25::jsonb)`,
        [
          String(item.id),
          facilityId,
          String(item.kind ?? 'PTO'),
          String(item.status ?? 'pending'),
          String(item.staffName ?? ''),
          String(item.role ?? 'CNA'),
          String(item.startDate),
          String(item.endDate),
          String(item.shift ?? '1'),
          String(item.zone ?? '1st Floor'),
          String(item.note ?? ''),
          String(item.decisionNote ?? ''),
          item.staffId ? String(item.staffId) : null,
          item.staffEmail ? String(item.staffEmail) : null,
          item.adminSignature ? String(item.adminSignature) : null,
          item.adminSignerName ? String(item.adminSignerName) : null,
          item.adminSignerTitle ? String(item.adminSignerTitle) : null,
          item.adminSignedAt ? String(item.adminSignedAt) : null,
          Boolean(item.adminSignatureVoid),
          item.adminSignatureVoidReason ? String(item.adminSignatureVoidReason) : null,
          item.employeeSignature ? String(item.employeeSignature) : null,
          item.employeeSignedAt ? String(item.employeeSignedAt) : null,
          item.signedEmailSentAt ? String(item.signedEmailSentAt) : null,
          item.signedEmailRecipient ? String(item.signedEmailRecipient) : null,
          JSON.stringify(Array.isArray(item.amendments) ? item.amendments : []),
        ],
      )
    }
  }

  const jsonTables: Array<[string, unknown]> = [
    ['shift_requests', state.shiftRequests],
    ['urgent_needs', state.urgentNeeds],
    ['agency_posts', state.agencyPosts],
    ['agency_sync_log', state.syncLog],
  ]
  for (const [table, rows] of jsonTables) {
    if (!Array.isArray(rows)) continue
    await client.query(`DELETE FROM ${table} WHERE facility_id = $1`, [facilityId])
    for (const item of rows as Record<string, unknown>[]) {
      await client.query(`INSERT INTO ${table} (id, facility_id, payload) VALUES ($1,$2,$3)`, [
        String(item.id),
        facilityId,
        item,
      ])
    }
  }

  if (state.buffersByShift && typeof state.buffersByShift === 'object') {
    await client.query(`DELETE FROM shift_buffers WHERE facility_id = $1`, [facilityId])
    for (const [shift, payload] of Object.entries(state.buffersByShift as Record<string, unknown>)) {
      await client.query(`INSERT INTO shift_buffers (facility_id, shift, payload) VALUES ($1,$2,$3)`, [
        facilityId,
        shift,
        payload,
      ])
    }
  }

  if (Array.isArray(body.announcements)) {
    await client.query(`DELETE FROM announcements WHERE facility_id = $1`, [facilityId])
    for (const item of body.announcements as Record<string, unknown>[]) {
      await client.query(
        `INSERT INTO announcements (id, facility_id, title, body, pinned, priority, created_at, email_alert_status, attachments)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          String(item.id),
          facilityId,
          String(item.title ?? ''),
          String(item.body ?? ''),
          Boolean(item.pinned),
          item.priority ?? null,
          item.createdAt ?? new Date().toISOString(),
          item.emailAlertStatus ?? null,
          JSON.stringify(item.attachments ?? []),
        ],
      )
    }
  }

  if (Array.isArray(body.chat)) {
    await client.query(`DELETE FROM chat_messages WHERE facility_id = $1`, [facilityId])
    for (const item of body.chat as Record<string, unknown>[]) {
      await client.query(
        `INSERT INTO chat_messages (id, facility_id, thread_id, channel, persona, sender, body, created_at, shift_tag, attachment)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          String(item.id),
          facilityId,
          String(item.threadId ?? 'all-staffing'),
          item.channel ?? null,
          item.persona ?? null,
          item.sender ?? {},
          String(item.body ?? ''),
          item.createdAt ?? new Date().toISOString(),
          item.shiftTag ?? null,
          item.attachment ?? null,
        ],
      )
    }
  }

  if (body.inviteCodes && (role === 'owner_admin' || role === 'scheduler')) {
    const pairs: Array<['staff' | 'agency' | 'admin', string | undefined]> = [
      ['staff', body.inviteCodes.staff],
      ['agency', body.inviteCodes.agency],
      ['admin', body.inviteCodes.admin],
    ]
    for (const [audience, code] of pairs) {
      if (!code) continue
      await client.query(
        `INSERT INTO invite_codes (facility_id, audience, code)
         VALUES ($1,$2,$3)
         ON CONFLICT (facility_id, audience) DO UPDATE SET code = EXCLUDED.code`,
        [facilityId, audience, code.trim().toUpperCase()],
      )
    }
  }

  if (Array.isArray(body.emailLog)) {
    await client.query(`DELETE FROM email_alert_log WHERE facility_id = $1`, [facilityId])
    for (const item of body.emailLog.slice(0, 20) as Record<string, unknown>[]) {
      await client.query(`INSERT INTO email_alert_log (facility_id, kind, payload) VALUES ($1,$2,$3)`, [
        facilityId,
        String(item.kind ?? item.mode ?? 'alert'),
        item,
      ])
    }
  }

  if (body.workspace && typeof body.workspace === 'object') {
    await client.query(
      `INSERT INTO facility_workspace (facility_id, payload) VALUES ($1,$2)
       ON CONFLICT (facility_id) DO UPDATE SET payload = EXCLUDED.payload`,
      [facilityId, body.workspace],
    )
  }
}
