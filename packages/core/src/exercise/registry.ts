import type { Component } from 'solid-js'
import type { StepSchema } from './stepProps'
import type { StoredStep } from './storedStep'

/**
 * A step made by `createStep`, whatever its data and inputs:
 * what the tests compare with `toBe`, and read the schema of.
 */
export type AnyStep = Component<never> & { config: { schema: StepSchema } }

/** The steps made by `createStep`, by the `kind` they mark the page with. */
export const kinds = new Map<string, AnyStep>()

/**
 * Hears each answer that a step made by `createStep` saves, when set:
 * the exercises' tests record them, to check that they still parse and grade the same (`saved.test.ts` in packages/exercises).
 */
export const answerRecorder: { current?: (step: AnyStep, saved: StoredStep) => void } = {}

/** The step made by `createStep` that rendered an element, such as `Root`, for tests: `undefined` for another. */
export function findStep(element: Element): AnyStep | undefined {
  const kind = element.closest('[data-step]')?.getAttribute('data-step')
  return kind ? kinds.get(kind) : undefined
}
