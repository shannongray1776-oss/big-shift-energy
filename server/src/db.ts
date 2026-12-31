import pg from 'pg'
import { env } from './env.js'

const { Pool } = pg

export const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl: env.databaseUrl.includes('render.com') ? { rejectUnauthorized: false } : undefined,
})

export type DbClient = pg.PoolClient

export async function withClient<T>(fn: (client: DbClient) => Promise<T>): Promise<T> {
  const client = await pool.connect()
  try {
    return await fn(client)
  } finally {
    client.release()
  }
}

export async function withBypass<T>(fn: (client: DbClient) => Promise<T>): Promise<T> {
  return withClient(async (client) => {
    await client.query('BEGIN')
    try {
      await client.query(`SELECT set_config('app.bypass_rls', 'on', true)`)
      const result = await fn(client)
      await client.query('COMMIT')
      return result
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    }
  })
}

export async function withTenant<T>(
  facilityId: string,
  userId: string,
  fn: (client: DbClient) => Promise<T>,
): Promise<T> {
  return withClient(async (client) => {
    await client.query('BEGIN')
    try {
      await client.query(`SELECT set_config('app.bypass_rls', 'off', true)`)
      await client.query(`SELECT set_config('app.facility_id', $1, true)`, [facilityId])
      await client.query(`SELECT set_config('app.user_id', $1, true)`, [userId])
      const result = await fn(client)
      await client.query('COMMIT')
      return result
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    }
  })
}

export async function withUser<T>(userId: string, fn: (client: DbClient) => Promise<T>): Promise<T> {
  return withClient(async (client) => {
    await client.query('BEGIN')
    try {
      await client.query(`SELECT set_config('app.bypass_rls', 'off', true)`)
      await client.query(`SELECT set_config('app.facility_id', '', true)`)
      await client.query(`SELECT set_config('app.user_id', $1, true)`, [userId])
      const result = await fn(client)
      await client.query('COMMIT')
      return result
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    }
  })
}
