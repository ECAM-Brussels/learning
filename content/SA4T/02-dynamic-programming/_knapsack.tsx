import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { KnapsackItems, WriteKnapsack } from './_knapsack.step.tsx'

/** The exercise, its complexity, then its solution rebuilt from parent pointers. */
export const Knapsack = () => (
  <Sequence id="dp-knapsack">
    <WriteKnapsack />
    <MultipleChoice
      skill="algorithms/complexity/dynamic-programming"
      prompt={
        <p>
          With memoization, how does the running time of <code>knapsack</code> grow with the number
          of items {tex`n`} and the capacity {tex`W`}?
        </p>
      }
      choices={{
        A: tex`O(n)`,
        B: tex`O(2^n)`,
        C: tex`O(nW)`,
        D: tex`O(n^2 W)`,
      }}
      answer={'C'}
    />
    <KnapsackItems />
  </Sequence>
)
