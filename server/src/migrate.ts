import { existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'
import { env } from './env.js'

const { Client } = pg

async function migrate() {
  if (!env.migrateDatabaseUrl) {
    throw new Error('MIGRATE_DATABASE_URL or DATABASE_URL is required to run migrations')
  }
  const client = new Client({
    connectionString: env.migrateDatabaseUrl,
    ssl: env.migrateDatabaseUrl.includes('render.com') ? { rejectUnauthorized: false } : undefined,
  })
  await client.connect()
  try {
    await client.query(`SELECT set_config('app.bypass_rls', 'on', false)`)
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `)
    const here = path.dirname(fileURLToPath(import.meta.url))
    const localDir = path.resolve(here, '../migrations')
    const compiledDir = path.resolve(here, '../../server/migrations')
    const dir = existsSync(localDir) ? localDir : compiledDir
    const files = (await readdir(dir)).filter((name) => name.endsWith('.sql')).sort()
    for (const file of files) {
      const applied = await client.query('SELECT 1 FROM schema_migrations WHERE id = $1', [file])
      if (applied.rowCount) continue
      const sql = await readFile(path.join(dir, file), 'utf8')
      await client.query('BEGIN')
      try {
        await client.query(`SELECT set_config('app.bypass_rls', 'on', true)`)
        await client.query(sql)
        await client.query('INSERT INTO schema_migrations (id) VALUES ($1) ON CONFLICT DO NOTHING', [file])
        await client.query('COMMIT')
        console.log(`applied ${file}`)
      } catch (error) {
        await client.query('ROLLBACK')
        throw error
      }
    }

    try {
      await client.query(`
        DO $$
        BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bse_app') THEN
            CREATE ROLE bse_app LOGIN PASSWORD 'bse_app_dev' NOSUPERUSER NOBYPASSRLS;
          END IF;
        END $$;
      `)
      const dbName = (await client.query('SELECT current_database() AS name')).rows[0].name as string
      await client.query(`GRANT CONNECT ON DATABASE "${dbName}" TO bse_app`)
      await client.query('GRANT USAGE ON SCHEMA public TO bse_app')
      await client.query('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO bse_app')
      await client.query('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO bse_app')
      await client.query('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO bse_app')
    } catch (error) {
      console.warn('Skipped creating local bse_app role; API will use DATABASE_URL as provided.', error)
    }
  } finally {
    await client.end()
  }
}

migrate().catch((error) => {
  console.error(error)
  process.exit(1)
})
