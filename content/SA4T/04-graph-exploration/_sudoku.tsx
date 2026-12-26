import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { For } from 'solid-js'
import { Allowed, Solve } from './_sudoku.step.tsx'

/** The grid of the slides and of the exercise, 0 for an empty cell. */
export const PUZZLE = [
  [5, 3, 0, 0, 7, 0, 0, 0, 0],
  [6, 0, 0, 1, 9, 5, 0, 0, 0],
  [0, 9, 8, 0, 0, 0, 0, 6, 0],
  [8, 0, 0, 0, 6, 0, 0, 0, 3],
  [4, 0, 0, 8, 0, 3, 0, 0, 1],
  [7, 0, 0, 0, 2, 0, 0, 0, 6],
  [0, 6, 0, 0, 0, 0, 2, 8, 0],
  [0, 0, 0, 4, 1, 9, 0, 0, 5],
  [0, 0, 0, 0, 8, 0, 0, 7, 9],
]

/** A grid with no digit at all. */
export const EMPTY = Array.from({ length: 9 }, () => Array<number>(9).fill(0))

/** A solved grid where the top left cell has been emptied and its neighbour changed, so no digit fits there. */
export const NO_SOLUTION = [
  [0, 5, 4, 6, 7, 8, 9, 1, 2],
  [6, 7, 2, 1, 9, 5, 3, 4, 8],
  [1, 9, 8, 3, 4, 2, 5, 6, 7],
  [8, 5, 9, 7, 6, 1, 4, 2, 3],
  [4, 2, 6, 8, 5, 3, 7, 9, 1],
  [7, 1, 3, 9, 2, 4, 8, 5, 6],
  [9, 6, 1, 5, 3, 7, 2, 8, 4],
  [2, 8, 7, 4, 1, 9, 6, 3, 5],
  [3, 4, 5, 2, 8, 6, 1, 7, 9],
]

export function SudokuFigure() {
  return (
    <div class="mx-auto grid w-fit grid-cols-9 border-2 border-slate-700 text-2xl">
      <For each={PUZZLE.flatMap((row, r) => row.map((digit, c) => ({ digit, r, c })))}>
        {(cell) => (
          <div
            class={[
              'flex size-11 items-center justify-center border-slate-300',
              cell.c % 3 === 2 && cell.c < 8 ? 'border-r-2 border-r-slate-700' : 'border-r',
              cell.r % 3 === 2 && cell.r < 8 ? 'border-b-2 border-b-slate-700' : 'border-b',
            ]}
          >
            {cell.digit || ''}
          </div>
        )}
      </For>
    </div>
  )
}

/** Which exploration, the rule, the solver, then its complexity and depth. */
export const Sudoku = () => (
  <Sequence id="graphs-sudoku">
    <MultipleChoice
      skill="algorithms/graphs/dfs"
      prompt={
        <p>
          The vertices of the graph are the grids, partly filled, and an edge goes from a grid to
          each grid with one more digit, allowed by the rules. The solved grids are those without
          empty cells. Which exploration should look for them?
        </p>
      }
      choices={{
        A: 'BFS, since it finds the closest solved grid',
        B: 'DFS, since every solved grid lies at the same depth, and it only remembers the grids on its way',
        C: 'BFS, since DFS could loop forever',
        D: 'Either, they both keep about as many grids in memory',
      }}
      answer={'B'}
    />
    <Allowed />
    <Solve />
    <MultipleChoice
      skill="algorithms/complexity/graphs"
      prompt={
        <p>
          With {tex`k`} empty cells, how many grids can <code>solve</code> try, in the worst case?
        </p>
      }
      choices={{
        A: tex`O(k)`,
        B: tex`O(9k)`,
        C: tex`O(k^9)`,
        D: tex`O(9^k)`,
      }}
      answer={'D'}
    />
    <MultipleChoice
      skill="algorithms/graphs/dfs"
      prompt={
        <p>
          Python stops a recursion deeper than about 1000 calls. How deep can the calls of{' '}
          <code>solve</code> go?
        </p>
      }
      choices={{
        A: 'As deep as the number of empty cells, at most 81',
        B: 'As deep as the number of grids tried',
        C: '9 calls, one per digit',
        D: 'Without limit, if no solution exists',
      }}
      answer={'A'}
    />
  </Sequence>
)
