import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'
import { For } from 'solid-js'

/** The grid of the slides and of the exercise, 0 for an empty cell. */
const PUZZLE = [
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

/** A solved grid where the top left cell has been emptied and its neighbour changed, so no digit fits there. */
const NO_SOLUTION = [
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

const ALLOWED_MODEL = dedent /* python */ `
  def allowed(grid, r, c, d):
      if d in grid[r] or d in [grid[i][c] for i in range(9)]:
          return False
      r0, c0 = r - r % 3, c - c % 3
      return all(grid[i][j] != d for i in range(r0, r0 + 3) for j in range(c0, c0 + 3))
`

const SUDOKU_CHECK = dedent /* python */ `
  def check(solve, grid):
      given = [row[:] for row in grid]
      result = solve(grid)
      if result is not True:
          return f"solve returns {result!r} rather than True"
      for r in range(9):
          for c in range(9):
              if given[r][c] and grid[r][c] != given[r][c]:
                  return f"the given digit at row {r}, column {c} has changed"
      boxes = [[grid[r][c] for r in range(r0, r0 + 3) for c in range(c0, c0 + 3)]
               for r0 in (0, 3, 6) for c0 in (0, 3, 6)]
      for group in grid + [list(column) for column in zip(*grid)] + boxes:
          if sorted(group) != list(range(1, 10)):
              return f"the grid is not solved: {grid}"
`

const NO_SOLUTION_CHECK = dedent /* python */ `
  def check(solve, grid):
      result = solve(grid)
      return None if result is False else f"solve returns {result!r} rather than False"
`

/** Which exploration, the rule, the solver, then its complexity and depth. */
export const Sudoku = () => (
  <Sequence id="graphs-sudoku">
    <MultipleChoice
      skill="algorithms/graphs/dfs"
      prompt={() => (
        <p>
          The vertices of the graph are the grids, partly filled, and an edge goes from a grid to
          each grid with one more digit, allowed by the rules. The solved grids are those without
          empty cells. Which exploration should look for them?
        </p>
      )}
      choices={{
        A: 'BFS, since it finds the closest solved grid',
        B: 'DFS, since every solved grid lies at the same depth, and it only remembers the grids on its way',
        C: 'BFS, since DFS could loop forever',
        D: 'Either, they both keep about as many grids in memory',
      }}
      answer={'B'}
    />
    <PythonCode
      skill="algorithms/graphs/dfs"
      prompt={() => (
        <>
          <p>
            A grid is a list of 9 rows, each a list of 9 digits, 0 for an empty cell. Write{' '}
            <code>allowed(grid, r, c, d)</code>, which tells whether the digit <code>d</code> can go
            in the empty cell of row <code>r</code> and column <code>c</code>: it is neither in the
            row, nor in the column, nor in the 3 × 3 box of the cell.
          </p>
          <p>
            <strong>Example</strong>: with the grid of the slides,{' '}
            <code>allowed(grid, 0, 2, 1)</code> is <code>True</code>, and{' '}
            <code>allowed(grid, 0, 2, 9)</code> is <code>False</code>, since 9 is in the box.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
        def allowed(grid, r, c, d):
            pass
      `}
      tests={(expect) => ({
        'The examples': expect.function('allowed').toBehaveLike(ALLOWED_MODEL, [
          [PUZZLE, 0, 2, 1],
          [PUZZLE, 0, 2, 9],
        ]),
        'Already in the row': expect
          .function('allowed')
          .toBehaveLike(ALLOWED_MODEL, [[PUZZLE, 4, 1, 3]]),
        'Already in the column': expect
          .function('allowed')
          .toBehaveLike(ALLOWED_MODEL, [[PUZZLE, 8, 0, 4]]),
        'Already in the box': expect
          .function('allowed')
          .toBehaveLike(ALLOWED_MODEL, [[PUZZLE, 7, 7, 2]]),
        'Allowed elsewhere': expect.function('allowed').toBehaveLike(ALLOWED_MODEL, [
          [PUZZLE, 8, 0, 1],
          [PUZZLE, 4, 4, 5],
          [PUZZLE, 2, 0, 1],
        ]),
      })}
      solution={{
        code: dedent /* python */ `
          def allowed(grid, r, c, d):
              box_r, box_c = r - r % 3, c - c % 3
              box = [grid[i][j] for i in range(box_r, box_r + 3) for j in range(box_c, box_c + 3)]
              column = [row[c] for row in grid]
              return d not in grid[r] and d not in column and d not in box
        `,
      }}
    />
    <PythonCode
      skill="algorithms/graphs/dfs"
      prompt={() => (
        <>
          <p>
            Write <code>solve(grid)</code>, which fills <code>grid</code> by DFS and returns{' '}
            <code>True</code>, or returns <code>False</code> if it has no solution. Find the first
            empty cell, try each allowed digit there and solve the rest; if no digit leads to a
            solution, empty the cell again and return <code>False</code>.
          </p>
          <p>
            <strong>Example</strong>: <code>solve(grid)</code> fills the grid of the slides, whose
            first row becomes <code>[5, 3, 4, 6, 7, 8, 9, 1, 2]</code>.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
        def allowed(grid, r, c, d):
            pass

        def solve(grid):
            pass
      `}
      tests={(expect) => ({
        '`solve` calls itself': expect.code.toCall('solve'),
        'The grid of the slides': expect.function('solve').toPass(SUDOKU_CHECK, [[PUZZLE]]),
        'An empty grid': expect
          .function('solve')
          .toPass(SUDOKU_CHECK, [[Array.from({ length: 9 }, () => Array<number>(9).fill(0))]]),
        'A grid with no solution': expect
          .function('solve')
          .toPass(NO_SOLUTION_CHECK, [[NO_SOLUTION]]),
      })}
      solution={{
        code: dedent /* python */ `
          def allowed(grid, r, c, d):
              box_r, box_c = r - r % 3, c - c % 3
              box = [grid[i][j] for i in range(box_r, box_r + 3) for j in range(box_c, box_c + 3)]
              column = [row[c] for row in grid]
              return d not in grid[r] and d not in column and d not in box

          def solve(grid):
              for r in range(9):
                  for c in range(9):
                      if grid[r][c] == 0:
                          for d in range(1, 10):
                              if allowed(grid, r, c, d):
                                  grid[r][c] = d
                                  if solve(grid):
                                      return True
                          grid[r][c] = 0
                          return False
              return True
        `,
      }}
    />
    <MultipleChoice
      skill="algorithms/complexity/graphs"
      prompt={() => (
        <p>
          With {tex`k`} empty cells, how many grids can <code>solve</code> try, in the worst case?
        </p>
      )}
      choices={{
        A: () => tex`O(k)`,
        B: () => tex`O(9k)`,
        C: () => tex`O(k^9)`,
        D: () => tex`O(9^k)`,
      }}
      answer={'D'}
    />
    <MultipleChoice
      skill="algorithms/graphs/dfs"
      prompt={() => (
        <p>
          Python stops a recursion deeper than about 1000 calls. How deep can the calls of{' '}
          <code>solve</code> go?
        </p>
      )}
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
