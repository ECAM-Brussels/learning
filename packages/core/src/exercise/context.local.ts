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

/** Where answers are kept by key: the browser's `localStorage`, or what stands for it, as in the playground's frame. */
export type AnswerStore = {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  keys: () => string[]
}

const browserStore: AnswerStore = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  keys: () => Object.keys(localStorage),
}

/** The steps of an exercise a guest answered, or none when their browser holds something else under its key. */
function readExercise(store: AnswerStore, key: string): StoredStep[] {
  try {
    const parsed = v.safeParse(v.array(SavedRow), JSON.parse(store.getItem(key) ?? '[]'))
    return parsed.success ? parsed.output : []
  } catch {
    return []
  }
}

/** The exercises of a sequence a guest opened, by their position in it. */
function readExercises(store: AnswerStore, ctx: SequenceKey) {
  const prefix = `${ctx.url}:${ctx.sequenceId}:`
  return store
    .keys()
    .filter((key) => key.startsWith(prefix))
    .map((key) => [Number.parseInt(key.slice(prefix.length)), readExercise(store, key)] as const)
}

const readStoredSequence = (store: AnswerStore, ctx: SequenceKey): SavedSequence =>
  Object.fromEntries(
    readExercises(store, ctx).map(([sequencePosition, steps]) => [
      sequencePosition,
      Object.fromEntries(steps.entries()),
    ]),
  )

const readStoredProgress = (store: AnswerStore, ctx: SequenceKey): SequenceProgress =>
  Object.fromEntries(
    readExercises(store, ctx).map(([sequencePosition, steps]) => [
      sequencePosition,
      gradeExercise(steps),
    ]),
  )

/**
 * A guest's answers to a sequence, read from their browser now.
 * The queries below hold what the server's preload found, nothing, and hand it to the browser as the page hydrates:
 * a step reads the storage again, on top of their result, which it still awaits so that a save, revalidating them, reaches it.
 */
export function readSequence(ctx: SequenceKey): SavedSequence {
  if (isServer) return {}
  return readStoredSequence(browserStore, ctx)
}

/** A guest's grades in a sequence, read from their browser now, as `readSequence` reads their answers. */
export function readProgress(ctx: SequenceKey): SequenceProgress {
  if (isServer) return {}
  return readStoredProgress(browserStore, ctx)
}

/**
 * Answers kept in `store`, as a guest's are in their browser, under the router's queries named after `name`.
 * The playground's frame keeps them so, in memory, and hands each change to the page around it.
 */
export function createStoreContext(store: AnswerStore, name: string) {
  return {
    fetchSequence: query(
      async (ctx: SequenceKey) => readStoredSequence(store, ctx),
      `fetchSequence-${name}`,
    ),
    getProgress: query(
      async (ctx: SequenceKey) => readStoredProgress(store, ctx),
      `getProgress-${name}`,
    ),
    saveStep: async (ctx: StepKey, step: StoredStep) => {
      const steps = readExercise(store, storageKey(ctx))
      steps[Math.min(ctx.position, steps.length)] = step
      store.setItem(storageKey(ctx), JSON.stringify(steps))
    },
    reset: async (ctx: ExerciseKey) => {
      const [first] = readExercise(store, storageKey(ctx))
      const steps = first ? [{ ...first, state: {}, submitted: false, correct: undefined }] : []
      store.setItem(storageKey(ctx), JSON.stringify(steps))
    },
  } satisfies ExerciseContext
}

// Its queries go unused: the browser's own above give the server's preload too.
const { saveStep, reset } = createStoreContext(browserStore, 'browser')

export default {
  // A guest's answers are in their browser: the server renders the steps without them.
  fetchSequence: query(async (ctx: SequenceKey) => readSequence(ctx), 'fetchSequence-local'),
  getProgress: query(async (ctx: SequenceKey) => readProgress(ctx), 'getProgress-local'),
  saveStep,
  reset,
} satisfies ExerciseContext
