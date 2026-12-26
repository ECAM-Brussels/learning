import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { MinPathCells, WriteMinPath } from './_min-path.step.tsx'

/** The exercise, its complexity, then its solution rebuilt from parent pointers. */
export const MinPath = () => (
  <Sequence id="dp-min-path">
    <WriteMinPath />
    <MultipleChoice
      skill="algorithms/complexity/dynamic-programming"
      prompt={
        <p>
          With memoization, how does the running time of <code>min_path</code> grow with the number
          of rows {tex`m`} and of columns {tex`n`} of the grid?
        </p>
      }
      choices={{
        A: tex`O(m + n)`,
        B: tex`O(mn(m + n))`,
        C: tex`O(mn)`,
        D: tex`O(2^{m + n})`,
      }}
      answer={'C'}
    />
    <MinPathCells />
  </Sequence>
)
