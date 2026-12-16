import type { ExerciseStatus } from '@learning/components'
import { db, tables } from '@learning/db'
import { isSkillId, type Mastery, type SkillId } from '@learning/skills'
import { query } from '@solidjs/router'
import { getRequestEvent } from '@solidjs/web'
import { and, eq, isNotNull, like, max } from 'drizzle-orm'
import { normalizeUrl, openPages, type PageEntry } from '../pages'
import { ensurePermissions, getRole } from '../permissions'
import { findRole } from '../roles'
import { exercise } from './exercises'

export type PageProgress = {
  url: string
  title: string
  course?: string
  /** When the user last worked on the page; absent if they never opened it. */
  lastActive?: Date
  exercises: {
    sequenceId: string
    sequencePosition: number
    /** A generated sequence, which counts as one exercise. */
    generated?: boolean
    status: ExerciseStatus
  }[]
}

type Row = { correct: boolean | null; submitted: boolean; lastActive: Date }

function readStatus(row: Row | undefined): ExerciseStatus {
  if (!row?.submitted) return 'todo'
  if (row.correct === null) return 'started'
  return row.correct ? 'correct' : 'incorrect'
}

type SavedExercise = Row & { url: string; sequenceId: string; sequencePosition: number }

const savedColumns = {
  url: exercise.url,
  sequenceId: exercise.sequenceId,
  sequencePosition: exercise.sequencePosition,
  correct: exercise.correct,
  submitted: exercise.submitted,
  lastActive: exercise.lastActive,
}

/** The open pages, as the app lists them (`pages.json`), under `course` (such as `/MN1M`) when given. */
const listPages = (course?: string) =>
  openPages().filter(
    ([url]) => course === undefined || `${url}/`.startsWith(`${normalizeUrl(course)}/`),
  )

/**
 * A user's progress on every published exercise, by page, from their saved exercises:
 * answers to exercises that are no longer on their page, or not yet published, are left out.
 * A generated sequence has no end: it counts as one exercise, as its last answer went.
 */
function summarize(rows: SavedExercise[], pages: [string, PageEntry][]): PageProgress[] {
  const saved = Map.groupBy(rows, (row) => `${normalizeUrl(row.url)}\n${row.sequenceId}`)
  return pages.map(([url, page]) => {
    let lastActive: Date | undefined
    const exercises = page.sequences.flatMap((sequence) => {
      const answered = saved.get(`${url}\n${sequence.id}`) ?? []
      const counted = answered.filter(
        (row) => sequence.generated || row.sequencePosition < sequence.exercises,
      )
      for (const row of counted) {
        if (!lastActive || row.lastActive > lastActive) lastActive = row.lastActive
      }
      if (sequence.generated) {
        const last = counted
          .filter((row) => row.submitted)
          .toSorted((a, b) => b.sequencePosition - a.sequencePosition)[0]
        return [
          {
            sequenceId: sequence.id,
            sequencePosition: 0,
            generated: true as const,
            status: readStatus(last),
          },
        ]
      }
      return Array.from({ length: sequence.exercises }, (_, sequencePosition) => ({
        sequenceId: sequence.id,
        sequencePosition,
        status: readStatus(counted.find((row) => row.sequencePosition === sequencePosition)),
      }))
    })
    return { url, title: page.title, course: page.course, lastActive, exercises }
  })
}

async function loadProgress(email: string, course?: string): Promise<PageProgress[]> {
  const rows = await db.select(savedColumns).from(exercise).where(eq(exercise.userEmail, email))
  return summarize(rows, listPages(course))
}

/** The logged-in user's progress (see `summarize`); null for a guest. */
export const getMyProgress = query(async (course?: string): Promise<PageProgress[] | null> => {
  'use server'
  const user = getRequestEvent()?.locals.user
  if (!user) return null
  await ensurePermissions(['exercise:readOwn'])
  return await loadProgress(user.email, course)
}, 'getMyProgress')

