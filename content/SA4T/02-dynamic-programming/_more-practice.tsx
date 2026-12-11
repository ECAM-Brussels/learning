import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'
import { fast } from './_tests'

const LIS_MODEL = dedent /* python */ `
  from functools import cache

  def lis(a):
      @cache
      def L(i):
          return 1 + max((L(j) for j in range(i + 1, len(a)) if a[j] > a[i]), default=0)
      return max((L(i) for i in range(len(a))), default=0)
`

const LIS_CHECK = dedent /* python */ `
  def check(lis_sequence, a):
      from functools import cache
      @cache
      def best(i):
          return 1 + max((best(j) for j in range(i + 1, len(a)) if a[j] > a[i]), default=0)
      longest = max((best(i) for i in range(len(a))), default=0)
      s = list(lis_sequence(a))
      it = iter(a)
      if not all(x in it for x in s):
          return f"{s} is not a subsequence of {a}"
      if any(x >= y for x, y in zip(s, s[1:])):
          return f"{s} is not increasing"
      if len(s) != longest:
          return f"{s} has length {len(s)}, but the longest has length {longest}"
`

/** The exercise, its complexity, then its solution rebuilt from parent pointers. */
export const LIS = () => (
  <Sequence id="dp-lis">
    <PythonCode
      skill="algorithms/dynamic-programming/recurrence"
      prompt={
        <>
          <p>
            A subsequence of a list keeps some of its elements, in their order. Write{' '}
            <code>lis(a)</code>, the length of the longest subsequence of the list <code>a</code>{' '}
            whose elements strictly increase.
          </p>
          <p>
            <strong>Example</strong>: <code>lis([10, 9, 2, 5, 3, 7, 101, 18])</code> is 4, for{' '}
            <code>[2, 3, 7, 18]</code>.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
      from functools import cache

      def lis(a):
          pass
    `}
      tests={(expect) => ({
        'lis is correct': expect
          .function('lis')
          .toBehaveLike(LIS_MODEL, [
            [[10, 9, 2, 5, 3, 7, 101, 18]],
            [[]],
            [[5, 4, 3]],
            [[1, 2, 2, 3]],
          ]),
        [fast]: expect
          .function('lis')
          .toBehaveLike(LIS_MODEL, [
            [
              [
                2, 2, 5, 8, 4, 5, 12, 11, 8, 11, 14, 11, 16, 14, 14, 15, 19, 20, 18, 20, 20, 25, 25,
                23, 30, 29, 26, 28, 33, 34, 34, 31, 36, 37, 37, 35, 37, 37, 42, 45, 41, 43, 45, 44,
                48, 45, 50, 49, 52, 55, 55, 52, 52, 57, 58, 60, 57, 59, 58, 63,
              ],
            ],
          ]),
      })}
    />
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
    <PythonCode
      skill="algorithms/dynamic-programming/parent-pointers"
      prompt={
        <>
          <p>
            <strong>Parent pointers.</strong> Write <code>lis_sequence(a)</code>, which returns a
            longest increasing subsequence itself, as a list. Remember, for each element, the next
            element of the longest increasing subsequence that starts with it, then follow these
            pointers from the best start.
          </p>
          <p>
            <strong>Example</strong>: <code>lis_sequence([10, 9, 2, 5, 3, 7, 101, 18])</code> can
            return <code>[2, 3, 7, 18]</code> or <code>[2, 5, 7, 101]</code>.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
      from functools import cache

      def lis_sequence(a):
          pass
    `}
      tests={(expect) => ({
        'lis_sequence is defined': expect.function('lis_sequence').toExist(),
        'The example': expect
          .function('lis_sequence')
          .toPass(LIS_CHECK, [[[10, 9, 2, 5, 3, 7, 101, 18]]]),
        'An empty list': expect.function('lis_sequence').toPass(LIS_CHECK, [[[]]]),
        'A long list': expect
          .function('lis_sequence')
          .toPass(LIS_CHECK, [
            [
              [
                2, 2, 5, 8, 4, 5, 12, 11, 8, 11, 14, 11, 16, 14, 14, 15, 19, 20, 18, 20, 20, 25, 25,
                23, 30, 29, 26, 28, 33, 34, 34, 31, 36, 37, 37, 35, 37, 37, 42, 45, 41, 43, 45, 44,
                48, 45, 50, 49, 52, 55, 55, 52, 52, 57, 58, 60, 57, 59, 58, 63,
              ],
            ],
          ]),
      })}
    />
  </Sequence>
)

const LOOT_MODEL = dedent /* python */ `
  from functools import cache

  def max_loot(houses):
      @cache
      def R(i):
          if i >= len(houses):
              return 0
          return max(R(i + 1), houses[i] + R(i + 2))
      return R(0)
`

