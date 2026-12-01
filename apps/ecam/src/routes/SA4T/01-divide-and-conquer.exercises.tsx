import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'
import { For } from 'solid-js'

/** Merge sort on 8 numbers: the splits, down to single numbers, then the merges. */
const mergeSortRows = [
  [[5, 2, 4, 7, 1, 3, 2, 6]],
  [
    [5, 2, 4, 7],
    [1, 3, 2, 6],
  ],
  [
    [5, 2],
    [4, 7],
    [1, 3],
    [2, 6],
  ],
  [[5], [2], [4], [7], [1], [3], [2], [6]],
  [
    [2, 5],
    [4, 7],
    [1, 3],
    [2, 6],
  ],
  [
    [2, 4, 5, 7],
    [1, 2, 3, 6],
  ],
  [[1, 2, 2, 3, 4, 5, 6, 7]],
]

/** The splits and merges of merge sort, the merges in orange, up to `rows` rows. */
export function MergeSortFigure(props: { rows?: number; class?: string }) {
  const cell = 52
  const gap = 36
  const dy = 72
  const rows = () => mergeSortRows.slice(0, props.rows ?? mergeSortRows.length)
  const cells = (groups: number[][], r: number) => {
    const width = 8 * cell + (groups.length - 1) * gap
    let x = 400 - width / 2
    return groups.flatMap((group) => {
      const placed = group.map((value) => ({ value, x: (x += cell) - cell, y: 20 + r * dy }))
      x += gap
      return placed
    })
  }
  return (
    <svg
      viewBox={`56 0 744 ${20 + mergeSortRows.length * dy}`}
      class={['mx-auto', props.class ?? 'h-160']}
    >
      <For each={rows()}>
        {(groups, r) => (
          <>
            <For each={cells(groups, r())}>
              {(placed) => (
                <g>
                  <rect
                    x={placed.x}
                    y={placed.y}
                    width={cell - 6}
                    height={cell - 6}
                    rx="6"
                    fill={r() > 3 ? '#eb811b' : '#f1f5f9'}
                    stroke="#475569"
                  />
                  <text
                    x={placed.x + (cell - 6) / 2}
                    y={placed.y + 32}
                    text-anchor="middle"
                    font-size="24"
                    fill={r() > 3 ? 'white' : '#1e293b'}
                  >
                    {placed.value}
                  </text>
                </g>
              )}
            </For>
            <text x="790" y={20 + r() * dy + 32} text-anchor="end" font-size="20" fill="#64748b">
              {r() === 0 ? '' : r() <= 3 ? 'split' : 'merge'}
            </text>
          </>
        )}
      </For>
    </svg>
  )
}

/** The recursion tree of merge sort: the cost of each call's merge, and what each level adds up to. */
export function RecursionTree() {
  const levels = [
    { label: 'cn', count: 1, sum: 'cn' },
    { label: 'cn/2', count: 2, sum: '2 · cn/2 = cn' },
    { label: 'cn/4', count: 4, sum: '4 · cn/4 = cn' },
    { label: '⋮', count: 0, sum: '⋮' },
    { label: 'c', count: 8, sum: 'n · c = cn' },
  ]
  const x = (j: number, count: number) => 40 + ((j + 0.5) * 560) / count
  const y = (level: number) => 45 + level * 100
  return (
    <svg viewBox="0 0 900 470" class="mx-auto h-110">
      <For each={levels.slice(0, 3)}>
        {(level, i) => (
          <For each={i() < 2 ? Array.from({ length: level.count * 2 }, (_, j) => j) : []}>
            {(j) => (
              <line
                x1={x(j >> 1, level.count)}
                y1={y(i()) + 30}
                x2={x(j, level.count * 2)}
                y2={y(i() + 1) - 40}
                stroke="#94a3b8"
              />
            )}
          </For>
        )}
      </For>
      <For each={levels}>
        {(level, i) => (
          <>
            <For
              each={
                level.count
                  ? Array.from({ length: level.count }, (_, j) => x(j, level.count))
                  : [320]
              }
            >
              {(cx) => (
                <text x={cx} y={y(i()) + 12} text-anchor="middle" font-size="38" fill="#1e293b">
                  {level.label}
                </text>
              )}
            </For>
            <text x="650" y={y(i()) + 12} font-size="38" fill="#eb811b">
              {level.sum}
            </text>
          </>
        )}
      </For>
    </svg>
  )
}

