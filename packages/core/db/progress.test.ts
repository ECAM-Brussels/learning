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

const { getMyProgress, getStudentProgress, getStudents } =
  await import('../src/exercise/progress.remote')
const { registerPages } = await import('../src/pages')

registerPages({
  '/C/limits': {
    title: 'Les limites',
    course: 'C: Le cours',
    sequences: [
      { id: 'seq', exercises: 2 },
      { id: 'bank', exercises: 1, generated: true },
      { id: 'exam', exercises: 1, release: '2999-01-01T00:00:00.000Z' },
    ],
  },
  '/C/untouched': {
    title: 'Pas commencé',
    course: 'C: Le cours',
    sequences: [{ id: 'one', exercises: 1 }],
  },
  '/C/later': {
    title: 'Plus tard',
    course: 'C: Le cours',
    release: '2999-01-01T00:00:00.000Z',
    sequences: [{ id: 'seq', exercises: 1 }],
  },
})

const alice = { email: 'alice@student.ecam.be', name: 'Alice' }
const bob = { email: 'bob@student.ecam.be', name: 'Bob' }
const teacher = { email: 'prof@ecam.be', name: 'Prof' }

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
    [alice, bob, teacher].map((u) => ({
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

  test("sums up each published exercise, the user's answers or not", async () => {
    await insert(alice.email, [
      // Failed, though its last step succeeded: a step failed on the way.
      { url: '/C/limits', created: day(2), submitted: true, correct: false },
      { url: '/C/limits', created: day(3), position: 1, submitted: true, correct: true },
      // A generated sequence goes as its last answer, not as the question it shows next.
      { url: '/C/limits', created: day(2), sequenceId: 'bank', submitted: true, correct: false },
      {
        url: '/C/limits',
        created: day(3),
        sequenceId: 'bank',
        sequencePosition: 1,
        submitted: true,
        correct: true,
      },
      { url: '/C/limits', created: day(4), sequenceId: 'bank', sequencePosition: 2 },
      // Removed from the page, beyond the sequence's end, or not yet open: left out.
      { url: '/C/limits', created: day(9), sequenceId: 'gone', submitted: true, correct: true },
      { url: '/C/limits', created: day(9), sequencePosition: 5, submitted: true, correct: true },
      { url: '/C/limits', created: day(9), sequenceId: 'exam', submitted: true, correct: true },
      { url: '/C/later', created: day(9), submitted: true, correct: true },
      // Erased by a new attempt.
      {
        url: '/C/limits',
        created: day(9),
        sequencePosition: 1,
        submitted: true,
        correct: false,
        deleted: true,
      },
    ])
    await insert(bob.email, [
      { url: '/C/limits', created: day(6), sequencePosition: 1, submitted: true, correct: true },
    ])
    user = alice

    expect(await getMyProgress()).toEqual([
      {
        url: '/C/limits',
        title: 'Les limites',
        course: 'C: Le cours',
        lastActive: day(4),
        exercises: [
          { sequenceId: 'seq', sequencePosition: 0, status: 'incorrect' },
          { sequenceId: 'seq', sequencePosition: 1, status: 'todo' },
          { sequenceId: 'bank', sequencePosition: 0, generated: true, status: 'correct' },
        ],
      },
      {
        url: '/C/untouched',
        title: 'Pas commencé',
        course: 'C: Le cours',
        lastActive: undefined,
        exercises: [{ sequenceId: 'one', sequencePosition: 0, status: 'todo' }],
      },
    ])
  })
})

describe('students', () => {
  test('are hidden from students and guests', async () => {
    await expect(getStudents()).rejects.toBeDefined()
    user = alice
    await expect(getStudents()).rejects.toBeDefined()
    await expect(getStudentProgress(bob.email)).rejects.toBeDefined()
  })

  test('are listed for teachers, most recently active first, without teachers', async () => {
    await insert(alice.email, [{ url: '/C/limits', created: day(2) }])
    await insert(bob.email, [{ url: '/C/limits', created: day(5) }])
    await insert(teacher.email, [{ url: '/C/limits', created: day(9) }])
    user = teacher
    expect(await getStudents()).toEqual([
      { id: bob.email, name: 'Bob', email: bob.email, lastActive: day(5) },
      { id: alice.email, name: 'Alice', email: alice.email, lastActive: day(2) },
    ])
  })

  test("show a student's progress to teachers, and no one else's", async () => {
    await insert(bob.email, [
      { url: '/C/limits', created: day(6), sequencePosition: 1, submitted: true, correct: true },
    ])
    user = teacher
    const profile = await getStudentProgress(bob.email)
    expect(profile?.student).toEqual({ id: bob.email, name: 'Bob', email: bob.email })
    expect(profile?.pages[0]?.exercises[1]).toEqual({
      sequenceId: 'seq',
      sequencePosition: 1,
      status: 'correct',
    })
    expect(await getStudentProgress(teacher.email)).toBeNull()
    expect(await getStudentProgress('nobody')).toBeNull()
  })
})
