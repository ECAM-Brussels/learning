import * as tables from '@learning/db/schema'
import { createTestDatabase } from '@learning/db/testing'
import * as web from '@solidjs/web'
import { afterAll, beforeEach, describe, expect, mock, test } from 'bun:test'
import type { Options } from '../src/exercise/options'

const database = await createTestDatabase()

let user: { email: string; name: string } | null = null

await mock.module('@learning/db', () => ({ db: database.db, tables }))
await mock.module('@solidjs/web', () => ({
  ...web,
  getRequestEvent: () => ({ locals: { user }, request: {} }),
}))
await mock.module('@solidjs/web/server-functions', () => ({ live: <T>(fn: T) => fn }))
await mock.module('virtual:solid-env/server', () => ({ env: { ADMINS: ['admin@example.com'] } }))

const remote = await import('../src/exercise/context.remote')
const grading = await import('../src/exercise/grading.remote')
const { registerPageSources } = await import('../src/pages/sources')

const student = { email: 'alice@student.ecam.be', name: 'Alice' }
const other = { email: 'bob@student.ecam.be', name: 'Bob' }
const teacher = { email: 'prof@ecam.be', name: 'Prof' }
const colleague = { email: 'other@ecam.be', name: 'Colleague' }
const admin = { email: 'admin@example.com', name: 'Admin' }

// Who teaches a course is read from its layout's source, never from what the browser sends.
registerPageSources(
  {
    'course/_layout.tsx': async () => '<Meta href={paths.C} title="Cours" teachers="Prof@ecam.be">',
    'course/limits.mdx': async () => '# Limites\n',
    'elsewhere/_layout.tsx': async () =>
      '<Meta href={paths.E} title="Ailleurs" teachers="other@ecam.be">',
    'elsewhere/page.mdx': async () => '# Page\n',
  },
  (file) => `/${file.replace(/\.mdx$/, '')}`,
)

const url = '/course/limits'
const at = (sequencePosition = 0, position = 0) => ({
  url,
  sequenceId: 'ex',
  sequencePosition,
  position,
})
const scope = { url, sequenceId: 'ex', position: 0, sequencePosition: 0 }
const options = { allowResubmissions: false, softDelete: false } as Options
const answer = (attempt: string, correct: boolean) => ({
  data: { expr: 'x^2 - 1' },
  state: { attempt },
  submitted: true,
  correct,
})

const outcome = (call: Promise<unknown>) =>
  call.then(
    () => 'ok',
    (error: unknown) => (error instanceof Response ? error.status : String(error)),
  )

const as = (who: typeof user) => {
  user = who
}

const reports = () =>
  database.db.select().from(tables.gradingReports).orderBy(tables.gradingReports.userEmail)
const grades = async () =>
  (
    await database.db
      .select({ userEmail: tables.steps.userEmail, correct: tables.steps.correct })
      .from(tables.steps)
      .orderBy(tables.steps.userEmail)
  ).map((row) => [row.userEmail, row.correct])

beforeEach(async () => {
  await database.clear()
  for (const someone of [student, other, teacher, colleague, admin])
    await database.addUser(someone.email, someone.name)
  as(student)
})

afterAll(() => database.close())

describe('reportGrading', () => {
  test("copies the student's saved answer, which the browser can't alter", async () => {
    await remote.saveStep(at(), answer('(x-1)(x+1)', false), options)
    await grading.reportGrading(at(), '  Ma réponse est factorisée.  ')
    expect(await reports()).toMatchObject([
      {
        userEmail: student.email,
        ...at(),
        data: { expr: 'x^2 - 1' },
        state: { attempt: '(x-1)(x+1)' },
        correct: false,
        comment: 'Ma réponse est factorisée.',
        status: 'open',
      },
    ])
    expect(await grading.getMyReport(at())).toMatchObject({ status: 'open', correct: false })
  })

  test('copies the name and version of the step that saved the answer, for its migrations to read it', async () => {
    await remote.saveStep(
      at(),
      { ...answer('(x-1)(x+1)', false), stepName: 'math/algebra/Factor', version: 2 },
      options,
    )
    await grading.reportGrading(at(), 'Factorisé')
    expect(await reports()).toMatchObject([{ stepName: 'math/algebra/Factor', version: 2 }])
  })

  test('keeps a single open report per answer', async () => {
    await remote.saveStep(at(), answer('a', false), options)
    await grading.reportGrading(at(), 'Une fois')
    await grading.reportGrading(at(), 'Deux fois')
    expect((await reports()).map((r) => r.comment)).toEqual(['Une fois'])
  })

  test('refuses an answer not yet submitted, and a visitor who is not signed in', async () => {
    expect(await outcome(grading.reportGrading(at(), ''))).toBe(400)
    as(null)
    expect(await outcome(grading.reportGrading(at(), ''))).toBe(403)
    expect(await grading.getMyReport(at())).toBeNull()
  })
})

