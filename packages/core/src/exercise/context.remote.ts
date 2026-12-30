import { db, tables } from '@learning/db'
import { isSkillId } from '@learning/skills'
import { query } from '@solidjs/router'
import { getRequestEvent } from '@solidjs/web'
import { live } from '@solidjs/web/server-functions'
import { and, eq, gte, isNotNull, ne, sql } from 'drizzle-orm'
import { noop } from 'es-toolkit'
import * as v from 'valibot'
import { ensurePermissions } from '../auth/permissions'
import type { ExerciseContext, ExerciseStats, SavedSequence } from './context'
import { exercise } from './exercises'
import type { Options } from './options'
import { SavedRow, type StoredStep } from './storedStep'

function addEmail<T>(ctx: T) {
  const user = getRequestEvent()?.locals.user
  if (!user) throw new Error('User not logged in')
  return { ...ctx, userEmail: user.email, deleted: false }
}

const RawSequence = v.object({
  url: v.string(),
  sequenceId: v.string(),
})

const SequenceKey = v.pipe(RawSequence, v.transform(addEmail))
type SequenceKey = v.InferInput<typeof SequenceKey>

const StepKey = v.pipe(
  v.object({
    ...RawSequence.entries,
    sequencePosition: v.number(),
    position: v.number(),
  }),
  v.transform(addEmail),
)
type StepKey = v.InferInput<typeof StepKey>

const ExerciseKey = v.object({
  ...RawSequence.entries,
  sequencePosition: v.number(),
})
type ExerciseKey = v.InferInput<typeof ExerciseKey>

/**
 * In-process notifications of saved answers, enough for the single Bun server.
 * Several server instances would need Postgres LISTEN/NOTIFY instead.
 */
const changes = new EventTarget()
const changeKey = (ctx: ExerciseKey) =>
  JSON.stringify([ctx.url, ctx.sequenceId, ctx.sequencePosition])
export const notifyChange = (ctx: ExerciseKey) => changes.dispatchEvent(new Event(changeKey(ctx)))

/**
 * Yields once per batch of changes to an exercise, until `signal` aborts.
 * Changes made while the consumer is busy are coalesced into one.
 */
async function* watchChanges(ctx: ExerciseKey, signal?: AbortSignal) {
  // A listener sets it, which the compiler doesn't see from the loop.
  let dirty = false as boolean
  let wake: () => void = noop
  const listener = () => {
    dirty = true
    wake()
  }
  const key = changeKey(ctx)
  changes.addEventListener(key, listener)
  // An async generator's return() waits for its pending await, so a disconnect must wake it
  signal?.addEventListener('abort', listener)
  try {
    while (!signal?.aborted) {
      if (!dirty) await new Promise<void>((resolve) => (wake = resolve))
      if (signal?.aborted) return
      dirty = false
      yield
    }
  } finally {
    changes.removeEventListener(key, listener)
    signal?.removeEventListener('abort', listener)
  }
}

export const fetchSequence = query(async (rawCtx: SequenceKey) => {
  'use server'
  if (!getRequestEvent()?.locals.user) return null
  await ensurePermissions(['exercise:readOwn'])
  const rows = await db.query.steps.findMany({
    columns: {
      skill: true,
      stepName: true,
      version: true,
      data: true,
      state: true,
      correct: true,
      submitted: true,
      position: true,
      sequencePosition: true,
    },
    where: v.parse(SequenceKey, rawCtx),
  })
  return rows.reduce<SavedSequence>((result, { position, sequencePosition, ...step }) => {
    result[sequencePosition] ??= {}
    result[sequencePosition][position] = step
    return result
  }, {})
}, 'fetchSequence')

export const getProgress = query(async (rawSequence: SequenceKey) => {
  'use server'
  if (!getRequestEvent()?.locals.user) return null
  await ensurePermissions(['exercise:readOwn'])
  const sequence = v.parse(SequenceKey, rawSequence)
  const rows = await db
    .select({ i: exercise.sequencePosition, correct: exercise.correct })
    .from(exercise)
    .where(
      and(
        eq(exercise.userEmail, sequence.userEmail),
        eq(exercise.url, sequence.url),
        eq(exercise.sequenceId, sequence.sequenceId),
      ),
    )
    .orderBy(exercise.sequencePosition)
  return Object.fromEntries(
    rows.map((r) => [r.i, r.correct] as const).filter(([_i, correct]) => correct !== null),
  )
}, 'getProgress')

export const saveStep = async (rawCtx: StepKey, step: StoredStep, options: Options) => {
  'use server'
  await ensurePermissions(['exercise:answerOwn'])
  const ctx = v.parse(StepKey, rawCtx)
  const { data, state, submitted, correct, ...saved } = v.parse(SavedRow, step)
  // The browser finds the skill: one the graph doesn't know isn't saved.
  const skill = isSkillId(saved.skill) ? saved.skill : null
  const stepName = saved.stepName ?? null
  const row = { skill, stepName, version: saved.version ?? null, data, state, submitted, correct }
  const currentExercise = and(
    eq(tables.steps.userEmail, ctx.userEmail),
    eq(tables.steps.url, ctx.url),
    eq(tables.steps.sequenceId, ctx.sequenceId),
    eq(tables.steps.sequencePosition, ctx.sequencePosition),
  )
  await db.transaction(async (tx) => {
    if (stepName) {
      // An answer to another exercise, which a page put in this one's place, is kept apart, as `softDelete` keeps one.
      await tx
        .update(tables.steps)
        .set({ deleted: true })
        .where(
          and(
            currentExercise,
            eq(tables.steps.position, ctx.position),
            eq(tables.steps.deleted, false),
            isNotNull(tables.steps.stepName),
            ne(tables.steps.stepName, stepName),
          ),
        )
    }
    if (options.allowResubmissions) {
      const condition = and(
        currentExercise,
        gte(tables.steps.position, ctx.position),
        eq(tables.steps.deleted, false),
        eq(tables.steps.submitted, true),
        eq(tables.steps.correct, false),
      )
      if (options.softDelete) {
        await tx.update(tables.steps).set({ deleted: true }).where(condition)
      } else {
        await tx.delete(tables.steps).where(condition)
      }
    }
    await tx
      .insert(tables.steps)
      .values({ ...ctx, ...row })
      .onConflictDoUpdate({
        target: [
          tables.steps.userEmail,
          tables.steps.url,
          tables.steps.sequenceId,
          tables.steps.sequencePosition,
          tables.steps.position,
        ],
        set: { ...row, deleted: false },
        setWhere: sql`${tables.steps.submitted} = false`,
        targetWhere: sql`${tables.steps.deleted} = false`,
      })
  })
  notifyChange(ctx)
}

