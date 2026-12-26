import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { EditPath, WriteEditDistance } from './_edit-distance.step.tsx'

/** The exercise, its complexity, then its solution rebuilt from parent pointers. */
export const EditDistance = () => (
  <Sequence id="dp-edit-distance">
    <WriteEditDistance />
    <MultipleChoice
      skill="algorithms/complexity/dynamic-programming"
      prompt={
        <p>
          With memoization, how does the running time of <code>edit_distance(a, b)</code> grow with
          the lengths {tex`n`} and {tex`m`} of <code>a</code> and <code>b</code>?
        </p>
      }
      choices={{
        A: tex`O(n + m)`,
        B: tex`O(nm \min(n, m))`,
        C: tex`O(3^{n + m})`,
        D: tex`O(nm)`,
      }}
      answer={'D'}
    />
    <EditPath />
  </Sequence>
)
