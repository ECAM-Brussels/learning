import * as tables from '@learning/db/schema'
import { createTestDatabase } from '@learning/db/testing'
import * as web from '@solidjs/web'
import { afterAll, beforeEach, describe, expect, mock, test } from 'bun:test'

const database = await createTestDatabase()

let user: { email: string; name: string } | null = null

await mock.module('@learning/db', () => ({ db: database.db, tables }))
await mock.module('@solidjs/web', () => ({
  ...web,
  getRequestEvent: () => ({ locals: { user }, request: { signal: undefined } }),
}))
await mock.module('virtual:solid-env/server', () => ({ env: { ADMINS: [] } }))

const { getMyProgress } = await import('../src/exercise/progress.remote')
const { registerPageSources } = await import('../src/pageSources')

registerPageSources(
  {
    './routes/C/_layout.tsx': async () => '<Meta href={paths.C} title="C: Le cours">',
    './routes/C/limits.mdx': async () => "export default defineMeta({ title: 'Les limites' })\n",
    './routes/C/untitled.mdx': async () => '# Sans titre dans les métadonnées\n',
  },
  (file) => file.replace(/^\.\/routes/, '').replace(/\.mdx$/, ''),
)

const alice = { email: 'alice@student.ecam.be', name: 'Alice' }
const bob = { email: 'bob@student.ecam.be', name: 'Bob' }

type Row = Partial<typeof tables.steps.$inferInsert> & { url: string; created: Date }
const insert = (email: string, rows: Row[]) =>
  database.db.insert(tables.steps).values(
    rows.map((row) => ({
      userEmail: email,
      sequenceId: 'seq',
      data: {},
      state: {},
      ...row,
    })),
  )

const day = (n: number) => new Date(Date.UTC(2026, 11, n))

beforeEach(async () => {
  user = null
  await database.db.delete(tables.steps)
  await database.db.delete(tables.user)
  await database.db.insert(tables.user).values(
    [alice, bob].map((u) => ({
      id: u.email,
      ...u,
      emailVerified: true,
      createdAt: day(1),
      updatedAt: day(1),
    })),
  )
})

afterAll(() => database.close())

describe('getMyProgress', () => {
  test('gives null to a guest', async () => {
    expect(await getMyProgress()).toBeNull()
  })

  test("sums up each of the user's exercises, by page, the latest page first", async () => {
    await insert(alice.email, [
      // Failed, though its last step succeeded: a step failed on the way.
      { url: '/C/limits', created: day(2), submitted: true, correct: false },
      { url: '/C/limits', created: day(3), position: 1, submitted: true, correct: true },
      { url: '/C/limits', created: day(2), sequencePosition: 1, submitted: true, correct: true },
      { url: '/C/untitled', created: day(4), sequenceId: 'other' },
      // Erased by a new attempt: no longer counted.
      { url: '/C/gone', created: day(5), submitted: true, correct: false, deleted: true },
      { url: '/C/gone', created: day(1), submitted: true, correct: null },
    ])
    await insert(bob.email, [{ url: '/C/limits', created: day(6), submitted: true, correct: true }])
    user = alice

    const progress = await getMyProgress()

    expect(progress).toEqual([
      {
        url: '/C/untitled',
        course: 'C: Le cours',
        title: undefined,
        lastActive: day(4),
        exercises: [
          {
            sequenceId: 'other',
            sequencePosition: 0,
            correct: null,
            submitted: false,
            lastActive: day(4),
          },
        ],
      },
      {
        url: '/C/limits',
        course: 'C: Le cours',
        title: 'Les limites',
        lastActive: day(3),
        exercises: [
          {
            sequenceId: 'seq',
            sequencePosition: 0,
            correct: false,
            submitted: true,
            lastActive: day(3),
          },
          {
            sequenceId: 'seq',
            sequencePosition: 1,
            correct: true,
            submitted: true,
            lastActive: day(2),
          },
        ],
      },
      {
        url: '/C/gone',
        course: undefined,
        title: undefined,
        lastActive: day(1),
        exercises: [
          {
            sequenceId: 'seq',
            sequencePosition: 0,
            correct: null,
            submitted: true,
            lastActive: day(1),
          },
        ],
      },
    ])
  })
})
