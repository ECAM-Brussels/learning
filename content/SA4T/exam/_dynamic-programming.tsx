import { Sequence } from '@learning/core'
import type { JSX } from '@solidjs/web/jsx-runtime'
import {
  CanSplit,
  CountChange,
  GridPaths,
  LongestPalindrome,
  Stairs,
} from './_dynamic-programming.step.tsx'

/** The answers to the five questions of session 2, folded away until a student opens them. */
export function Hint(props: {
  subproblems: JSX.Element
  base: JSX.Element
  guess: JSX.Element
  recurrence: JSX.Element
  complexity: JSX.Element
}) {
  return (
    <details class="my-4 rounded-sm border-l-4 border-orange-400 bg-orange-50 px-4 py-2">
      <summary class="cursor-pointer font-semibold">Hint: the five questions</summary>
      <ol class="mt-2 list-decimal space-y-2 pl-6">
        <li>
          <strong>Subproblems</strong>: {props.subproblems}
        </li>
        <li>
          <strong>Base cases</strong>: {props.base}
        </li>
        <li>
          <strong>Guess</strong>: {props.guess}
        </li>
        <li>
          <strong>Recurrence</strong>: {props.recurrence}
        </li>
        <li>
          <strong>Complexity</strong>: {props.complexity}
        </li>
      </ol>
    </details>
  )
}

/** Five exercises like those of session 2, each with the answers to its five questions as a hint. */
export const DynamicProgrammingPractice = () => (
  <Sequence id="sa4t-exam-dynamic-programming">
    <Stairs />
    <GridPaths />
    <CountChange />
    <CanSplit />
    <LongestPalindrome />
  </Sequence>
)
