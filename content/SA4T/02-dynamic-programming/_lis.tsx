import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { Lis, LisSequence } from './_lis.step.tsx'

/** The exercise, its complexity, then its solution rebuilt from parent pointers. */
export const LIS = () => (
  <Sequence id="dp-lis">
    <Lis />
    <MultipleChoice
      skill="algorithms/complexity/dynamic-programming"
      prompt={
        <p>
          With memoization, how does the running time of <code>lis(a)</code> grow with the length{' '}
          {tex`n`} of <code>a</code>?
        </p>
      }
      choices={{
        A: tex`O(n)`,
        B: tex`O(n \log n)`,
        C: tex`O(n^2)`,
        D: tex`O(2^n)`,
      }}
      answer={'C'}
    />
    <LisSequence />
  </Sequence>
)
