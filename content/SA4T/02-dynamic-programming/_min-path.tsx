import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'
import { fast } from './_tests'

const PATH_MODEL = dedent /* python */ `
  from functools import cache

  def min_path(grid):
      m, n = len(grid), len(grid[0])
      @cache
      def P(i, j):
          if i == m - 1 and j == n - 1:
              return grid[i][j]
          options = []
          if i + 1 < m:
              options.append(P(i + 1, j))
          if j + 1 < n:
              options.append(P(i, j + 1))
          return grid[i][j] + min(options)
      return P(0, 0)
`

const PATH_CHECK = dedent /* python */ `
  def check(min_path_cells, grid):
      from functools import cache
      m, n = len(grid), len(grid[0])
      @cache
      def best(i, j):
          if i == m - 1 and j == n - 1:
              return grid[i][j]
          options = []
          if i + 1 < m:
              options.append(best(i + 1, j))
          if j + 1 < n:
              options.append(best(i, j + 1))
          return grid[i][j] + min(options)
      cells = [tuple(cell) for cell in min_path_cells(grid)]
      if not cells or cells[0] != (0, 0) or cells[-1] != (m - 1, n - 1):
          return f"the path should go from (0, 0) to {(m - 1, n - 1)}: {cells}"
      for (i, j), (k, l) in zip(cells, cells[1:]):
          if (k - i, l - j) not in ((1, 0), (0, 1)):
              return f"the path goes from {(i, j)} to {(k, l)}, which is neither right nor down"
      cost = sum(grid[i][j] for i, j in cells)
      if cost != best(0, 0):
          return f"the path costs {cost}, but the cheapest costs {best(0, 0)}"
`