export const MergeByHand = () => (
  <MultipleChoice
    id="dc-merge-by-hand"
    prompt={
      <p>
        <code>merge([1, 4, 7], [2, 3, 9])</code> compares the first numbers left in each list, takes
        the smaller, and so on. How many comparisons does it make?
      </p>
    }
    choices={{ A: '3', B: '5', C: '6', D: '9' }}
    answer={'B'}
  />
)

const MAXIMUM_MODEL = dedent /* python */ `
  def maximum(nums, lo, hi):
      if hi - lo == 1:
          return nums[lo]
      mid = (lo + hi) // 2
      return max(maximum(nums, lo, mid), maximum(nums, mid, hi))
`

/** The exercise, its complexity, then the same with slices. */
export const Maximum = () => (
  <Sequence id="dc-maximum">
    <PythonCode
      prompt={
        <>
          <p>
            Write <code>maximum(nums, lo, hi)</code>, the largest number of <code>nums[lo:hi]</code>
            , which holds at least one number, by divide and conquer.
          </p>
          <p>
            <strong>Example</strong>: <code>maximum([3, 8, 1, 5], 0, 4)</code> is 8, and{' '}
            <code>maximum([3, 8, 1, 5], 2, 4)</code> is 5.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
        def maximum(nums, lo, hi):
            pass
      `}
      tests={(expect) => ({
        'maximum calls itself': expect.code.toCall('maximum'),
        'A single number': expect.function('maximum').toBehaveLike(MAXIMUM_MODEL, [[[7], 0, 1]]),
        'The examples': expect.function('maximum').toBehaveLike(MAXIMUM_MODEL, [
          [[3, 8, 1, 5], 0, 4],
          [[3, 8, 1, 5], 2, 4],
        ]),
        'Part of a list': expect.function('maximum').toBehaveLike(MAXIMUM_MODEL, [
          [[9, 2, 6, 4, 9, 1, 7], 1, 6],
          [[9, 2, 6, 4, 9, 1, 7], 5, 7],
        ]),
        'Negative numbers and odd lengths': expect.function('maximum').toBehaveLike(MAXIMUM_MODEL, [
          [[-4, -2, -9], 0, 3],
          [[5, 3, 8, 8, 2, 7, 1, 0, 6], 0, 9],
        ]),
      })}
    />
    <MultipleChoice
      prompt={
        <p>
          How does the running time of <code>maximum(nums, 0, n)</code> grow with the number{' '}
          {tex`n`} of numbers?
        </p>
      }
      choices={{
        A: tex`O(\log n)`,
        B: tex`O(n)`,
        C: tex`O(n \log n)`,
        D: tex`O(n^2)`,
      }}
      answer={'B'}
    />
    <MultipleChoice
      prompt={
        <p>
          Written with slices instead, <code>max(maximum(nums[:mid]), maximum(nums[mid:]))</code>,
          how does it grow?
        </p>
      }
      choices={{
        A: tex`O(\log n)`,
        B: tex`O(n)`,
        C: tex`O(n \log n)`,
        D: tex`O(n^2)`,
      }}
      answer={'C'}
    />
  </Sequence>
)

const CONTAINS_MODEL = dedent /* python */ `
  def contains(nums, x, lo, hi):
      if lo == hi:
          return False
      mid = (lo + hi) // 2
      if nums[mid] == x:
          return True
      if nums[mid] < x:
          return contains(nums, x, mid + 1, hi)
      return contains(nums, x, lo, mid)
`

// A scan, or slices, takes about a minute on these thousands of searches, far beyond the
// 10 seconds a run may last, whereas halving the bounds takes a fraction of a second.
const MANY_SEARCHES = dedent /* python */ `
  (lambda nums: all(contains(nums, x, 0, len(nums)) == (x % 2 == 0) for x in range(0, 20_000, 7)))(
      list(range(0, 2_000_000, 2))
  )
`

/** The exercise, its complexity, then the same with slices. */
export const BinarySearch = () => (
  <Sequence id="dc-binary-search">
    <PythonCode
      prompt={
        <>
          <p>
            <code>nums</code> is sorted in increasing order. Write{' '}
            <code>contains(nums, x, lo, hi)</code>, which tells whether <code>x</code> is in{' '}
            <code>nums[lo:hi]</code>, by divide and conquer.
          </p>
          <p>
            <strong>Example</strong>: <code>contains([1, 3, 4, 8, 9], 8, 0, 5)</code> is{' '}
            <code>True</code>, and <code>contains([1, 3, 4, 8, 9], 5, 0, 5)</code> is{' '}
            <code>False</code>.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
        def contains(nums, x, lo, hi):
            pass
      `}
      tests={(expect) => ({
        'contains calls itself': expect.code.toCall('contains'),
        'The examples': expect.function('contains').toBehaveLike(CONTAINS_MODEL, [
          [[1, 3, 4, 8, 9], 8, 0, 5],
          [[1, 3, 4, 8, 9], 5, 0, 5],
        ]),
        'An empty part': expect.function('contains').toBehaveLike(CONTAINS_MODEL, [
          [[], 3, 0, 0],
          [[1, 3, 4], 3, 1, 1],
        ]),
        'The first and the last': expect.function('contains').toBehaveLike(CONTAINS_MODEL, [
          [[2, 4, 6, 8, 10, 12], 2, 0, 6],
          [[2, 4, 6, 8, 10, 12], 12, 0, 6],
          [[2, 4, 6, 8, 10, 12], 13, 0, 6],
          [[2, 4, 6, 8, 10, 12], 1, 0, 6],
        ]),
        'Only within lo and hi': expect.function('contains').toBehaveLike(CONTAINS_MODEL, [
          [[2, 4, 6, 8, 10, 12], 2, 1, 6],
          [[2, 4, 6, 8, 10, 12], 12, 0, 5],
          [[2, 4, 6, 8, 10, 12], 8, 2, 4],
        ]),
        'Fast enough on thousands of searches': expect.with(MANY_SEARCHES).toEqual('True'),
      })}
    />
    <MultipleChoice
      prompt={
        <p>
          How does the running time of <code>contains(nums, x, 0, n)</code> grow with the number{' '}
          {tex`n`} of numbers, in the worst case?
        </p>
      }
      choices={{
        A: tex`O(1)`,
        B: tex`O(\log n)`,
        C: tex`O(n)`,
        D: tex`O(n \log n)`,
      }}
      answer={'B'}
    />
    <MultipleChoice
      prompt={
        <p>
          Written with slices instead, <code>contains(nums[mid + 1:], x)</code> or{' '}
          <code>contains(nums[:mid], x)</code>, how does it grow?
        </p>
      }
      choices={{
        A: tex`O(1)`,
        B: tex`O(\log n)`,
        C: tex`O(n)`,
        D: tex`O(n \log n)`,
      }}
      answer={'C'}
    />
  </Sequence>
)

