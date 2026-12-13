/* eslint-disable @typescript-eslint/require-await -- The async interface of context.remote, over localStorage. */
import { query } from '@solidjs/router'
import { isServer } from '@solidjs/web'
import type { StoredStep } from './base'
import type { ExerciseContext, StepContext } from './context'

const getStorageId = (ctx: Omit<StepContext, 'position'>) =>
  `${ctx.url}:${ctx.sequenceId}:${ctx.sequencePosition}`

export default {
  // A guest's answers are in their browser: the server renders the steps without them.
  fetchSequence: query(async (ctx: Omit<StepContext, 'position' | 'sequencePosition'>) => {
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
  }, 'fetchSequence-local'),
  getProgress: query(async (ctx: Omit<StepContext, 'position' | 'sequencePosition'>) => {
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
  }, 'getProgress-local'),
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
    const firstStep = { ...stored[0], submitted: false, correct: undefined }
    localStorage.setItem(id, JSON.stringify([firstStep]))
  },
} as ExerciseContext
