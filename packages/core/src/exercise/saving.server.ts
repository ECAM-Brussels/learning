import { db, tables } from '@learning/db'
import { isSkillId } from '@learning/skills'
import { and, eq, gte, isNotNull, ne, sql } from 'drizzle-orm'
import { noop } from 'es-toolkit'
import 'server-only'
import type * as v from 'valibot'
import type { ExerciseKey, StepKey } from './context'
import type { Options } from './options'
import type { SavedRow } from './storedStep'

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
export async function* watchChanges(ctx: ExerciseKey, signal?: AbortSignal) {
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

/**
 * Saves a student's step at its place, as `saveStep` receives it from the browser, or as the server graded it (`gradeRequest`):
 * a row already submitted is kept, and resubmissions replace the wrong answers from this step on, when allowed.
 */
export async function writeStep(
  ctx: StepKey & { userEmail: string },
  saved: v.InferOutput<typeof SavedRow>,
  options: Pick<Options<'output'>, 'allowResubmissions' | 'softDelete'>,
) {
  const { data, state, submitted, correct } = saved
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
