import { hashPassword } from './crypto.js'
import { withBypass } from './db.js'
import { generateAdminJoinCode, generateAgencyJoinCode, generateStaffJoinCode } from './codes.js'

async function seedBuilding(
  ownerEmail: string,
  ownerName: string,
  password: string,
  facilityName: string,
  staffName: string,
) {
  const passwordHash = await hashPassword(password)
  return withBypass(async (client) => {
    const user = await client.query(
      `INSERT INTO users (email, password_hash, name) VALUES ($1,$2,$3)
       ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [ownerEmail, passwordHash, ownerName],
    )
    const userId = user.rows[0].id as string
    const facility = await client.query(
      `INSERT INTO facilities (name, state_code, rules_mode, beds, billing_status, calendar_month)
       VALUES ($1,'PA','pa',96,'founding','2026-12') RETURNING id`,
      [facilityName],
    )
    const facilityId = facility.rows[0].id as string
    await client.query(`INSERT INTO facility_units (facility_id, name, sort_order) VALUES ($1,'1st Floor',0),($1,'2nd Floor',1)`, [
      facilityId,
    ])
    await client.query(`INSERT INTO facility_memberships (user_id, facility_id, role) VALUES ($1,$2,'owner_admin')`, [
      userId,
      facilityId,
    ])
    await client.query(`INSERT INTO subscriptions (facility_id, status, plan) VALUES ($1,'founding','founding')`, [facilityId])
    await client.query(
      `INSERT INTO invite_codes (facility_id, audience, code) VALUES ($1,'staff',$2),($1,'agency',$3),($1,'admin',$4)`,
      [facilityId, generateStaffJoinCode(), generateAgencyJoinCode(), generateAdminJoinCode()],
    )
    await client.query(`INSERT INTO census_days (facility_id, date, census_count) VALUES ($1,'2026-12-25',84)`, [facilityId])
    await client.query(
      `INSERT INTO assignments (id, facility_id, name, role, zone, shift, date, length, kind, called_off)
       VALUES
         ($1,$2,$3,'RN','House','1','2026-12-25',1,'regular',false),
         ($4,$2,$5,'LPN','1st Floor','1','2026-12-25',1,'regular',false),
         ($6,$2,$7,'CNA','1st Floor','1','2026-12-25',1,'regular',false)`,
      [
        `${facilityId}-rn`,
        facilityId,
        staffName,
        `${facilityId}-lpn`,
        `${staffName} LPN`,
        `${facilityId}-cna`,
        `${staffName} CNA`,
      ],
    )
    return { userId, facilityId, email: ownerEmail }
  })
}

async function main() {
  const a = await seedBuilding('owner.a@example.com', 'Avery Owner', 'password-a-1', 'Maple Ridge Care', 'Riley Hart')
  const b = await seedBuilding('owner.b@example.com', 'Blair Owner', 'password-b-1', 'Cedar Hall Nursing', 'Morgan Vale')
  console.log(JSON.stringify({ a, b }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
