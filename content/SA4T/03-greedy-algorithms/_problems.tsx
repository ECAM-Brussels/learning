import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'

export const GreedyCoins = () => (
  <MultipleChoice
    skill="algorithms/greedy/design"
    id="greedy-coins-30"
    prompt={() => (
      <p>
        With coins of 1, 10 and 25 cents, a greedy cashier gives 30 cents. How many coins does it
        give, and is it the fewest?
      </p>
    )}
    choices={{
      A: '3 coins, the fewest',
      B: '6 coins, the fewest',
      C: '6 coins, but 3 are enough',
      D: '5 coins, but 3 are enough',
    }}
    answer={'C'}
  />
)

const LARGEST_MODEL = dedent /* python */ `
  from functools import cmp_to_key
  def largest_number(nums):
      def order(a, b):
          return (a + b < b + a) - (a + b > b + a)
      result = "".join(sorted(map(str, nums), key=cmp_to_key(order)))
      return "0" if result.startswith("0") else result
`

/** The exercise, then its complexity. */
export const LargestNumber = () => (
  <Sequence id="greedy-largest-number">
    <PythonCode
      skill="algorithms/greedy/design"
      prompt={() => (
        <>
          <p>
            Write <code>largest_number(nums)</code>, which puts the non-negative integers of{' '}
            <code>nums</code> side by side, in the order that gives the largest number, and returns
            it as a string.
          </p>
          <p>
            <strong>Example</strong>: <code>largest_number([3, 30, 34, 5, 9])</code> returns{' '}
            <code>"9534330"</code>.
          </p>
          <p>
            <strong>Hint</strong>: look up <code>functools.cmp_to_key</code>.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
      from functools import cmp_to_key
      def largest_number(nums):
          pass
    `}
      tests={(expect) => ({
        'The example': expect
          .function('largest_number')
          .toBehaveLike(LARGEST_MODEL, ['largest_number([3, 30, 34, 5, 9])']),
        'Not the largest first: `10` and `2`': expect
          .function('largest_number')
          .toBehaveLike(LARGEST_MODEL, ['largest_number([10, 2])']),
        'Not the strings in decreasing order: `824` and `8247`': expect
          .function('largest_number')
          .toBehaveLike(LARGEST_MODEL, [
            'largest_number([824, 8247])',
            'largest_number([121, 12])',
          ]),
        'Only zeros make `"0"`': expect
          .function('largest_number')
          .toBehaveLike(LARGEST_MODEL, ['largest_number([0, 0])', 'largest_number([0])']),
        'Longer lists': expect
          .function('largest_number')
          .toBehaveLike(LARGEST_MODEL, [
            'largest_number([1, 20, 23, 4, 8])',
            'largest_number([34323, 3432])',
            'largest_number([999999998, 999999997, 999999999])',
          ]),
      })}
      solution={{
        code: dedent /* python */ `
          from functools import cmp_to_key

          def first_is_better(a, b):
              if a + b > b + a:
                  return -1
              if a + b < b + a:
                  return 1
              return 0

          def largest_number(nums):
              texts = sorted((str(n) for n in nums), key=cmp_to_key(first_is_better))
              return "".join(texts).lstrip("0") or "0"
        `,
      }}
    />
    <MultipleChoice
      skill="algorithms/complexity/iterative"
      prompt={() => (
        <p>
          How does the running time of <code>largest_number</code> grow with the number {tex`n`} of
          integers, counting the comparison of two of them as constant time?
        </p>
      )}
      choices={{
        A: () => tex`O(n)`,
        B: () => tex`O(n \log n)`,
        C: () => tex`O(n^2)`,
        D: () => tex`O(n!)`,
      }}
      answer={'B'}
    />
  </Sequence>
)

const FRACTIONAL_MODEL = dedent /* python */ `
  def fractional_knapsack(weights, values, capacity):
      total = 0
      for w, v in sorted(zip(weights, values), key=lambda item: item[1] / item[0], reverse=True):
          take = min(w, capacity)
          total += v * take / w
          capacity -= take
      return total
`

/** The exercise, its complexity, then the same rule on the 0/1 knapsack, where it fails. */
export const FractionalKnapsack = () => (
  <Sequence id="greedy-fractional-knapsack">
    <PythonCode
      skill="algorithms/greedy/design"
      prompt={() => (
        <>
          <p>
            Item <code>i</code> weighs <code>weights[i]</code> and is worth <code>values[i]</code>,
            but this time the thief can take any fraction of an item, for that fraction of its
            value. Write <code>fractional_knapsack(weights, values, capacity)</code>, the largest
            total value the thief can carry, with a total weight of at most <code>capacity</code>.
          </p>
          <p>
            <strong>Example</strong>:{' '}
            <code>fractional_knapsack([10, 20, 30], [60, 100, 120], 50)</code> is 240: the first two
            items whole, worth 60 + 100, then two thirds of the third, worth 80.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
      def fractional_knapsack(weights, values, capacity):
          pass
    `}
      tests={(expect) => ({
        'The example': expect
          .function('fractional_knapsack')
          .toBehaveLike(FRACTIONAL_MODEL, [
            'fractional_knapsack([10, 20, 30], [60, 100, 120], 50)',
          ]),
        'Everything fits': expect
          .function('fractional_knapsack')
          .toBehaveLike(FRACTIONAL_MODEL, ['fractional_knapsack([5, 10], [10, 5], 100)']),
        'Part of a single item': expect
          .function('fractional_knapsack')
          .toBehaveLike(FRACTIONAL_MODEL, ['fractional_knapsack([4], [10], 2)']),
        'No items': expect
          .function('fractional_knapsack')
          .toBehaveLike(FRACTIONAL_MODEL, ['fractional_knapsack([], [], 10)']),
        'Not the most valuable item first': expect
          .function('fractional_knapsack')
          .toBehaveLike(FRACTIONAL_MODEL, [
            'fractional_knapsack([1, 3, 4, 5], [1, 4, 5, 7], 7)',
            'fractional_knapsack([30, 5, 10], [90, 40, 20], 20)',
          ]),
      })}
      solution={{
        code: dedent /* python */ `
          def fractional_knapsack(weights, values, capacity):
              items = sorted(zip(weights, values), key=lambda item: item[1] / item[0], reverse=True)
              total = 0
              for weight, value in items:
                  taken = min(weight, capacity)
                  total += value * taken / weight
                  capacity -= taken
              return total
        `,
      }}
    />
    <MultipleChoice
      skill="algorithms/complexity/iterative"
      prompt={() => (
        <p>
          How does the running time of <code>fractional_knapsack</code> grow with the number of
          items {tex`n`} and the capacity {tex`W`}?
        </p>
      )}
      choices={{
        A: () => tex`O(n)`,
        B: () => tex`O(n \log n)`,
        C: () => tex`O(nW)`,
        D: () => tex`O(2^n)`,
      }}
      answer={'B'}
    />
    <MultipleChoice
      skill="algorithms/greedy/design"
      prompt={() => (
        <p>
          The same rule, the best value per kilogram first, on the 0/1 knapsack of session 2, where
          each item is taken whole or not at all: with weights 10, 20, 30, values 60, 100, 120 and a
          capacity of 50, what does it give?
        </p>
      )}
      choices={{
        A: '220, the best',
        B: '160, but 220 is possible',
        C: '240, the best',
        D: '180, but 220 is possible',
      }}
      answer={'B'}
    />
  </Sequence>
)

const ACTIVITIES_CHECK = dedent /* python */ `
  def check(select_activities, activities):
      pool = [tuple(a) for a in activities]
      chosen = [tuple(a) for a in select_activities(activities)]
      for a in chosen:
          if a not in pool:
              return f"{a} is not one of the activities, or is chosen twice"
          pool.remove(a)
      chosen.sort()
      for a, b in zip(chosen, chosen[1:]):
          if a[1] > b[0]:
              return f"{a} and {b} overlap"
      best, end = 0, float("-inf")
      for start, finish in sorted(activities, key=lambda a: a[1]):
          if start >= end:
              best, end = best + 1, finish
      if len(chosen) != best:
          return f"{len(chosen)} activities are chosen, but {best} can be"
`

const ACTIVITIES = [
  [1, 4],
  [3, 5],
  [0, 6],
  [5, 7],
  [3, 9],
  [5, 9],
  [6, 10],
  [8, 11],
  [8, 12],
  [2, 14],
  [12, 16],
]

/** Which rule, the exercise, then its complexity. */
export const ActivitySelection = () => (
  <Sequence id="greedy-activity-selection">
    <MultipleChoice
      skill="algorithms/greedy/activity-selection"
      prompt={() => (
        <p>
          A room hosts activities, each from a start time to an end time, one at a time. Which
          greedy rule always fits the most activities in the room?
        </p>
      )}
      choices={{
        A: 'The shortest activity first',
        B: 'The activity that starts first',
        C: 'The activity that ends first',
        D: 'The activity that overlaps the fewest others first',
      }}
      answer={'C'}
    />
    <PythonCode
      skill="algorithms/greedy/activity-selection"
      prompt={() => (
        <>
          <p>
            Each activity is a pair <code>(start, end)</code>, and an activity that ends at time{' '}
            <code>t</code> leaves the room free for one that starts at <code>t</code>. Write{' '}
            <code>select_activities(activities)</code>, which returns the list of the activities to
            hold, as many as possible, none of them overlapping.
          </p>
          <p>
            <strong>Example</strong>: of{' '}
            <code>
              [(1, 4), (3, 5), (0, 6), (5, 7), (3, 9), (5, 9), (6, 10), (8, 11), (8, 12), (2, 14),
              (12, 16)]
            </code>
            , it can return <code>[(1, 4), (5, 7), (8, 11), (12, 16)]</code>: any 4 activities that
            don't overlap are right, in any order.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
      def select_activities(activities):
          pass
    `}
      tests={(expect) => ({
        '`select_activities` is defined': expect.function('select_activities').toExist(),
        'The example': expect
          .function('select_activities')
          .toPass(ACTIVITIES_CHECK, [[ACTIVITIES]]),
        'No activities': expect
          .function('select_activities')
          .toPass(ACTIVITIES_CHECK, ['select_activities([])']),
        'Not the one that starts first': expect
          .function('select_activities')
          .toPass(ACTIVITIES_CHECK, ['select_activities([[0, 10], [1, 2], [3, 4]])']),
        'Not the shortest': expect
          .function('select_activities')
          .toPass(ACTIVITIES_CHECK, ['select_activities([[0, 5], [4, 7], [6, 11]])']),
        'One ends when the next starts': expect
          .function('select_activities')
          .toPass(ACTIVITIES_CHECK, ['select_activities([[2, 3], [1, 2], [3, 4]])']),
      })}
      solution={{
        code: dedent /* python */ `
          def select_activities(activities):
              chosen, free_from = [], float("-inf")
              for start, end in sorted(activities, key=lambda activity: activity[1]):
                  if start >= free_from:
                      chosen.append((start, end))
                      free_from = end
              return chosen
        `,
      }}
    />
    <MultipleChoice
      skill="algorithms/complexity/iterative"
      prompt={() => (
        <p>
          How does the running time of <code>select_activities</code> grow with the number {tex`n`}{' '}
          of activities?
        </p>
      )}
      choices={{
        A: () => tex`O(n)`,
        B: () => tex`O(n \log n)`,
        C: () => tex`O(n^2)`,
        D: () => tex`O(2^n)`,
      }}
      answer={'B'}
    />
  </Sequence>
)

const JOBS_MODEL = dedent /* python */ `
  def job_sequencing(deadlines, profits):
      taken = [False] * (len(deadlines) + 1)
      total = 0
      for p, d in sorted(zip(profits, deadlines), reverse=True):
          for t in range(min(d, len(deadlines)), 0, -1):
              if not taken[t]:
                  taken[t] = True
                  total += p
                  break
      return total
`

/** The exercise, then its complexity. */
export const JobSequencing = () => (
  <Sequence id="greedy-job-sequencing">
    <PythonCode
      skill="algorithms/greedy/design"
      prompt={() => (
        <>
          <p>
            Job <code>i</code> takes one unit of time, must be done by the time{' '}
            <code>deadlines[i]</code>, and then earns <code>profits[i]</code>. Starting at time 0,
            one job at a time, the slots are 1, 2, 3, …: a job of deadline 2 can take the slot 1 or
            the slot 2. Write <code>job_sequencing(deadlines, profits)</code>, the largest total
            profit.
          </p>
          <p>
            <strong>Example</strong>:{' '}
            <code>job_sequencing([2, 1, 2, 1, 3], [100, 19, 27, 25, 15])</code> is 142: the jobs of
            profits 27, 100 and 15 in the slots 1, 2 and 3.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
      def job_sequencing(deadlines, profits):
          pass
    `}
      tests={(expect) => ({
        'The example': expect
          .function('job_sequencing')
          .toBehaveLike(JOBS_MODEL, ['job_sequencing([2, 1, 2, 1, 3], [100, 19, 27, 25, 15])']),
        'No jobs': expect
          .function('job_sequencing')
          .toBehaveLike(JOBS_MODEL, ['job_sequencing([], [])']),
        'A deadline beyond the number of jobs': expect
          .function('job_sequencing')
          .toBehaveLike(JOBS_MODEL, ['job_sequencing([5], [10])']),
        'Only one job fits in the first slot': expect
          .function('job_sequencing')
          .toBehaveLike(JOBS_MODEL, [
            'job_sequencing([1, 1, 1], [5, 10, 3])',
            'job_sequencing([4, 1, 1, 1], [20, 10, 40, 30])',
          ]),
        'More jobs': expect
          .function('job_sequencing')
          .toBehaveLike(JOBS_MODEL, [
            'job_sequencing([3, 1, 2, 4, 2, 3, 1, 5, 4, 2], [35, 30, 25, 20, 15, 12, 10, 8, 5, 3])',
          ]),
      })}
      solution={{
        code: dedent /* python */ `
          def job_sequencing(deadlines, profits):
              taken = set()
              total = 0
              for profit, deadline in sorted(zip(profits, deadlines), reverse=True):
                  for slot in range(deadline, 0, -1):
                      if slot not in taken:
                          taken.add(slot)
                          total += profit
                          break
              return total
        `,
      }}
    />
    <MultipleChoice
      skill="algorithms/complexity/iterative"
      prompt={() => (
        <p>
          When each job looks for its slot by going back one slot at a time from its deadline, how
          does the running time of <code>job_sequencing</code> grow, in the worst case, with the
          number {tex`n`} of jobs?
        </p>
      )}
      choices={{
        A: () => tex`O(n)`,
        B: () => tex`O(n \log n)`,
        C: () => tex`O(n^2)`,
        D: () => tex`O(2^n)`,
      }}
      answer={'C'}
    />
  </Sequence>
)
