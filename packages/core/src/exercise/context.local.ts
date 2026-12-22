/* eslint-disable @typescript-eslint/require-await -- The async interface of context.remote, over localStorage. */
import { query } from '@solidjs/router'
import { isServer } from '@solidjs/web'
import type { ExerciseContext, StepContext } from './context'
import type { StoredStep } from './shape'

const getStorageId = (ctx: Omit<StepContext, 'position'>) =>
  `${ctx.url}:${ctx.sequenceId}:${ctx.sequencePosition}`

type SequenceKey = Omit<StepContext, 'position' | 'sequencePosition'>

/**
 * A guest's answers to a sequence, read from their browser now.
 * The queries below hold what the server's preload found, nothing, and hand it to the browser as the page hydrates:
 * a step reads the storage again, on top of their result, which it still awaits so that a save, revalidating them, reaches it.
 */
export function readSequence(ctx: SequenceKey) {
  if (isServer) return {}
  const prefix = `${ctx.url}:${ctx.sequenceId}:`
  return Object.keys(localStorage)
    .filter((key) => key.startsWith(prefix))
    .flatMap((key) => {
      const sequencePosition = Number.parseInt(key.slice(prefix.length))
      const steps = JSON.parse(localStorage.getItem(key) ?? '[]') as StoredStep[]
      return steps.map((step, position) => [sequencePosition, position, step] as const)
    })
    .reduce<Record<number, Record<number, StoredStep>>>(
      (sequence, [sequencePosition, position, step]) => {
        sequence[sequencePosition] ??= {}
        sequence[sequencePosition][position] = step
        return sequence
      },
      {},
    )
}

/** A guest's grades in a sequence, read from their browser now, as `readSequence` reads their answers. */
export function readProgress(ctx: SequenceKey) {
  if (isServer) return {}
  const prefix = `${ctx.url}:${ctx.sequenceId}:`
  return Object.fromEntries(
    Object.keys(localStorage)
      .filter((k) => k.startsWith(prefix))
      .map((k): [number, boolean | null | undefined] => {
        const exercise = JSON.parse(localStorage.getItem(k) ?? '[]') as StoredStep[]
        const filledIn = exercise.filter((part) => part.submitted)
        const index = Number.parseInt(k.split(':').at(-1)!)
        let correct: boolean | null | undefined
        if (filledIn.length === 0) correct = null
        else if (exercise.some((part) => part.correct === false)) correct = false
        else if (exercise.some((part) => part.correct === null)) correct = null
        else correct = true
        return [index, correct]
      })
      .filter(([, correct]) => correct !== undefined),
  )
}

export default {
  // A guest's answers are in their browser: the server renders the steps without them.
  fetchSequence: query(async (ctx: SequenceKey) => readSequence(ctx), 'fetchSequence-local'),
  getProgress: query(async (ctx: SequenceKey) => readProgress(ctx), 'getProgress-local'),
  saveStep: async (ctx: StepContext, step: StoredStep) => {
    const id = getStorageId(ctx)
    const stored = JSON.parse(localStorage.getItem(id) ?? '[]') as StoredStep[]
    if (ctx.position >= stored.length) stored.push(step)
    else stored[ctx.position] = step
    localStorage.setItem(id, JSON.stringify(stored))
  },
  reset: async (ctx: Omit<StepContext, 'position'>) => {
    const id = getStorageId(ctx)
    const stored = JSON.parse(localStorage.getItem(id) ?? '[]') as StoredStep[]
    const firstStep = { ...stored[0], state: {}, submitted: false, correct: undefined }
    localStorage.setItem(id, JSON.stringify([firstStep]))
  },
} as ExerciseContext
