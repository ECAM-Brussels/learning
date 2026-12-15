/* eslint-disable @typescript-eslint/require-await -- The async interface of ExerciseContext, over memory. */
import { query } from '@solidjs/router'
import type { JSX } from '@solidjs/web'
import { createContext } from 'solid-js'
import type { StoredStep } from './base'
import type { ExerciseContext, StepContext } from './context'

/** What a step's fields hold, as a student types it: LaTeX for an expression, `{ a: 'x', b: '3' }`. */
export type PreviewAnswer = Record<string, unknown>

export type PreviewStore = {
  context: ExerciseContext
  /** The answer submitted for the step at this position, as soon as it shows. */
  answer: (position: number) => PreviewAnswer | undefined
}

export const PreviewContext = createContext<PreviewStore | null>(null)

type Sequence = Record<number, Record<number, StoredStep>>

let previews = 0

/** A context that keeps answers in memory, saving nothing: a preview's, or a step's help's. */
export function createMemoryContext(): ExerciseContext {
  // Each preview caches under its own name: the router keeps a query's results between pages.
  const name = `preview-${++previews}`
  const sequences = new Map<string, Sequence>()
  const makeKey = (ctx: { url: string; sequenceId: string }) => `${ctx.url}:${ctx.sequenceId}`
  const ensureSequence = (ctx: { url: string; sequenceId: string }) => {
    const key = makeKey(ctx)
    if (!sequences.has(key)) sequences.set(key, {})
    return sequences.get(key)!
  }
  return {
    fetchSequence: query(
      async (ctx: Omit<StepContext, 'position' | 'sequencePosition'>) =>
        structuredClone(sequences.get(makeKey(ctx)) ?? {}),
      `${name}-sequence`,
    ),
    getProgress: query(async (ctx: Omit<StepContext, 'position' | 'sequencePosition'>) => {
      const progress: Record<number, boolean | null> = {}
      for (const [position, steps] of Object.entries(sequences.get(makeKey(ctx)) ?? {})) {
        const answered = Object.values(steps).filter((step) => step.submitted)
        if (answered.length === 0) progress[+position] = null
        else if (answered.some((step) => step.correct === false)) progress[+position] = false
        else if (answered.some((step) => step.correct == null)) progress[+position] = null
        else progress[+position] = true
      }
      return progress
    }, `${name}-progress`),
    saveStep: async (ctx, step) => {
      const sequence = ensureSequence(ctx)
      sequence[ctx.sequencePosition] ??= {}
      sequence[ctx.sequencePosition]![ctx.position] = structuredClone(step)
    },
    reset: async (ctx) => {
      const sequence = ensureSequence(ctx)
      const first = sequence[ctx.sequencePosition]?.[0]
      sequence[ctx.sequencePosition] = first
        ? { 0: { ...first, state: {}, submitted: false, correct: undefined } }
        : {}
    },
  }
}

/**
 * Shows the exercise inside as it is after the given answers, without saving anything:
 * answers are kept in memory, until the page is left, so that the reader can go on answering.
 * `answers[i]` is submitted to the step at position `i` as soon as it shows,
 * the exercise at 0, then each step of its remediation, in the order a student meets them;
 * each is graded by the step itself, as a student's would be.
 * Steps inside are left out of the page's list of exercises.
 *
 * @example
 * // Factor after a wrong answer, then a wrong root: its remediation waits for another root.
 * <Preview answers={[{ attempt: '(x+2)(x+3)' }, { root: '1' }]}>
 *   <Factor id="factor-wrong-root" expr="x^2 - 5x + 6" />
 * </Preview>
 */
export function Preview(props: { answers?: PreviewAnswer[]; children: JSX.Element }) {
  const store: PreviewStore = {
    context: createMemoryContext(),
    answer: (position) => props.answers?.[position],
  }
  return <PreviewContext value={store}>{props.children}</PreviewContext>
}
