import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Pool } from 'pg'

// What `drizzle-kit migrate` does, without drizzle-kit: the deployment's image bundles this file alone (Dockerfile).
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 })
try {
  await migrate(drizzle({ client: pool }), {
    migrationsFolder: `${import.meta.dir}/drizzle`,
    migrationsSchema: 'drizzle',
    migrationsTable: '__drizzle_migrations',
  })
  console.log('Migrations applied')
} finally {
  await pool.end()
}