/** The exercise, its complexity, then its solution rebuilt from parent pointers. */
export const MinPath = () => (
  <Sequence id="dp-min-path">
    <PythonCode
      skill="algorithms/dynamic-programming/recurrence"
      prompt={
        <>
          <p>
            A robot crosses a grid from the top-left cell to the bottom-right cell, moving one cell
            right or down at a time, and pays <code>grid[i][j]</code> for each cell it enters, the
            first and the last included. Write <code>min_path(grid)</code>, the cost of the cheapest
            path.
          </p>
          <p>
            <strong>Example</strong>: <code>min_path([[1, 3, 1], [1, 5, 1], [4, 2, 1]])</code> is 7,
            going right, right, down, down: 1 + 3 + 1 + 1 + 1.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
      from functools import cache

      def min_path(grid):
          pass
    `}
      tests={(expect) => ({
        'min_path is correct': expect.function('min_path').toBehaveLike(PATH_MODEL, [
          [
            [
              [1, 3, 1],
              [1, 5, 1],
              [4, 2, 1],
            ],
          ],
          [[[5]]],
          [
            [
              [1, 2, 3],
              [4, 5, 6],
            ],
          ],
        ]),
        [fast]: expect.function('min_path').toBehaveLike(PATH_MODEL, [
          [
            [
              [6, 4, 9, 1, 2, 3, 2, 2, 1, 3, 9, 6, 5, 1, 7],
              [3, 6, 7, 7, 7, 4, 7, 4, 3, 3, 9, 1, 9, 9, 7],
              [5, 3, 4, 1, 1, 5, 9, 8, 7, 5, 6, 3, 2, 3, 9],
              [1, 9, 5, 6, 9, 6, 1, 1, 4, 8, 1, 4, 9, 3, 7],
              [6, 4, 9, 5, 6, 4, 6, 6, 8, 8, 9, 8, 5, 4, 3],
              [7, 3, 8, 1, 6, 9, 7, 1, 3, 2, 5, 6, 9, 5, 3],
              [2, 1, 9, 4, 5, 1, 7, 7, 9, 9, 3, 9, 2, 2, 3],
              [7, 6, 9, 5, 5, 1, 4, 3, 5, 5, 9, 5, 6, 3, 7],
              [4, 1, 8, 7, 6, 9, 3, 9, 1, 3, 6, 9, 3, 3, 1],
              [2, 9, 1, 6, 2, 6, 5, 4, 9, 3, 4, 3, 2, 6, 8],
              [2, 2, 7, 5, 5, 2, 6, 8, 8, 2, 9, 9, 4, 6, 8],
              [6, 2, 2, 2, 8, 5, 5, 4, 3, 6, 7, 9, 9, 6, 6],
              [8, 7, 6, 3, 4, 8, 4, 6, 6, 7, 7, 4, 3, 8, 3],
              [7, 5, 6, 2, 6, 5, 8, 5, 3, 9, 5, 4, 6, 3, 9],
              [2, 5, 5, 8, 7, 7, 1, 9, 6, 7, 6, 2, 8, 9, 9],
            ],
          ],
        ]),
      })}
      solution={{
        code: dedent /* python */ `
          def cost_from(grid):
              # cost[i][j]: the cheapest cost from cell (i, j) to the bottom right, both included
              m, n = len(grid), len(grid[0])
              cost = [[0] * n for _ in range(m)]
              for i in range(m - 1, -1, -1):
                  for j in range(n - 1, -1, -1):
                      nexts = [cost[k][l] for k, l in ((i + 1, j), (i, j + 1)) if k < m and l < n]
                      cost[i][j] = grid[i][j] + (min(nexts) if nexts else 0)
              return cost

          def min_path(grid):
              return cost_from(grid)[0][0]
        `,
      }}
    />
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
    <PythonCode
      skill="algorithms/dynamic-programming/parent-pointers"
      prompt={
        <>
          <p>
            <strong>Parent pointers.</strong> Write <code>min_path_cells(grid)</code>, which returns
            the cheapest path as the list of the cells <code>(i, j)</code> it visits, from{' '}
            <code>(0, 0)</code> to the bottom-right cell. Remember the best move from each cell,
            right or down, then follow these moves from the top left.
          </p>
          <p>
            <strong>Example</strong>: <code>min_path_cells([[1, 3, 1], [1, 5, 1], [4, 2, 1]])</code>{' '}
            returns <code>[(0, 0), (0, 1), (0, 2), (1, 2), (2, 2)]</code>.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
      from functools import cache

      def min_path_cells(grid):
          pass
    `}
      tests={(expect) => ({
        'min_path_cells is defined': expect.function('min_path_cells').toExist(),
        'The example': expect.function('min_path_cells').toPass(PATH_CHECK, [
          [
            [
              [1, 3, 1],
              [1, 5, 1],
              [4, 2, 1],
            ],
          ],
        ]),
        'A single cell': expect.function('min_path_cells').toPass(PATH_CHECK, [[[[5]]]]),
        'A 15 × 15 grid': expect.function('min_path_cells').toPass(PATH_CHECK, [
          [
            [
              [6, 4, 9, 1, 2, 3, 2, 2, 1, 3, 9, 6, 5, 1, 7],
              [3, 6, 7, 7, 7, 4, 7, 4, 3, 3, 9, 1, 9, 9, 7],
              [5, 3, 4, 1, 1, 5, 9, 8, 7, 5, 6, 3, 2, 3, 9],
              [1, 9, 5, 6, 9, 6, 1, 1, 4, 8, 1, 4, 9, 3, 7],
              [6, 4, 9, 5, 6, 4, 6, 6, 8, 8, 9, 8, 5, 4, 3],
              [7, 3, 8, 1, 6, 9, 7, 1, 3, 2, 5, 6, 9, 5, 3],
              [2, 1, 9, 4, 5, 1, 7, 7, 9, 9, 3, 9, 2, 2, 3],
              [7, 6, 9, 5, 5, 1, 4, 3, 5, 5, 9, 5, 6, 3, 7],
              [4, 1, 8, 7, 6, 9, 3, 9, 1, 3, 6, 9, 3, 3, 1],
              [2, 9, 1, 6, 2, 6, 5, 4, 9, 3, 4, 3, 2, 6, 8],
              [2, 2, 7, 5, 5, 2, 6, 8, 8, 2, 9, 9, 4, 6, 8],
              [6, 2, 2, 2, 8, 5, 5, 4, 3, 6, 7, 9, 9, 6, 6],
              [8, 7, 6, 3, 4, 8, 4, 6, 6, 7, 7, 4, 3, 8, 3],
              [7, 5, 6, 2, 6, 5, 8, 5, 3, 9, 5, 4, 6, 3, 9],
              [2, 5, 5, 8, 7, 7, 1, 9, 6, 7, 6, 2, 8, 9, 9],
            ],
          ],
        ]),
      })}
      solution={{
        code: dedent /* python */ `
          def cost_from(grid):
              # cost[i][j]: the cheapest cost from cell (i, j) to the bottom right, both included
              m, n = len(grid), len(grid[0])
              cost = [[0] * n for _ in range(m)]
              for i in range(m - 1, -1, -1):
                  for j in range(n - 1, -1, -1):
                      nexts = [cost[k][l] for k, l in ((i + 1, j), (i, j + 1)) if k < m and l < n]
                      cost[i][j] = grid[i][j] + (min(nexts) if nexts else 0)
              return cost

          def min_path_cells(grid):
              cost = cost_from(grid)
              m, n = len(grid), len(grid[0])
              i, j = 0, 0
              cells = [(0, 0)]
              while (i, j) != (m - 1, n - 1):
                  if j + 1 == n or (i + 1 < m and cost[i + 1][j] <= cost[i][j + 1]):
                      i += 1
                  else:
                      j += 1
                  cells.append((i, j))
              return cells
        `,
      }}
    />
  </Sequence>
)