/** How many right exercises in a row show that a skill is mastered. */
const STREAK = 5

/**
 * The logged-in user's mastery of the skills a course practises, such as `/MN1M`; null for a guest.
 * A skill is mastered when the last exercises answered are right,
 * or when all its exercises in the course are, if no random question gives more of them.
 * Only an exercise's first step counts, not its remediation, and tests (`Exam`) are left out:
 * their results may not be out yet.
 *
 * Correcting an answer is part of the work, above all in Python, and costs nothing:
 * the wrong one is deleted. Only a step that keeps it (`softDelete`), as `MultipleChoice` does
 * since its answer can be found by elimination, must be right at the first attempt to count among the last ones.
 */
export const getMyMastery = query(async (course: string): Promise<Mastery | null> => {
  'use server'
  const user = getRequestEvent()?.locals.user
  if (!user) return null
  await ensurePermissions(['exercise:readOwn'])
  const { steps } = tables
  const rows = await db
    .select({
      url: steps.url,
      sequenceId: steps.sequenceId,
      sequencePosition: steps.sequencePosition,
      skill: steps.skill,
      correct: steps.correct,
      created: steps.created,
      deleted: steps.deleted,
    })
    .from(steps)
    .where(
      and(
        eq(steps.userEmail, user.email),
        // Only narrows the rows down: those of the course's pages are looked up below.
        like(steps.url, `${normalizeUrl(course)}%`),
        eq(steps.position, 0),
        eq(steps.submitted, true),
        isNotNull(steps.correct),
      ),
    )
  const saved = Map.groupBy(rows, (row) => `${normalizeUrl(row.url)}\n${row.sequenceId}`)
  const totals = new Map<SkillId, number>()
  const endless = new Set<string>()
  const answered = new Map<
    SkillId,
    { listed: boolean; right: boolean; clean: boolean; since: number }[]
  >()
  for (const [url, page] of listPages(course)) {
    for (const sequence of page.sequences.filter((s) => s.release === undefined)) {
      const listed = (sequence.skills ?? []).map((skill) => (isSkillId(skill) ? skill : undefined))
      for (const skill of listed) if (skill) totals.set(skill, (totals.get(skill) ?? 0) + 1)
      for (const skill of sequence.practises ?? []) endless.add(skill)
      const exercises = Map.groupBy(
        saved.get(`${url}\n${sequence.id}`) ?? [],
        (row) => row.sequencePosition,
      )
      for (const [position, attempts] of exercises) {
        if (!sequence.generated && position >= sequence.exercises) continue
        const last = attempts
          .toSorted((a, b) => Number(b.deleted) - Number(a.deleted) || +a.created - +b.created)
          .at(-1)!
        const skill = listed[position] ?? last.skill
        if (!isSkillId(skill)) continue
        const exercise = {
          listed: listed[position] !== undefined,
          right: last.correct === true,
          clean: attempts.every((attempt) => attempt.correct),
          // When it appeared: correcting an old mistake doesn't make it recent.
          since: Math.min(...attempts.map((attempt) => +attempt.created)),
        }
        answered.set(skill, [...(answered.get(skill) ?? []), exercise])
      }
    }
  }
  const mastery: Mastery = {}
  for (const [skill, exercises] of answered) {
    const latest = exercises.toSorted((a, b) => a.since - b.since).slice(-STREAK)
    const total = totals.get(skill) ?? 0
    const mastered =
      (latest.length === STREAK && latest.every((exercise) => exercise.clean)) ||
      (!endless.has(skill) &&
        total > 0 &&
        exercises.filter((e) => e.listed && e.right).length === total)
    mastery[skill] = mastered ? 'mastered' : 'started'
  }
  return mastery
}, 'getMyMastery')

export type Student = {
  id: string
  name: string
  email: string
  /** Their role, as their address decides: only admins see users other than students. */
  role: ReturnType<typeof findRole>
  /** When the student last opened an exercise; absent if they never did. */
  lastActive?: Date
}

