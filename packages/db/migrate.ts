import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Pool } from 'pg'
import { siteRoleSql } from './siteRole'

// What `drizzle-kit migrate` does, without drizzle-kit: the deployment's image bundles this file alone (Dockerfile).
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 })
try {
  await migrate(drizzle({ client: pool }), {
    migrationsFolder: `${import.meta.dir}/drizzle`,
    migrationsSchema: 'drizzle',
    migrationsTable: '__drizzle_migrations',
  })
  console.log('Migrations applied')
  if (process.env.SITE_DATABASE_URL) {
    await pool.query(siteRoleSql(process.env.SITE_DATABASE_URL))
    console.log("The site's role is up to date")
  }
} finally {
  await pool.end()
}
