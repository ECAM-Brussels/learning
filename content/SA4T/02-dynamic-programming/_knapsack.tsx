import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'
import { fast } from './_tests'

const KNAPSACK_MODEL = dedent /* python */ `
  from functools import cache

  def knapsack(weights, values, capacity):
      @cache
      def K(i, c):
          if i == len(weights):
              return 0
          best = K(i + 1, c)
          if weights[i] <= c:
              best = max(best, values[i] + K(i + 1, c - weights[i]))
          return best
      return K(0, capacity)
`

const KNAPSACK_CHECK = dedent /* python */ `
  def check(knapsack_items, weights, values, capacity):
      from functools import cache
      @cache
      def best(i, c):
          if i == len(weights):
              return 0
          result = best(i + 1, c)
          if weights[i] <= c:
              result = max(result, values[i] + best(i + 1, c - weights[i]))
          return result
      items = list(knapsack_items(weights, values, capacity))
      if len(set(items)) != len(items) or not all(isinstance(i, int) and 0 <= i < len(weights) for i in items):
          return f"{items} should be distinct indices between 0 and {len(weights) - 1}"
      weight = sum(weights[i] for i in items)
      if weight > capacity:
          return f"the items {items} weigh {weight}, more than the capacity {capacity}"
      value = sum(values[i] for i in items)
      if value != best(0, capacity):
          return f"the items {items} are worth {value}, but the best is {best(0, capacity)}"
`

/** The exercise, its complexity, then its solution rebuilt from parent pointers. */
export const Knapsack = () => (
  <Sequence id="dp-knapsack">
    <PythonCode
      skill="algorithms/dynamic-programming/recurrence"
      prompt={
        <>
          <p>
            Item <code>i</code> weighs <code>weights[i]</code> and is worth <code>values[i]</code>.
            Write <code>knapsack(weights, values, capacity)</code>, the largest total value of items
            whose total weight is at most <code>capacity</code>, each item taken at most once.
          </p>
          <p>
            <strong>Example</strong>: <code>knapsack([1, 3, 4, 5], [1, 4, 5, 7], 7)</code> is 9: the
            items of weights 3 and 4 weigh 7 and are worth 4 + 5.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
      from functools import cache

      def knapsack(weights, values, capacity):
          pass
    `}
      tests={(expect) => ({
        'knapsack is correct': expect.function('knapsack').toBehaveLike(KNAPSACK_MODEL, [
          [[1, 3, 4, 5], [1, 4, 5, 7], 7],
          [[10, 20, 30], [60, 100, 120], 50],
          [[5], [10], 4],
          [[], [], 10],
        ]),
        [fast]: expect
          .function('knapsack')
          .toBehaveLike(KNAPSACK_MODEL, [
            [
              [
                40, 7, 23, 25, 34, 11, 33, 37, 21, 33, 16, 32, 35, 9, 22, 36, 28, 11, 17, 31, 14,
                33, 5, 10, 5, 33, 39, 10, 17, 20,
              ],
              [
                25, 89, 15, 79, 44, 95, 91, 55, 29, 10, 50, 95, 84, 83, 72, 98, 27, 79, 38, 70, 85,
                26, 86, 98, 74, 47, 20, 63, 95, 30,
              ],
              400,
            ],
          ]),
      })}
      solution={{
        code: dedent /* python */ `
          def knapsack(weights, values, capacity):
              best = [0] * (capacity + 1)
              for weight, value in zip(weights, values):
                  for c in range(capacity, weight - 1, -1):
                      best[c] = max(best[c], best[c - weight] + value)
              return best[capacity]
        `,
      }}
    />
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
    <PythonCode
      skill="algorithms/dynamic-programming/parent-pointers"
      prompt={
        <>
          <p>
            <strong>Parent pointers.</strong> Write{' '}
            <code>knapsack_items(weights, values, capacity)</code>, which returns the list of the
            indices of the items to take. Item <code>i</code> is taken when taking it gives a better
            value than leaving it, with the capacity left at that point.
          </p>
          <p>
            <strong>Example</strong>: <code>knapsack_items([1, 3, 4, 5], [1, 4, 5, 7], 7)</code>{' '}
            returns <code>[1, 2]</code>, the items of weights 3 and 4, in any order.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
      from functools import cache

      def knapsack_items(weights, values, capacity):
          pass
    `}
      tests={(expect) => ({
        'knapsack_items is defined': expect.function('knapsack_items').toExist(),
        'A small knapsack': expect
          .function('knapsack_items')
          .toPass(KNAPSACK_CHECK, [[[1, 3, 4, 5], [1, 4, 5, 7], 7]]),
        'The best value is not the most valuable item first': expect
          .function('knapsack_items')
          .toPass(KNAPSACK_CHECK, [[[10, 20, 30], [60, 100, 120], 50]]),
        'Thirty items': expect
          .function('knapsack_items')
          .toPass(KNAPSACK_CHECK, [
            [
              [
                40, 7, 23, 25, 34, 11, 33, 37, 21, 33, 16, 32, 35, 9, 22, 36, 28, 11, 17, 31, 14,
                33, 5, 10, 5, 33, 39, 10, 17, 20,
              ],
              [
                25, 89, 15, 79, 44, 95, 91, 55, 29, 10, 50, 95, 84, 83, 72, 98, 27, 79, 38, 70, 85,
                26, 86, 98, 74, 47, 20, 63, 95, 30,
              ],
              400,
            ],
          ]),
      })}
      solution={{
        code: dedent /* python */ `
          from functools import cache

          def knapsack_items(weights, values, capacity):
              @cache
              def best(i, c):
                  if i == len(weights):
                      return 0
                  skip = best(i + 1, c)
                  if weights[i] <= c:
                      return max(skip, values[i] + best(i + 1, c - weights[i]))
                  return skip

              items, c = [], capacity
              for i in range(len(weights)):
                  if weights[i] <= c and values[i] + best(i + 1, c - weights[i]) > best(i + 1, c):
                      items.append(i)
                      c -= weights[i]
              return items
        `,
      }}
    />
  </Sequence>
)