const LOOT_CHECK = dedent /* python */ `
  def check(loot_houses, houses):
      from functools import cache
      @cache
      def best(i):
          if i >= len(houses):
              return 0
          return max(best(i + 1), houses[i] + best(i + 2))
      robbed = sorted(loot_houses(houses))
      if len(set(robbed)) != len(robbed) or not all(isinstance(i, int) and 0 <= i < len(houses) for i in robbed):
          return f"{robbed} should be distinct indices between 0 and {len(houses) - 1}"
      if any(j - i == 1 for i, j in zip(robbed, robbed[1:])):
          return f"{robbed} contains two neighbouring houses"
      loot = sum(houses[i] for i in robbed)
      if loot != best(0):
          return f"the houses {robbed} give {loot}, but the best is {best(0)}"
`

/** The exercise, its complexity, then its solution rebuilt from parent pointers. */
export const HouseRobber = () => (
  <Sequence id="dp-house-robber">
    <PythonCode
      skill="algorithms/dynamic-programming/recurrence"
      prompt={
        <>
          <p>
            A burglar visits a street of houses, <code>houses[i]</code> being the loot in house{' '}
            <code>i</code>, but robbing two neighbouring houses sets off the alarm. Write{' '}
            <code>max_loot(houses)</code>, the largest loot the burglar can take.
          </p>
          <p>
            <strong>Example</strong>: <code>max_loot([2, 7, 9, 3, 1])</code> is 12, robbing the
            houses 0, 2 and 4: 2 + 9 + 1.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
      from functools import cache

      def max_loot(houses):
          pass
    `}
      tests={(expect) => ({
        'max_loot is correct': expect
          .function('max_loot')
          .toBehaveLike(LOOT_MODEL, [[[2, 7, 9, 3, 1]], [[]], [[5]], [[2, 1, 1, 2]]]),
        [fast]: expect
          .function('max_loot')
          .toBehaveLike(LOOT_MODEL, [
            [
              [
                49, 23, 47, 12, 42, 41, 7, 33, 21, 18, 38, 5, 19, 21, 11, 17, 17, 5, 1, 27, 50, 17,
                27, 1, 4, 7, 16, 2, 20, 8, 7, 44, 36, 37, 23, 21, 50, 30, 39, 41, 42, 46, 40, 3, 26,
                21, 39, 14, 39, 30, 28, 44, 8, 44, 24, 33, 44, 17, 25, 19, 23, 4, 48, 46, 28, 2, 19,
                45, 22, 19, 47, 50, 8, 20, 50, 27, 21, 38, 2, 35,
              ],
            ],
          ]),
      })}
    />
    <MultipleChoice
      skill="algorithms/complexity/dynamic-programming"
      prompt={
        <p>
          With memoization, how does the running time of <code>max_loot</code> grow with the number
          of houses {tex`n`}?
        </p>
      }
      choices={{
        A: tex`O(n)`,
        B: tex`O(n^2)`,
        C: tex`O(2^n)`,
        D: tex`O(n \log n)`,
      }}
      answer={'A'}
    />
    <PythonCode
      skill="algorithms/dynamic-programming/parent-pointers"
      prompt={
        <>
          <p>
            <strong>Parent pointers.</strong> Write <code>loot_houses(houses)</code>, which returns
            the list of the indices of the houses to rob. House <code>i</code> is robbed when
            robbing it, and skipping its neighbour, gives more than leaving it.
          </p>
          <p>
            <strong>Example</strong>: <code>loot_houses([2, 7, 9, 3, 1])</code> returns{' '}
            <code>[0, 2, 4]</code>.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
      from functools import cache

      def loot_houses(houses):
          pass
    `}
      tests={(expect) => ({
        'loot_houses is defined': expect.function('loot_houses').toExist(),
        'The example': expect.function('loot_houses').toPass(LOOT_CHECK, [[[2, 7, 9, 3, 1]]]),
        'Every other house is not always best': expect
          .function('loot_houses')
          .toPass(LOOT_CHECK, [[[2, 1, 1, 2]]]),
        'A long street': expect
          .function('loot_houses')
          .toPass(LOOT_CHECK, [
            [
              [
                49, 23, 47, 12, 42, 41, 7, 33, 21, 18, 38, 5, 19, 21, 11, 17, 17, 5, 1, 27, 50, 17,
                27, 1, 4, 7, 16, 2, 20, 8, 7, 44, 36, 37, 23, 21, 50, 30, 39, 41, 42, 46, 40, 3, 26,
                21, 39, 14, 39, 30, 28, 44, 8, 44, 24, 33, 44, 17, 25, 19, 23, 4, 48, 46, 28, 2, 19,
                45, 22, 19, 47, 50, 8, 20, 50, 27, 21, 38, 2, 35,
              ],
            ],
          ]),
      })}
    />
  </Sequence>
)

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
    />
  </Sequence>
)
