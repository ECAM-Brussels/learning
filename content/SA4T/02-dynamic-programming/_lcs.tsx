import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { Lcs, LcsString } from './_lcs.step.tsx'

/** The exercise, its complexity, then its solution rebuilt from parent pointers. */
export const LCS = () => (
  <Sequence id="dp-lcs">
    <Lcs />
    <MultipleChoice
      skill="algorithms/complexity/dynamic-programming"
      prompt={
        <p>
          With memoization, how does the running time of <code>lcs(a, b)</code> grow with the
          lengths {tex`n`} and {tex`m`} of <code>a</code> and <code>b</code>?
        </p>
      }
      choices={{
        A: tex`O(n + m)`,
        B: tex`O(nm)`,
        C: tex`O(nm(n + m))`,
        D: tex`O(2^{n + m})`,
      }}
      answer={'B'}
    />
    <LcsString />
  </Sequence>
)