const isStudent = (student: { email: string }) => findRole(student.email) === 'student'

/**
 * Who the signed-in user may see the progress of, an admin anyone, a teacher only students:
 * a function that gives a user with their role, or undefined.
 */
async function findVisibleUsers() {
  const admin = (await getRole()) === 'admin'
  return <T extends { email: string }>(user: T) => {
    const role = findRole(user.email)
    return admin || role === 'student' ? { ...user, role } : undefined
  }
}

/** Every student who has signed in, for teachers, and for admins every user, most recently active first. */
export const getStudents = query(async (): Promise<Student[]> => {
  'use server'
  await ensurePermissions(['exercise:read'])
  const users = await db
    .select({
      id: tables.user.id,
      name: tables.user.name,
      email: tables.user.email,
      lastActive: max(tables.steps.created),
    })
    .from(tables.user)
    .leftJoin(tables.steps, eq(tables.steps.userEmail, tables.user.email))
    .groupBy(tables.user.id)
  const visible = await findVisibleUsers()
  return users
    .map(visible)
    .filter((user) => user !== undefined)
    .map(({ lastActive, ...user }) => ({ ...user, lastActive: lastActive ?? undefined }))
    .toSorted(
      (a, b) =>
        (b.lastActive?.getTime() ?? 0) - (a.lastActive?.getTime() ?? 0) ||
        a.name.localeCompare(b.name, 'fr'),
    )
}, 'getStudents')

/** A student and their progress, for teachers, or any user's for admins; null if none they may see has this id. */
export const getStudentProgress = query(
  async (id: string): Promise<{ student: Student; pages: PageProgress[] } | null> => {
    'use server'
    await ensurePermissions(['exercise:read'])
    const [student] = await db
      .select({ id: tables.user.id, name: tables.user.name, email: tables.user.email })
      .from(tables.user)
      .where(eq(tables.user.id, id))
    const visible = student && (await findVisibleUsers())(student)
    if (!visible) return null
    return { student: visible, pages: await loadProgress(visible.email) }
  },
  'getStudentProgress',
)

export type ClassProgress = {
  /** The course's title, such as `MN1M: Méthodes numériques`, from its pages. */
  title?: string
  /** The course's pages, in the order of their addresses. */
  pages: { url: string; title: string }[]
  /** Each student who opened one of its exercises, by name, with their progress on every page. */
  students: { student: Student; pages: PageProgress[] }[]
}

/** The progress of every student of a course, such as `/MN1M`, for teachers. */
export const getCourseProgress = query(async (course: string): Promise<ClassProgress> => {
  'use server'
  await ensurePermissions(['exercise:read'])
  const pages = listPages(course).toSorted(([a], [b]) =>
    a.localeCompare(b, 'fr', { numeric: true }),
  )
  const rows = await db
    .select({
      ...savedColumns,
      id: tables.user.id,
      name: tables.user.name,
      email: tables.user.email,
    })
    .from(exercise)
    .innerJoin(tables.user, eq(tables.user.email, exercise.userEmail))
    // Only narrows the rows down: `summarize` keeps those of the course's pages.
    .where(like(exercise.url, `${normalizeUrl(course)}%`))
  const students = [...Map.groupBy(rows, (row) => row.email).values()]
    .filter((rows) => isStudent(rows[0]!))
    .map((rows) => {
      const { id, name, email } = rows[0]!
      const progress = summarize(rows, pages)
      const times = progress.flatMap((page) => (page.lastActive ? [page.lastActive.getTime()] : []))
      const lastActive = times.length > 0 ? new Date(Math.max(...times)) : undefined
      return { student: { id, name, email, role: 'student' as const, lastActive }, pages: progress }
    })
    .filter(({ student }) => student.lastActive)
    .toSorted((a, b) => a.student.name.localeCompare(b.student.name, 'fr'))
  return {
    title: pages[0]?.[1].course,
    pages: pages.map(([url, page]) => ({ url, title: page.title })),
    students,
  }
}, 'getCourseProgress')
