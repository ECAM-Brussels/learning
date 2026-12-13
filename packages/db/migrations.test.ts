import { PGlite } from '@electric-sql/pglite'
import { describe, expect, setDefaultTimeout, test } from 'bun:test'
import { pushSchema } from 'drizzle-kit/api-postgres'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { schema } from './relations'
import { migrationsFolder } from './testing'

// Each test starts a database and diffs it with drizzle-kit, which takes 3 to 6 seconds in CI.
setDefaultTimeout(30_000)

const [baseline, stepSkill] = readMigrationFiles({ migrationsFolder })

/** Migrates a database, which `statements` may have created without migrations, as `drizzle-kit push` did. */
async function migrated(...statements: string[]) {
  const client = new PGlite()
  for (const statement of statements) await client.exec(statement)
  const db = drizzle({ client })
  await migrate(db, { migrationsFolder })
  return { client, db }
}

/** What `schema.ts` has and the database doesn't, or the reverse. */
async function missing({ db }: Awaited<ReturnType<typeof migrated>>) {
  const { sqlStatements } = await pushSchema(schema, db)
  return sqlStatements
}

const answer = `
  insert into "user" (id, name, email) values ('a', 'Alice', 'alice@example.com');
  insert into steps (user_email, url, sequence_id, data, state, submitted, correct)
    values ('alice@example.com', '/S', 'sum', '{"a": 1}', '{"answer": 2}', true, true);
`

// When the first fails, schema.ts was changed without a migration: run `bun run db:generate`.
describe('the migrations lead to schema.ts', () => {
  test('from an empty database', async () => {
    expect(await missing(await migrated())).toEqual([])
  })

  test('from a database pushed before them, whose answers are kept', async () => {
    const database = await migrated(...baseline!.sql, answer, `update steps set name = 'Sum'`)
    expect(await missing(database)).toEqual([])
    const { rows } = await database.client.query(
      'select url, name, data, state, correct, skill from steps',
    )
    expect(rows).toEqual([
      { url: '/S', name: 'Sum', data: { a: 1 }, state: { answer: 2 }, correct: true, skill: null },
    ])
  })

  test('from a database that already has skill and lost name, whose skills are kept', async () => {
    const skill = `update steps set skill = 'algebra/expanding'`
    const database = await migrated(
      ...baseline!.sql,
      ...stepSkill!.sql,
      answer,
      skill,
      'alter table steps drop name',
    )
    expect(await missing(database)).toEqual([])
    const { rows } = await database.client.query('select skill from steps')
    expect(rows).toEqual([{ skill: 'algebra/expanding' }])
  })
})
