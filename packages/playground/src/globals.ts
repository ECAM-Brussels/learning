/**
 * What a page of the playground uses without importing it, in its code as in its components' props:
 * the CAS and the steps' makers of `@learning/core`, `Attempt` for a step's prompt, and Solid's flow components for a feedback.
 * The editor reads their types and documentation from the sources (`types.vite.ts`).
 */
export { Attempt } from '@learning/components'
export {
  constant,
  createDerivedStep,
  createQuestionBank,
  createStep,
  defineQuestion,
  expr,
  formula,
  matrix,
  quantity,
  reaction,
  schemas,
  tex,
  vector,
} from '@learning/core'
export { For, Match, Show, Switch, createMemo, createSignal } from 'solid-js'
