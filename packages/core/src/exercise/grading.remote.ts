import { db, tables } from '@learning/db'
import { query } from '@solidjs/router'
import { getRequestEvent, respond } from '@solidjs/web'
import { and, desc, eq, isNull, type SQL } from 'drizzle-orm'
import * as v from 'valibot'
import { ensurePermissions, getRole } from '../auth/permissions'
import { findTeachers } from '../pages/sources'
import { notifyChange } from './context.remote'

const reports = tables.gradingReports
const steps = tables.steps

const StepKey = v.object({
  url: v.pipe(v.string(), v.maxLength(500)),
  sequenceId: v.string(),
  sequencePosition: v.number(),
  position: v.number(),
})
export type StepKey = v.InferOutput<typeof StepKey>

/** The answers a regrade covers: those of a step, at every position of a generated sequence. */
const Scope = v.object({
  url: v.pipe(v.string(), v.maxLength(500)),
  sequenceId: v.string(),
  position: v.number(),
  /** Null in a generated sequence, where each student meets the same question at another position. */
  sequencePosition: v.nullable(v.number()),
})
export type RegradeScope = v.InferOutput<typeof Scope>

const Grade = v.nullable(v.boolean())

function currentUser() {
  return getRequestEvent()?.locals.user ?? null
}

// A declaration, not an arrow: TypeScript narrows after a call only to a function declared to return never.
function fail(error: string, status: number): never {
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- Solid's response helpers are thrown to end the request.
  throw respond({ error }, { status })
}

/** Whether the user may regrade the page's exercises: one of its `teachers`, or an admin. */
async function isTeacherOf(url: string) {
  const user = currentUser()
  if (!user) return false
  if ((await getRole()) === 'admin') return true
  const teachers = await findTeachers(url).catch((error: unknown): string[] => {
    console.error(error)
    return []
  })
  return teachers.includes(user.email.toLowerCase())
}

/** The email of the user, who must be a teacher of the page, or an admin. */
async function ensureTeacherOf(url: string) {
  const user = currentUser()
  if (!user || !(await isTeacherOf(url))) {
    fail('Seul·es les enseignant·es du cours peuvent recorriger', 403)
  }
  return user.email
}

const matchScope = (table: typeof steps | typeof reports, scope: RegradeScope): SQL[] => [
  eq(table.url, scope.url),
  eq(table.sequenceId, scope.sequenceId),
  eq(table.position, scope.position),
  ...(scope.sequencePosition === null ? [] : [eq(table.sequencePosition, scope.sequencePosition)]),
]

/**
 * Reports the user's submitted answer to a step as graded wrongly.
 * The server copies the answer from the saved row, which the browser can't alter.
 * A step has at most one open report per student: reporting it again changes nothing.
 */
export const reportGrading = async (rawKey: StepKey, rawComment: string) => {
  'use server'
  await ensurePermissions(['exercise:reportOwn'])
  const email = currentUser()?.email ?? fail('Connectez-vous pour signaler une correction', 401)
  const key = v.parse(StepKey, rawKey)
  const comment = v.parse(v.pipe(v.string(), v.trim(), v.maxLength(2000)), rawComment)
  const [answer] = await db
    .select({
      stepName: steps.stepName,
      version: steps.version,
      data: steps.data,
      state: steps.state,
      correct: steps.correct,
    })
    .from(steps)
    .where(
      and(
        eq(steps.userEmail, email),
        ...matchScope(steps, key),
        eq(steps.deleted, false),
        eq(steps.submitted, true),
      ),
    )
  if (!answer) fail('Aucune réponse soumise à signaler', 400)
  await db
    .insert(reports)
    .values({ ...key, userEmail: email, ...answer, comment })
    .onConflictDoNothing()
}

/** The user's latest report on a step, or null. */
export const getMyReport = query(async (rawKey: StepKey) => {
  'use server'
  const user = currentUser()
  if (!user) return null
  await ensurePermissions(['exercise:readOwn'])
  const key = v.parse(StepKey, rawKey)
  const [report] = await db
    .select({
      id: reports.id,
      status: reports.status,
      reply: reports.reply,
      correct: reports.correct,
      regradedTo: reports.regradedTo,
      created: reports.created,
    })
    .from(reports)
    .where(and(eq(reports.userEmail, user.email), ...matchScope(reports, key)))
    .orderBy(desc(reports.created))
    .limit(1)
  return report ?? null
}, 'getMyReport')

export const canRegrade = query(async (url: string) => {
  'use server'
  return isTeacherOf(v.parse(v.string(), url))
}, 'canRegrade')

const reportColumns = {
  id: reports.id,
  userEmail: reports.userEmail,
  name: tables.user.name,
  studentId: tables.user.id,
  url: reports.url,
  sequenceId: reports.sequenceId,
  sequencePosition: reports.sequencePosition,
  position: reports.position,
  stepName: reports.stepName,
  version: reports.version,
  data: reports.data,
  state: reports.state,
  correct: reports.correct,
  comment: reports.comment,
  status: reports.status,
  reply: reports.reply,
  regradedTo: reports.regradedTo,
  created: reports.created,
  resolved: reports.resolved,
}
export type GradingReport = Awaited<ReturnType<typeof getStepReports>>[number]

/** The reports on a step, open ones first, for its course's teachers. */
export const getStepReports = query(async (rawScope: RegradeScope) => {
  'use server'
  const scope = v.parse(Scope, rawScope)
  await ensureTeacherOf(scope.url)
  const rows = await db
    .select(reportColumns)
    .from(reports)
    .innerJoin(tables.user, eq(tables.user.email, reports.userEmail))
    .where(and(...matchScope(reports, scope)))
    .orderBy(desc(reports.created))
  return rows.sort((a, b) => Number(b.status === 'open') - Number(a.status === 'open'))
}, 'getStepReports')

