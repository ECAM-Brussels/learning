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
await mock.module('@solidjs/web/server-functions', () => ({ live: <T>(fn: T) => fn }))
const admin = { email: 'admin@ecam.be', name: 'Admin' }
await mock.module('virtual:solid-env/server', () => ({ env: { ADMINS: [admin.email] } }))

const { getCourseProgress, getMyMastery, getMyProgress, getStudentProgress, getStudents } =
  await import('../src/exercise/progress.remote')
const { saveStep } = await import('../src/exercise/context.remote')
const { registerPages } = await import('../src/pages/pages')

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
  '/S/skills': {
    title: 'Les compétences',
    sequences: [
      { id: 'norm', exercises: 7, skills: Array<string>(7).fill('python/numpy/norm') },
      { id: 'two', exercises: 2, skills: Array<string>(2).fill('numerical/taylor') },
      { id: 'heap', exercises: 1, skills: ['algorithms/heap'] },
      { id: 'bank', exercises: 1, generated: true, practises: ['algorithms/heap'] },
      {
        id: 'exam',
        exercises: 1,
        release: '2020-01-01T00:00:00.000Z',
        skills: ['python/variables'],
      },
    ],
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
    [alice, bob, teacher, admin].map((u) => ({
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

    expect(await getMyProgress('/C')).toEqual([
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

describe('getMyMastery', () => {
  const norm = 'python/numpy/norm'
  const answer = (sequencePosition: number, correct: boolean, row: Partial<Row> = {}): Row => ({
    url: '/S/skills',
    sequenceId: 'norm',
    sequencePosition,
    skill: norm,
    submitted: true,
    correct,
    created: day(sequencePosition + 1),
    ...row,
  })
  const right = (from: number, to: number, row?: Partial<Row>) =>
    Array.from({ length: to - from + 1 }, (_, i) => answer(from + i, true, row))
  const masteryAfter = async (...rows: Row[]) => {
    await insert(alice.email, rows)
    user = alice
    return await getMyMastery('/S')
  }

  test('gives null to a guest, and nothing to a student who answered nothing', async () => {
    expect(await getMyMastery('/S')).toBeNull()
    expect(await masteryAfter(answer(0, true, { submitted: false, correct: null }))).toEqual({})
  })

  test('is in progress before five exercises are right', async () => {
    expect(await masteryAfter(...right(0, 3))).toEqual({ [norm]: 'started' })
    expect(await masteryAfter(answer(4, true))).toEqual({ [norm]: 'mastered' })
  })

  test('is reached with the last five right, whatever came before', async () => {
    expect(await masteryAfter(answer(0, false), ...right(1, 5))).toEqual({ [norm]: 'mastered' })
  })

  test('costs nothing to correct an answer, as in Python, where the wrong one is deleted', async () => {
    const step = { data: {}, state: {}, submitted: true, skill: norm }
    user = alice
    for (const sequencePosition of [0, 1, 2, 3, 4]) {
      const exercise = { url: '/S/skills', sequenceId: 'norm', sequencePosition, position: 0 }
      await saveStep(exercise, { ...step, correct: false }, { allowResubmissions: true })
      expect(await getMyMastery('/S')).toEqual({ [norm]: 'started' })
      await saveStep(exercise, { ...step, correct: true }, { allowResubmissions: true })
    }
    expect(await getMyMastery('/S')).toEqual({ [norm]: 'mastered' })
  })

  test('counts against a step that keeps its wrong answers, such as a multiple choice', async () => {
    const replaced = answer(5, false, { deleted: true })
    const rows = [...right(1, 4), replaced, answer(5, true, { created: day(9) })]
    expect(await masteryAfter(...rows)).toEqual({ [norm]: 'started' })
  })

  test('is not lost by coming back to an old mistake', async () => {
    const old = [answer(0, false, { deleted: true }), answer(0, false, { created: day(9) })]
    expect(await masteryAfter(...old, ...right(1, 5))).toEqual({ [norm]: 'mastered' })
  })

  test('is reached once every exercise is right, however many attempts they took', async () => {
    const two = { sequenceId: 'two', skill: 'numerical/taylor' }
    const first = [answer(0, false, { ...two, deleted: true }), answer(0, true, two)]
    expect(await masteryAfter(...first)).toEqual({ 'numerical/taylor': 'started' })
    expect(await masteryAfter(answer(1, true, two))).toEqual({ 'numerical/taylor': 'mastered' })
  })

  test('takes five right answers when random questions give more than the exercises', async () => {
    const heap = 'algorithms/heap'
    expect(await masteryAfter(answer(0, true, { sequenceId: 'heap', skill: heap }))).toEqual({
      [heap]: 'started',
    })
    expect(await masteryAfter(...right(1, 4, { sequenceId: 'bank', skill: heap }))).toEqual({
      [heap]: 'mastered',
    })
  })

  test('knows the skill of answers saved without one', async () => {
    expect(await masteryAfter(...right(1, 5, { skill: null }))).toEqual({ [norm]: 'mastered' })
  })

  test('counts random questions by the skill saved with them', async () => {
    expect(await masteryAfter(...right(0, 4, { sequenceId: 'bank' }))).toEqual({
      [norm]: 'mastered',
    })
  })

  test('leaves out tests, remediation and other students', async () => {
    await insert(bob.email, [answer(0, true)])
    expect(
      await masteryAfter(
        answer(0, true, { sequenceId: 'exam', skill: 'python/variables' }),
        answer(0, true, { position: 1, skill: 'analysis/derivatives' }),
      ),
    ).toEqual({})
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
      { id: bob.email, name: 'Bob', email: bob.email, role: 'student', lastActive: day(5) },
      { id: alice.email, name: 'Alice', email: alice.email, role: 'student', lastActive: day(2) },
    ])
  })

  test('are listed for admins with the teachers and admins, each with their role', async () => {
    await insert(bob.email, [{ url: '/C/limits', created: day(5) }])
    await insert(teacher.email, [{ url: '/C/limits', created: day(9) }])
    user = admin
    expect(await getStudents()).toEqual([
      {
        id: teacher.email,
        name: 'Prof',
        email: teacher.email,
        role: 'teacher',
        lastActive: day(9),
      },
      { id: bob.email, name: 'Bob', email: bob.email, role: 'student', lastActive: day(5) },
      { id: admin.email, name: 'Admin', email: admin.email, role: 'admin', lastActive: undefined },
      {
        id: alice.email,
        name: 'Alice',
        email: alice.email,
        role: 'student',
        lastActive: undefined,
      },
    ])
  })

  test("show a teacher's progress to admins", async () => {
    await insert(teacher.email, [
      { url: '/C/limits', created: day(6), sequencePosition: 1, submitted: true, correct: true },
    ])
    user = admin
    const profile = await getStudentProgress(teacher.email)
    expect(profile?.student).toEqual({
      id: teacher.email,
      name: 'Prof',
      email: teacher.email,
      role: 'teacher',
    })
    expect(profile?.pages[0]?.exercises[1]?.status).toBe('correct')
  })

  test("show a student's progress to teachers, and no one else's", async () => {
    await insert(bob.email, [
      { url: '/C/limits', created: day(6), sequencePosition: 1, submitted: true, correct: true },
    ])
    user = teacher
    const profile = await getStudentProgress(bob.email)
    expect(profile?.student).toEqual({
      id: bob.email,
      name: 'Bob',
      email: bob.email,
      role: 'student',
    })
    expect(profile?.pages[0]?.exercises[1]).toEqual({
      sequenceId: 'seq',
      sequencePosition: 1,
      status: 'correct',
    })
    expect(await getStudentProgress(teacher.email)).toBeNull()
    expect(await getStudentProgress('nobody')).toBeNull()
  })
})

describe('getCourseProgress', () => {
  test('is hidden from students', async () => {
    user = alice
    await expect(getCourseProgress('/C')).rejects.toBeDefined()
  })

  test('gives each student of the course their progress on its open pages, by name', async () => {
    await insert(bob.email, [
      { url: '/C/limits', created: day(3), submitted: true, correct: true },
      { url: '/C/untouched', created: day(5), sequenceId: 'one' },
    ])
    await insert(alice.email, [{ url: '/C/limits/', created: day(4), sequencePosition: 1 }])
    // Teachers, other courses and pages not yet open leave no row.
    await insert(teacher.email, [{ url: '/C/limits', created: day(4) }])
    user = teacher
    const progress = await getCourseProgress('/C')
    expect(progress.title).toBe('C: Le cours')
    expect(progress.pages).toEqual([
      { url: '/C/limits', title: 'Les limites' },
      { url: '/C/untouched', title: 'Pas commencé' },
    ])
    expect(progress.students.map(({ student }) => student)).toEqual([
      { id: alice.email, name: 'Alice', email: alice.email, role: 'student', lastActive: day(4) },
      { id: bob.email, name: 'Bob', email: bob.email, role: 'student', lastActive: day(5) },
    ])
    expect(progress.students[1]!.pages.map((page) => page.exercises.map((e) => e.status))).toEqual([
      ['correct', 'todo', 'todo'],
      ['todo'],
    ])
  })

  test('shows admins the teachers who worked on the course, with their role', async () => {
    await insert(alice.email, [{ url: '/C/limits', created: day(4) }])
    await insert(teacher.email, [{ url: '/C/limits', created: day(3) }])
    user = admin
    expect((await getCourseProgress('/C')).students.map(({ student }) => student)).toEqual([
      { id: alice.email, name: 'Alice', email: alice.email, role: 'student', lastActive: day(4) },
      {
        id: teacher.email,
        name: 'Prof',
        email: teacher.email,
        role: 'teacher',
        lastActive: day(3),
      },
    ])
  })

  test('leaves out students who only worked on other courses', async () => {
    await insert(alice.email, [{ url: '/Cx/other', created: day(2) }])
    await insert(bob.email, [{ url: '/C/later', created: day(2) }])
    user = teacher
    expect((await getCourseProgress('/C')).students).toEqual([])
  })
})