describe('who may regrade', () => {
  test("the course's teachers, case aside, and admins", async () => {
    const may = async (who: typeof user, page = url) => {
      as(who)
      return grading.canRegrade(page)
    }
    expect(await may(teacher)).toBe(true)
    expect(await may(admin)).toBe(true)
    expect(await may(colleague)).toBe(false)
    expect(await may(colleague, '/elsewhere/page')).toBe(true)
    expect(await may(student)).toBe(false)
    expect(await may(null)).toBe(false)
  })

  test('nobody else sees the answers, reports, or changes a grade', async () => {
    for (const who of [student, colleague]) {
      as(who)
      expect(await outcome(grading.fetchAnswers(scope))).toBe(403)
      expect(await outcome(grading.getStepReports(scope))).toBe(403)
      expect(await outcome(grading.applyRegrade(scope, [], []))).toBe(403)
    }
  })
})

describe('applyRegrade', () => {
  test('changes the grades the teacher confirms, and closes the reports of the answers graded', async () => {
    await remote.saveStep(at(), answer('(x-1)(x+1)', false), options)
    await grading.reportGrading(at(), 'Factorisé')
    as(other)
    await remote.saveStep(at(), answer('x^2', false), options)
    await grading.reportGrading(at(), 'Pourquoi ?')

    as(teacher)
    const answers = await grading.fetchAnswers(scope)
    expect(answers.map((a) => [a.name, a.state, a.correct])).toEqual([
      ['Alice', { attempt: '(x-1)(x+1)' }, false],
      ['Bob', { attempt: 'x^2' }, false],
    ])
    const result = await grading.applyRegrade(
      scope,
      [{ userEmail: student.email, sequencePosition: 0, from: false, to: true }],
      [
        { userEmail: student.email, sequencePosition: 0, correct: false },
        { userEmail: other.email, sequencePosition: 0, correct: false },
      ],
    )
    expect(result).toEqual({ changed: 1, skipped: 0, closed: 2 })
    expect(await grades()).toEqual([
      [student.email, true],
      [other.email, false],
    ])
    expect((await reports()).map((r) => [r.userEmail, r.status, r.regradedTo])).toEqual([
      [student.email, 'regraded', true],
      [other.email, 'regraded', false],
    ])
    const [regrade] = await database.db.select().from(tables.regrades)
    expect(regrade).toMatchObject({
      ...scope,
      teacherEmail: teacher.email,
      changes: [{ userEmail: student.email, sequencePosition: 0, from: false, to: true }],
    })

    as(student)
    expect(await grading.getMyReport(at())).toMatchObject({ status: 'regraded', regradedTo: true })
  })

  test('leaves an answer whose grade changed since the teacher graded it', async () => {
    await remote.saveStep(at(), answer('a', true), options)
    as(teacher)
    const result = await grading.applyRegrade(
      scope,
      [{ userEmail: student.email, sequencePosition: 0, from: false, to: true }],
      [],
    )
    expect(result).toMatchObject({ changed: 0, skipped: 1 })
    expect(await grades()).toEqual([[student.email, true]])
  })

  test('covers every position of a generated sequence when its position is null', async () => {
    await remote.saveStep(at(0), answer('a', false), options)
    await remote.saveStep(at(3), answer('b', false), options)
    await remote.saveStep(
      at(1),
      { ...answer('', false), submitted: false, correct: undefined },
      options,
    )
    as(teacher)
    const generated = { ...scope, sequencePosition: null }
    expect((await grading.fetchAnswers(generated)).map((a) => a.sequencePosition)).toEqual([0, 3])
    expect((await grading.fetchAnswers(scope)).map((a) => a.sequencePosition)).toEqual([0])
    await grading.applyRegrade(
      generated,
      [{ userEmail: student.email, sequencePosition: 3, from: false, to: true }],
      [],
    )
    const rows = await database.db
      .select({ i: tables.steps.sequencePosition, correct: tables.steps.correct })
      .from(tables.steps)
      .orderBy(tables.steps.sequencePosition)
    expect(rows).toEqual([
      { i: 0, correct: false },
      { i: 1, correct: null },
      { i: 3, correct: true },
    ])
  })
})

describe('rejectReport', () => {
  test("closes the report with the teacher's reply, for the course's teachers only", async () => {
    await remote.saveStep(at(), answer('a', false), options)
    await grading.reportGrading(at(), 'Juste ?')
    const [report] = await reports()
    as(colleague)
    expect(await outcome(grading.rejectReport(report!.id, 'Non'))).toBe(403)
    as(teacher)
    await grading.rejectReport(report!.id, 'Le signe est faux.')
    as(student)
    expect(await grading.getMyReport(at())).toMatchObject({
      status: 'rejected',
      reply: 'Le signe est faux.',
    })
  })
})

describe('listReports', () => {
  test('lists only the reports of the courses the user teaches', async () => {
    await remote.saveStep(at(), answer('a', false), options)
    await grading.reportGrading(at(), 'Ici')
    const elsewhere = { url: '/elsewhere/page', sequenceId: 'q', sequencePosition: 0, position: 0 }
    await remote.saveStep(elsewhere, answer('b', false), options)
    await grading.reportGrading(elsewhere, 'Là')

    as(teacher)
    expect((await grading.listReports('open')).map((r) => r.comment)).toEqual(['Ici'])
    expect(await grading.countOpenReports()).toBe(1)
    as(admin)
    expect((await grading.listReports('all')).map((r) => r.comment).sort()).toEqual(['Ici', 'Là'])
    as(student)
    expect(await grading.listReports('open')).toEqual([])
  })
})
