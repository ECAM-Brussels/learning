import type { StoredStep } from './shape'

/** The steps made by `createStep`, by the `kind` they mark the page with. */
export const kinds = new Map<string, unknown>()

/**
 * Hears each answer that a step made by `createStep` saves, when set:
 * the exercises' tests record them, to check that they still parse and grade the same (`saved.test.ts` in packages/exercises).
 */
export const answerRecorder: { current?: (step: unknown, saved: StoredStep) => void } = {}

/** The step made by `createStep` that rendered an element, such as `Root`, for tests: `undefined` for another. */
export function findStep(element: Element): unknown {
  const kind = element.closest('[data-step]')?.getAttribute('data-step')
  return kind ? kinds.get(kind) : undefined
}
