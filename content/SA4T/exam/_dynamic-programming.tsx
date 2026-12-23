import { Sequence, tex } from '@learning/core'
import { PythonCode } from '@learning/exercises/python/Code'
import type { JSX } from '@solidjs/web/jsx-runtime'
import { dedent } from 'es-toolkit/string'
import { fast } from '../02-dynamic-programming/_tests'

/** The answers to the five questions of session 2, folded away until a student opens them. */
function Hint(props: {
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

const STAIRS = dedent /* python */ `
  from functools import cache

  @cache
  def stairs(n):
      if n < 0:
          return 0
      if n == 0:
          return 1
      return stairs(n - 1) + stairs(n - 2) + stairs(n - 3)
`

const GRID_PATHS = dedent /* python */ `
  from functools import cache

  def grid_paths(grid):
      n, m = len(grid), len(grid[0])
      @cache
      def P(i, j):
          if i == n or j == m or grid[i][j] == 1:
              return 0
          if (i, j) == (n - 1, m - 1):
              return 1
          return P(i + 1, j) + P(i, j + 1)
      return P(0, 0)
`

const COUNT_CHANGE = dedent /* python */ `
  from functools import cache

  def count_change(amount, coins):
      @cache
      def W(i, a):
          if a == 0:
              return 1
          if i == len(coins):
              return 0
          ways = W(i + 1, a)
          if coins[i] <= a:
              ways += W(i, a - coins[i])
          return ways
      return W(0, amount)
`

const CAN_SPLIT = dedent /* python */ `
  from functools import cache

  def can_split(xs):
      total = sum(xs)
      if total % 2:
          return False
      @cache
      def S(i, t):
          if i == len(xs):
              return t == 0
          return S(i + 1, t) or (xs[i] <= t and S(i + 1, t - xs[i]))
      return S(0, total // 2)
`

const LONGEST_PALINDROME = dedent /* python */ `
  from functools import cache

  def longest_palindrome(s):
      @cache
      def L(i, j):
          if i > j:
              return 0
          if i == j:
              return 1
          if s[i] == s[j]:
              return 2 + L(i + 1, j - 1)
          return max(L(i + 1, j), L(i, j - 1))
      return L(0, len(s) - 1)
`

/** Five exercises like those of session 2, each with the answers to its five questions as a hint. */
export const DynamicProgrammingPractice = () => (
  <Sequence id="sa4t-exam-dynamic-programming">
    <PythonCode
      skill="algorithms/dynamic-programming/recurrence"
      prompt={() => (
        <>
          <p>
            You climb a staircase of <code>n</code> steps, 1, 2 or 3 steps at a time. Write{' '}
            <code>stairs(n)</code>, the number of ways to reach the top.
          </p>
          <p>
            <strong>Example</strong>: <code>stairs(3)</code> is 4: 1 + 1 + 1, 1 + 2, 2 + 1 and 3.
          </p>
          <Hint
            subproblems={
              <>
                {tex`S(k)`}, the number of ways to climb {tex`k`} steps, for {tex`k = 0, \ldots, n`}
                : {tex`n + 1`} subproblems.
              </>
            }
            base={
              <>
                {tex`S(0) = 1`} (doing nothing is one way), and {tex`S(k) = 0`} for {tex`k < 0`}.
              </>
            }
            guess={<>the size of the first move: 1, 2 or 3.</>}
            recurrence={tex`S(k) = S(k - 1) + S(k - 2) + S(k - 3)`}
            complexity={
              <>
                {tex`n + 1`} subproblems, {tex`O(1)`} each: {tex`O(n)`}.
              </>
            }
          />
        </>
      )}
      initialCode={dedent /* python */ `
        from functools import cache

        def stairs(n):
            pass
      `}
      tests={(expect) => ({
        'Small staircases': expect
          .function('stairs')
          .toBehaveLike(STAIRS, [
            'stairs(0)',
            'stairs(1)',
            'stairs(2)',
            'stairs(3)',
            'stairs(4)',
            'stairs(10)',
          ]),
        [fast]: expect.function('stairs').toBehaveLike(STAIRS, ['stairs(300)']),
      })}
      solution={{
        code: dedent /* python */ `
          def stairs(n):
              ways = [1, 0, 0]
              for _ in range(n):
                  ways = [sum(ways), ways[0], ways[1]]
              return ways[0]
        `,
      }}
    />
    <PythonCode
      skill="algorithms/dynamic-programming/recurrence"
      prompt={() => (
        <>
          <p>
            A robot crosses a grid from its top left cell to its bottom right one, moving one cell
            right or down at a time; a cell that holds 1 is a wall. Write{' '}
            <code>grid_paths(grid)</code>, the number of ways to cross the grid, a list of rows.
          </p>
          <p>
            <strong>Example</strong>: <code>grid_paths([[0, 0, 0], [0, 1, 0], [0, 0, 0]])</code> is
            2: around the wall, from above or from the left.
          </p>
          <Hint
            subproblems={
              <>
                {tex`P(i, j)`}, the number of ways from cell {tex`(i, j)`} to the bottom right one:{' '}
                {tex`nm`} subproblems.
              </>
            }
            base={
              <>
                0 outside the grid or on a wall; 1 on the bottom right cell, when it isn't a wall.
              </>
            }
            guess={<>the first move: right or down.</>}
            recurrence={tex`P(i, j) = P(i + 1, j) + P(i, j + 1)`}
            complexity={
              <>
                {tex`nm`} subproblems, {tex`O(1)`} each: {tex`O(nm)`}.
              </>
            }
          />
        </>
      )}
      initialCode={dedent /* python */ `
        from functools import cache

        def grid_paths(grid):
            pass
      `}
      tests={(expect) => ({
        'The example': expect
          .function('grid_paths')
          .toBehaveLike(GRID_PATHS, ['grid_paths([[0, 0, 0], [0, 1, 0], [0, 0, 0]])']),
        'One cell, one row, one column': expect
          .function('grid_paths')
          .toBehaveLike(GRID_PATHS, [
            'grid_paths([[0]])',
            'grid_paths([[0, 0, 0, 0]])',
            'grid_paths([[0], [0], [0]])',
          ]),
        'No way through': expect
          .function('grid_paths')
          .toBehaveLike(GRID_PATHS, [
            'grid_paths([[0, 1], [1, 0]])',
            'grid_paths([[0, 0], [0, 1]])',
          ]),
        Walls: expect
          .function('grid_paths')
          .toBehaveLike(GRID_PATHS, [
            'grid_paths([[0, 0, 0, 0], [0, 1, 0, 1], [0, 0, 0, 0], [1, 0, 1, 0]])',
          ]),
        [fast]: expect
          .function('grid_paths')
          .toBehaveLike(GRID_PATHS, ['grid_paths([[0] * 16 for _ in range(16)])']),
      })}
      solution={{
        code: dedent /* python */ `
          def grid_paths(grid):
              n, m = len(grid), len(grid[0])
              ways = [[0] * (m + 1) for _ in range(n + 1)]
              for i in range(n - 1, -1, -1):
                  for j in range(m - 1, -1, -1):
                      if grid[i][j] == 1:
                          ways[i][j] = 0
                      elif (i, j) == (n - 1, m - 1):
                          ways[i][j] = 1
                      else:
                          ways[i][j] = ways[i + 1][j] + ways[i][j + 1]
              return ways[0][0]
        `,
      }}
    />
    <PythonCode
      skill="algorithms/dynamic-programming/recurrence"
      prompt={() => (
        <>
          <p>
            Write <code>count_change(amount, coins)</code>, the number of ways to pay{' '}
            <code>amount</code> with coins of the values in <code>coins</code>, each value as many
            times as needed; the order of the coins doesn't matter.
          </p>
          <p>
            <strong>Example</strong>: <code>count_change(5, [1, 2, 5])</code> is 4: 5, 2 + 2 + 1, 2
            + 1 + 1 + 1 and 1 + 1 + 1 + 1 + 1.
          </p>
          <Hint
            subproblems={
              <>
                {tex`W(i, a)`}, the number of ways to pay {tex`a`} with the coins from index{' '}
                {tex`i`} on: {tex`(k + 1)(A + 1)`} subproblems, for {tex`k`} coins and an amount{' '}
                {tex`A`}.
              </>
            }
            base={
              <>
                {tex`W(i, 0) = 1`}; {tex`W(k, a) = 0`} for {tex`a > 0`}, when no coin is left.
              </>
            }
            guess={
              <>
                coin {tex`i`}: use it once more, or never again. Choosing in this order counts each
                set of coins once.
              </>
            }
            recurrence={
              <>
                {tex`W(i, a) = W(i + 1, a) + W(i, a - c_i)`}, the second term only if{' '}
                {tex`c_i \leq a`}.
              </>
            }
            complexity={
              <>
                {tex`(k + 1)(A + 1)`} subproblems, {tex`O(1)`} each: {tex`O(kA)`}.
              </>
            }
          />
        </>
      )}
      initialCode={dedent /* python */ `
        from functools import cache

        def count_change(amount, coins):
            pass
      `}
      tests={(expect) => ({
        'The example': expect
          .function('count_change')
          .toBehaveLike(COUNT_CHANGE, ['count_change(5, [1, 2, 5])']),
        'Nothing to pay': expect
          .function('count_change')
          .toBehaveLike(COUNT_CHANGE, ['count_change(0, [2, 3])']),
        Impossible: expect
          .function('count_change')
          .toBehaveLike(COUNT_CHANGE, ['count_change(3, [2])', 'count_change(7, [])']),
        'Order does not count': expect
          .function('count_change')
          .toBehaveLike(COUNT_CHANGE, [
            'count_change(10, [5, 2, 1])',
            'count_change(12, [3, 4, 6])',
          ]),
        [fast]: expect
          .function('count_change')
          .toBehaveLike(COUNT_CHANGE, ['count_change(300, [1, 2, 5, 10, 20, 50, 100, 200])']),
      })}
      solution={{
        code: dedent /* python */ `
          def count_change(amount, coins):
              ways = [1] + [0] * amount
              for coin in coins:
                  for total in range(coin, amount + 1):
                      ways[total] += ways[total - coin]
              return ways[amount]
        `,
      }}
    />
    <PythonCode
      skill="algorithms/dynamic-programming/recurrence"
      prompt={() => (
        <>
          <p>
            Write <code>can_split(xs)</code>, which tells whether the positive whole numbers of{' '}
            <code>xs</code> can be split into two groups of the same sum.
          </p>
          <p>
            <strong>Example</strong>: <code>can_split([3, 1, 4, 2, 2])</code> is <code>True</code>:
            4 + 2 = 3 + 1 + 2.
          </p>
          <Hint
            subproblems={
              <>
                {tex`S(i, t)`}: can some of the numbers from index {tex`i`} on add up to {tex`t`}?
                For {tex`t`} from 0 to half the total {tex`s`}: {tex`(n + 1)(s/2 + 1)`} subproblems.
                The answer is {tex`S(0, s/2)`}, when {tex`s`} is even.
              </>
            }
            base={
              <>
                {tex`S(n, t)`} is true only for {tex`t = 0`}: no number is left.
              </>
            }
            guess={<>number {tex`i`}: in the group, or not.</>}
            recurrence={
              <>
                {tex`S(i, t) = S(i + 1, t) \text{ or } S(i + 1, t - x_i)`}, the second only if{' '}
                {tex`x_i \leq t`}.
              </>
            }
            complexity={
              <>
                {tex`O(ns)`} subproblems, {tex`O(1)`} each: {tex`O(ns)`}.
              </>
            }
          />
        </>
      )}
      initialCode={dedent /* python */ `
        from functools import cache

        def can_split(xs):
            pass
      `}
      tests={(expect) => ({
        'The example': expect
          .function('can_split')
          .toBehaveLike(CAN_SPLIT, ['can_split([3, 1, 4, 2, 2])']),
        'An odd total': expect
          .function('can_split')
          .toBehaveLike(CAN_SPLIT, ['can_split([1, 2, 4])']),
        'An even total, but no split': expect
          .function('can_split')
          .toBehaveLike(CAN_SPLIT, ['can_split([2, 10])', 'can_split([1, 1, 1, 7])']),
        'Short lists': expect
          .function('can_split')
          .toBehaveLike(CAN_SPLIT, ['can_split([])', 'can_split([5])', 'can_split([5, 5])']),
        [fast]: expect
          .function('can_split')
          .toBehaveLike(CAN_SPLIT, ['can_split(list(range(1, 31)) + [1001])']),
      })}
      solution={{
        code: dedent /* python */ `
          def can_split(xs):
              total = sum(xs)
              if total % 2 == 1:
                  return False
              reachable = {0}
              for x in xs:
                  reachable |= {s + x for s in reachable if s + x <= total // 2}
              return total // 2 in reachable
        `,
      }}
    />
    <PythonCode
      skill="algorithms/dynamic-programming/recurrence"
      prompt={() => (
        <>
          <p>
            A <strong>palindrome</strong> reads the same both ways, as <code>"kayak"</code>. Write{' '}
            <code>longest_palindrome(s)</code>, the length of the longest palindrome made of letters
            of <code>s</code> kept in order, not necessarily next to each other.
          </p>
          <p>
            <strong>Example</strong>: <code>longest_palindrome("character")</code> is 5:{' '}
            <code>"carac"</code>.
          </p>
          <Hint
            subproblems={
              <>
                {tex`L(i, j)`}, the answer for the letters {tex`s_i, \ldots, s_j`}: {tex`O(n^2)`}{' '}
                subproblems.
              </>
            }
            base={
              <>
                {tex`L(i, i) = 1`}, and {tex`L(i, j) = 0`} for {tex`i > j`}.
              </>
            }
            guess={
              <>
                when {tex`s_i = s_j`}, both ends belong to the palindrome; otherwise, which end to
                leave out.
              </>
            }
            recurrence={
              <>
                {tex`L(i, j) = 2 + L(i + 1, j - 1)`} if {tex`s_i = s_j`}, otherwise{' '}
                {tex`\max(L(i + 1, j), L(i, j - 1))`}.
              </>
            }
            complexity={
              <>
                {tex`O(n^2)`} subproblems, {tex`O(1)`} each: {tex`O(n^2)`}.
              </>
            }
          />
        </>
      )}
      initialCode={dedent /* python */ `
        from functools import cache

        def longest_palindrome(s):
            pass
      `}
      tests={(expect) => ({
        'The example': expect
          .function('longest_palindrome')
          .toBehaveLike(LONGEST_PALINDROME, ['longest_palindrome("character")']),
        'Short words': expect
          .function('longest_palindrome')
          .toBehaveLike(LONGEST_PALINDROME, [
            'longest_palindrome("a")',
            'longest_palindrome("ab")',
            'longest_palindrome("aa")',
            'longest_palindrome("kayak")',
            'longest_palindrome("abcde")',
          ]),
        'Letters far apart': expect
          .function('longest_palindrome')
          .toBehaveLike(LONGEST_PALINDROME, [
            'longest_palindrome("bbbab")',
            'longest_palindrome("agbdba")',
            'longest_palindrome("algorithm")',
          ]),
        [fast]: expect
          .function('longest_palindrome')
          .toBehaveLike(LONGEST_PALINDROME, [
            'longest_palindrome("".join("abcd"[(i * 7919) % 31 % 4] for i in range(60)))',
          ]),
      })}
      solution={{
        code: dedent /* python */ `
          def longest_palindrome(s):
              n = len(s)
              longest = [[0] * (n + 1) for _ in range(n + 1)]
              # longest[i][j]: the longest palindrome in s[i:j]
              for length in range(1, n + 1):
                  for i in range(n - length + 1):
                      j = i + length
                      if length == 1:
                          longest[i][j] = 1
                      elif s[i] == s[j - 1]:
                          longest[i][j] = 2 + longest[i + 1][j - 1]
                      else:
                          longest[i][j] = max(longest[i + 1][j], longest[i][j - 1])
              return longest[0][n]
        `,
      }}
    />
  </Sequence>
)
