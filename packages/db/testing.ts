import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { relations } from './relations'
import { user } from './schema'

export const migrationsFolder = `${import.meta.dir}/drizzle`

/**
 * A Postgres database for tests, in memory, created by the migrations, as the real ones are.
 * It runs in the test process (PGlite), so tests need no database server, and can't reach a real one.
 */
export async function createTestDatabase() {
  const client = new PGlite()
  const db = drizzle({ client, relations })
  await migrate(db, { migrationsFolder })

  return {
    db,
    /** The database itself, e.g. to serve it to a process of its own. */
    client,
    /** Empties every table, e.g. before each test. */
    async clear() {
      const { rows } = await client.query<{ name: string }>(
        `select quote_ident(tablename) as name from pg_tables where schemaname = 'public'`,
      )
      await client.exec(`truncate ${rows.map((row) => row.name).join(', ')} cascade`)
    },
    /** Adds a user, whom answers must belong to. */
    async addUser(email: string, name = email.split('@')[0]!) {
      await db.insert(user).values({ id: email, email, name })
      return { id: email, email, name }
    },
    close: () => client.close(),
  }
}

export type TestDatabase = Awaited<ReturnType<typeof createTestDatabase>>