/** Every report on the exercises of the courses the user teaches, most recent first. */
export const listReports = query(async (status: 'open' | 'all') => {
  'use server'
  if (!currentUser()) fail('Connectez-vous', 401)
  const rows = await db
    .select(reportColumns)
    .from(reports)
    .innerJoin(tables.user, eq(tables.user.email, reports.userEmail))
    .where(status === 'open' ? eq(reports.status, 'open') : undefined)
    .orderBy(desc(reports.created))
    .limit(1000)
  const urls = [...new Set(rows.map((row) => row.url))]
  const taught = new Set(
    (await Promise.all(urls.map(async (url) => ((await isTeacherOf(url)) ? [url] : [])))).flat(),
  )
  return rows.filter((row) => taught.has(row.url))
}, 'listReports')

/** The submitted answers a regrade covers, with who gave them, for the step's course's teachers. */
export const fetchAnswers = async (rawScope: RegradeScope) => {
  'use server'
  const scope = v.parse(Scope, rawScope)
  await ensureTeacherOf(scope.url)
  return db
    .select({
      userEmail: steps.userEmail,
      name: tables.user.name,
      sequencePosition: steps.sequencePosition,
      stepName: steps.stepName,
      version: steps.version,
      data: steps.data,
      state: steps.state,
      correct: steps.correct,
    })
    .from(steps)
    .innerJoin(tables.user, eq(tables.user.email, steps.userEmail))
    .where(and(...matchScope(steps, scope), eq(steps.deleted, false), eq(steps.submitted, true)))
    .orderBy(tables.user.name, steps.sequencePosition)
}

const Answer = v.object({ userEmail: v.string(), sequencePosition: v.number() })
const Change = v.object({ ...Answer.entries, from: Grade, to: v.boolean() })
const Graded = v.object({ ...Answer.entries, correct: Grade })
type Change = v.InferOutput<typeof Change>

/**
 * Saves the grades a step's current grading gives its answers, which the teacher's browser computed.
 * A change applies only if the answer still has its former grade: a student may have resubmitted since.
 * `graded` is every answer graded, changed or not, so that their open reports close with their grade.
 */
export const applyRegrade = async (
  rawScope: RegradeScope,
  rawChanges: Change[],
  rawGraded: v.InferInput<typeof Graded>[],
) => {
  'use server'
  const scope = v.parse(Scope, rawScope)
  const email = await ensureTeacherOf(scope.url)
  const changes = v.parse(v.array(Change), rawChanges)
  const graded = v.parse(v.array(Graded), rawGraded)
  const answerKey = (a: v.InferOutput<typeof Answer>) =>
    JSON.stringify([a.userEmail, a.sequencePosition])
  const result = await db.transaction(async (tx) => {
    const applied: Change[] = []
    for (const change of changes) {
      const updated = await tx
        .update(steps)
        .set({ correct: change.to })
        .where(
          and(
            ...matchScope(steps, { ...scope, sequencePosition: change.sequencePosition }),
            eq(steps.userEmail, change.userEmail),
            eq(steps.deleted, false),
            eq(steps.submitted, true),
            change.from === null ? isNull(steps.correct) : eq(steps.correct, change.from),
          ),
        )
        .returning({ id: steps.id })
      if (updated.length > 0) applied.push(change)
    }
    const [regrade] = await tx
      .insert(tables.regrades)
      .values({ ...scope, teacherEmail: email, changes: applied })
      .returning({ id: tables.regrades.id })
    if (!regrade) throw new Error('The regrade was not recorded')
    const grades = new Map(graded.map((g) => [answerKey(g), g.correct]))
    for (const change of applied) grades.set(answerKey(change), change.to)
    const open = await tx
      .select({
        id: reports.id,
        userEmail: reports.userEmail,
        sequencePosition: reports.sequencePosition,
      })
      .from(reports)
      .where(and(...matchScope(reports, scope), eq(reports.status, 'open')))
    const closing = open.filter((report) => grades.has(answerKey(report)))
    for (const report of closing) {
      await tx
        .update(reports)
        .set({
          status: 'regraded',
          regradedTo: grades.get(answerKey(report)),
          regradeId: regrade.id,
          resolvedBy: email,
          resolved: new Date(),
        })
        .where(eq(reports.id, report.id))
    }
    return {
      changed: applied.length,
      skipped: changes.length - applied.length,
      closed: closing.length,
    }
  })
  const positions = new Set(changes.map((change) => change.sequencePosition))
  for (const sequencePosition of positions) notifyChange({ ...scope, sequencePosition })
  return result
}

/** Closes an open report without changing any grade, with the teacher's explanation. */
export const rejectReport = async (rawId: string, rawReply: string) => {
  'use server'
  const id = v.parse(v.pipe(v.string(), v.uuid()), rawId)
  const reply = v.parse(v.pipe(v.string(), v.trim(), v.maxLength(2000)), rawReply)
  const [report] = await db.select({ url: reports.url }).from(reports).where(eq(reports.id, id))
  if (!report) fail('Signalement introuvable', 404)
  const email = await ensureTeacherOf(report.url)
  await db
    .update(reports)
    .set({ status: 'rejected', reply, resolvedBy: email, resolved: new Date() })
    .where(and(eq(reports.id, id), eq(reports.status, 'open')))
}

/** How many reports are open on the courses the user teaches. */
export const countOpenReports = query(async () => {
  'use server'
  if (!currentUser()) return 0
  return (await listReports('open')).length
}, 'countOpenReports')
