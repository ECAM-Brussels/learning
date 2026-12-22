/* eslint-disable @typescript-eslint/require-await -- The async interface of context.remote, over localStorage. */
import { query } from '@solidjs/router'
import { isServer } from '@solidjs/web'
import * as v from 'valibot'
import {
  gradeExercise,
  type ExerciseContext,
  type ExerciseKey,
  type SavedSequence,
  type SequenceKey,
  type SequenceProgress,
  type StepKey,
} from './context'
import { SavedRow, type StoredStep } from './storedStep'

const storageKey = (ctx: ExerciseKey) => `${ctx.url}:${ctx.sequenceId}:${ctx.sequencePosition}`

/** The steps of an exercise a guest answered, or none when their browser holds something else under its key. */
function readExercise(key: string): StoredStep[] {
  try {
    const parsed = v.safeParse(v.array(SavedRow), JSON.parse(localStorage.getItem(key) ?? '[]'))
    return parsed.success ? parsed.output : []
  } catch {
    return []
  }
}

/** The exercises of a sequence a guest opened, by their position in it. */
function readExercises(ctx: SequenceKey) {
  const prefix = `${ctx.url}:${ctx.sequenceId}:`
  return Object.keys(localStorage)
    .filter((key) => key.startsWith(prefix))
    .map((key) => [Number.parseInt(key.slice(prefix.length)), readExercise(key)] as const)
}

/**
 * A guest's answers to a sequence, read from their browser now.
 * The queries below hold what the server's preload found, nothing, and hand it to the browser as the page hydrates:
 * a step reads the storage again, on top of their result, which it still awaits so that a save, revalidating them, reaches it.
 */
export function readSequence(ctx: SequenceKey): SavedSequence {
  if (isServer) return {}
  return Object.fromEntries(
    readExercises(ctx).map(([sequencePosition, steps]) => [
      sequencePosition,
      Object.fromEntries(steps.entries()),
    ]),
  )
}

/** A guest's grades in a sequence, read from their browser now, as `readSequence` reads their answers. */
export function readProgress(ctx: SequenceKey): SequenceProgress {
  if (isServer) return {}
  return Object.fromEntries(
    readExercises(ctx).map(([sequencePosition, steps]) => [sequencePosition, gradeExercise(steps)]),
  )
}

export default {
  // A guest's answers are in their browser: the server renders the steps without them.
  fetchSequence: query(async (ctx: SequenceKey) => readSequence(ctx), 'fetchSequence-local'),
  getProgress: query(async (ctx: SequenceKey) => readProgress(ctx), 'getProgress-local'),
  saveStep: async (ctx: StepKey, step: StoredStep) => {
    const steps = readExercise(storageKey(ctx))
    steps[Math.min(ctx.position, steps.length)] = step
    localStorage.setItem(storageKey(ctx), JSON.stringify(steps))
  },
  reset: async (ctx: ExerciseKey) => {
    const [first] = readExercise(storageKey(ctx))
    const steps = first ? [{ ...first, state: {}, submitted: false, correct: undefined }] : []
    localStorage.setItem(storageKey(ctx), JSON.stringify(steps))
  },
} satisfies ExerciseContext