export const reset = async (rawCtx: ExerciseKey, options: Options) => {
  'use server'
  await ensurePermissions(['exercise:deleteOwn'])
  const ctx = v.parse(
    v.pipe(
      v.object({ ...RawSequence.entries, sequencePosition: v.number() }),
      v.transform(addEmail),
    ),
    rawCtx,
  )
  const currentExercise = and(
    eq(tables.steps.userEmail, ctx.userEmail),
    eq(tables.steps.url, ctx.url),
    eq(tables.steps.sequenceId, ctx.sequenceId),
    eq(tables.steps.sequencePosition, ctx.sequencePosition),
    eq(tables.steps.deleted, false),
  )

  await db.transaction(async (tx) => {
    const [step] = await tx
      .select()
      .from(tables.steps)
      .where(and(currentExercise, eq(tables.steps.position, 0)))
      .limit(1)
    if (!step) throw new Error('Initial step not found')
    if (options.softDelete) {
      await tx.update(tables.steps).set({ deleted: true }).where(currentExercise)
    } else {
      await tx.delete(tables.steps).where(currentExercise)
    }
    await tx.insert(tables.steps).values({
      ...step,
      id: undefined,
      state: {},
      submitted: false,
      correct: null,
    })
  })
  notifyChange(ctx)
}

export const getStats = query(async (rawSequence: SequenceKey) => {
  'use server'
  await ensurePermissions(['exercise:read'])
  const sequence = v.parse(SequenceKey, rawSequence)
  return await db
    .select({
      id: tables.user.id,
      email: exercise.userEmail,
      name: tables.user.name,
      progress: sql<{ i: number; correct: boolean | null }[]>`
        json_agg(
          json_build_object(
            'i', ${exercise.sequencePosition},
            'correct', ${exercise.correct}
          )
          order by ${exercise.sequencePosition}
        )
      `,
    })
    .from(exercise)
    .innerJoin(tables.user, eq(tables.user.email, exercise.userEmail))
    .where(and(eq(exercise.url, sequence.url), eq(exercise.sequenceId, sequence.sequenceId)))
    .groupBy(exercise.userEmail, tables.user.id, tables.user.name)
    .orderBy(tables.user.name)
}, 'getStats')

async function exerciseStats(ctx: ExerciseKey): Promise<ExerciseStats> {
  const students = await db
    .select({
      id: tables.user.id,
      email: exercise.userEmail,
      name: tables.user.name,
      correct: exercise.correct,
      submitted: exercise.submitted,
    })
    .from(exercise)
    .innerJoin(tables.user, eq(tables.user.email, exercise.userEmail))
    .where(
      and(
        eq(exercise.url, ctx.url),
        eq(exercise.sequenceId, ctx.sequenceId),
        eq(exercise.sequencePosition, ctx.sequencePosition),
      ),
    )
    .orderBy(tables.user.name)
  return { students }
}

export const watchStats = live(async function* (rawCtx: ExerciseKey) {
  'use server'
  await ensurePermissions(['exercise:read'])
  const ctx = v.parse(ExerciseKey, rawCtx)
  const signal = getRequestEvent()?.request.signal
  yield await exerciseStats(ctx)
  for await (const _ of watchChanges(ctx, signal)) yield await exerciseStats(ctx)
})

/**
 * Records that the student asked for a step's help (`help`), as a wrong attempt kept deleted, as `softDelete` keeps one:
 * on an exercise's first step, it keeps the exercise from counting as right at the first attempt (`getMyMastery`),
 * and its state, `{ help: true }`, which no step's inputs read, leaves it out of regrades.
 */
const recordHelp = async (
  rawCtx: StepKey,
  rawStep: { data: Record<string, unknown>; skill?: string; stepName?: string; version?: number },
) => {
  'use server'
  await ensurePermissions(['exercise:answerOwn'])
  const ctx = v.parse(StepKey, rawCtx)
  const step = v.parse(v.pick(SavedRow, ['data', 'skill', 'stepName', 'version']), rawStep)
  await db.insert(tables.steps).values({
    ...ctx,
    skill: isSkillId(step.skill) ? step.skill : null,
    stepName: step.stepName ?? null,
    version: step.version ?? null,
    data: step.data,
    state: { help: true },
    submitted: true,
    correct: false,
    deleted: true,
  })
}

export default {
  fetchSequence,
  getProgress,
  saveStep,
  recordHelp,
  reset,
  getStats,
  watchStats,
} satisfies ExerciseContext