const POWER_MODEL = dedent /* python */ `
  def power(x, n):
      if n == 0:
          return 1
      half = power(x, n // 2)
      if n % 2 == 0:
          return half * half
      return half * half * x
`

/** The exercise, its complexity, then the same with two recursive calls. */
export const Power = () => (
  <Sequence id="dc-power">
    <PythonCode
      prompt={
        <>
          <p>
            Write <code>power(x, n)</code>, {tex`x^n`} for an integer {tex`n \geq 0`}, without{' '}
            <code>**</code> or <code>pow</code>, by divide and conquer.
          </p>
          <p>
            <strong>Example</strong>: <code>power(3, 4)</code> is 81, and <code>power(2, 5)</code>{' '}
            is 32.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
        def power(x, n):
            pass
      `}
      tests={(expect) => ({
        'Neither ** nor pow': expect.code.not.toMatch(/\*\*|\bpow\b/),
        'power calls itself': expect.code.toCall('power'),
        'The examples': expect.function('power').toBehaveLike(POWER_MODEL, [
          [3, 4],
          [2, 5],
        ]),
        'n = 0 and n = 1': expect.function('power').toBehaveLike(POWER_MODEL, [
          [7, 0],
          [7, 1],
        ]),
        'Odd and even exponents': expect.function('power').toBehaveLike(POWER_MODEL, [
          [2, 10],
          [3, 13],
          [-2, 7],
          [1.5, 6],
        ]),
        'Fast enough on n = 10¹⁸': expect
          .function('power')
          .toBehaveLike(POWER_MODEL, ['1, 10 ** 18']),
      })}
    />
    <MultipleChoice
      prompt={
        <p>
          How does the running time of <code>power(x, n)</code> grow with {tex`n`}, counting each
          multiplication as constant time?
        </p>
      }
      choices={{
        A: tex`O(\log n)`,
        B: tex`O(\sqrt n)`,
        C: tex`O(n)`,
        D: tex`O(n \log n)`,
      }}
      answer={'A'}
    />
    <MultipleChoice
      prompt={
        <p>
          Written <code>power(x, n // 2) * power(x, n // 2)</code> instead, with two calls, how does
          it grow?
        </p>
      }
      choices={{
        A: tex`O(\log n)`,
        B: tex`O(\sqrt n)`,
        C: tex`O(n)`,
        D: tex`O(n \log n)`,
      }}
      answer={'C'}
    />
  </Sequence>
)

const INVERSIONS_MODEL = dedent /* python */ `
  def count_inversions(nums):
      def sort(nums):
          if len(nums) <= 1:
              return nums, 0
          mid = len(nums) // 2
          left, count_left = sort(nums[:mid])
          right, count_right = sort(nums[mid:])
          merged, count = [], count_left + count_right
          i = j = 0
          while i < len(left) and j < len(right):
              if left[i] <= right[j]:
                  merged.append(left[i])
                  i += 1
              else:
                  merged.append(right[j])
                  j += 1
                  count += len(left) - i
          return merged + left[i:] + right[j:], count
      return sort(nums)[1]
`

/** The exercise, then its complexity, against comparing every pair. */
export const Inversions = () => (
  <Sequence id="dc-inversions">
    <PythonCode
      prompt={
        <>
          <p>
            An <strong>inversion</strong> of <code>nums</code> is a pair of positions {tex`i < j`}{' '}
            where <code>nums[i] &gt; nums[j]</code>. Write <code>count_inversions(nums)</code>, the
            number of inversions, in {tex`O(n \log n)`}.
          </p>
          <p>
            <strong>Example</strong>: <code>count_inversions([3, 1, 2])</code> is 2: 3 comes before
            1 and before 2.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
        def count_inversions(nums):
            pass
      `}
      tests={(expect) => ({
        'The example': expect
          .function('count_inversions')
          .toBehaveLike(INVERSIONS_MODEL, [[[3, 1, 2]]]),
        'Sorted, and in reverse': expect
          .function('count_inversions')
          .toBehaveLike(INVERSIONS_MODEL, [[[1, 2, 3, 4, 5]], [[5, 4, 3, 2, 1]]]),
        'Empty, and a single number': expect
          .function('count_inversions')
          .toBehaveLike(INVERSIONS_MODEL, [[[]], [[4]]]),
        'Equal numbers are not inversions': expect
          .function('count_inversions')
          .toBehaveLike(INVERSIONS_MODEL, [[[2, 2, 2]], [[3, 1, 3, 1]]]),
        'Longer lists': expect
          .function('count_inversions')
          .toBehaveLike(INVERSIONS_MODEL, [
            [[5, 2, 4, 7, 1, 3, 2, 6]],
            [[8, 1, 9, 3, 3, 7, 0, 2, 6, 5]],
          ]),
        'Fast enough on 50 000 numbers': expect
          .function('count_inversions')
          .toBehaveLike(INVERSIONS_MODEL, ['[i * 7919 % 50_021 for i in range(50_000)]']),
      })}
    />
    <MultipleChoice
      prompt={
        <p>
          Comparing every pair of positions also counts the inversions. How does its running time
          grow with the number {tex`n`} of numbers?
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
  </Sequence>
)
