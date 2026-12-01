import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'
import { For, Show } from 'solid-js'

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

/**
 * The recursion tree of merge sort, drawn as in CLRS:
 * step 1 and 2 expand T(n) one level at a time, step 3 shows the whole tree, its height and its total.
 */
export function RecursionTree(props: { step: 1 | 2 | 3 }) {
  const x = (j: number, count: number) => 100 + ((j + 0.5) * 520) / count
  const ys = [50, 150, 250]
  const labels = () =>
    ({
      1: ['cn', 'T(n/2)'],
      2: ['cn', 'cn/2', 'T(n/4)'],
      3: ['cn', 'cn/2', 'cn/4'],
    })[props.step]
  const nodes = () =>
    labels().flatMap((label, level) =>
      Array.from({ length: 2 ** level }, (_, j) => ({ label, level, j, x: x(j, 2 ** level) })),
    )
  const edges = () =>
    nodes()
      .filter((node) => node.level > 0)
      .map((node) => ({ x1: x(node.j >> 1, 2 ** (node.level - 1)), x2: node.x, level: node.level }))
  const sums = ['cn', 'cn', 'cn', '⋮', 'cn']
  const leaves = Array.from({ length: 8 }, (_, j) => x(j, 8))
  const heights = { 1: 180, 2: 280, 3: 500 }
  return (
    <svg
      viewBox={`0 20 960 ${heights[props.step]}`}
      class="mx-auto"
      style={{ height: `${(heights[props.step] / 500) * 32.5}rem` }}
    >
      <For each={edges()}>
        {(edge) => (
          <line
            x1={edge.x1}
            y1={ys[edge.level - 1]! + 14}
            x2={edge.x2}
            y2={ys[edge.level]! - 30}
            stroke="#94a3b8"
          />
        )}
      </For>
      <For each={nodes()}>
        {(node) => (
          <text
            x={node.x}
            y={ys[node.level]! + 10}
            text-anchor="middle"
            font-size="32"
            fill="#1e293b"
          >
            {node.label}
          </text>
        )}
      </For>
      <Show when={props.step === 3}>
        <For each={[0, 1, 2, 3]}>
          {(j) => (
            <text x={x(j, 4)} y="335" text-anchor="middle" font-size="32" fill="#1e293b">
              ⋮
            </text>
          )}
        </For>
        <For each={leaves}>
          {(cx) => (
            <text x={cx} y="420" text-anchor="middle" font-size="32" fill="#1e293b">
              c
            </text>
          )}
        </For>
        <path
          d={`M${leaves[0]! - 15} 440 v10 H${leaves[7]! + 15} v-10`}
          fill="none"
          stroke="#64748b"
        />
        <text x="360" y="485" text-anchor="middle" font-size="28" fill="#64748b">
          n
        </text>
        <path
          d="M50 30 V430 M42 42 L50 30 L58 42 M42 418 L50 430 L58 418"
          fill="none"
          stroke="#64748b"
        />
        <text
          x="30"
          y="230"
          text-anchor="middle"
          font-size="28"
          fill="#64748b"
          transform="rotate(-90 30 230)"
        >
          log₂ n + 1 levels
        </text>
        <For each={[50, 150, 250, 335, 420]}>
          {(y, i) => (
            <text x="700" y={y + 10} font-size="32" fill="#eb811b">
              {sums[i()]}
            </text>
          )}
        </For>
        <text x="700" y="500" font-size="28" fill="#eb811b">
          Total: cn log₂ n + cn
        </text>
      </Show>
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
  def maximum(nums):
      if len(nums) == 1:
          return nums[0]
      mid = len(nums) // 2
      return max(maximum(nums[:mid]), maximum(nums[mid:]))
`

// Recursion that peels off one number at a time goes past Python's 1000 nested calls
// on 10 000 numbers, whereas halving needs 14.
const LONG = '[i * 7919 % 10_007 for i in range(10_000)]'

/** The exercise, then its complexity. */
export const Maximum = () => (
  <Sequence id="dc-maximum">
    <PythonCode
      prompt={
        <>
          <p>
            Write <code>maximum(nums)</code>, the largest number of the non-empty list{' '}
            <code>nums</code>, by divide and conquer.
          </p>
          <p>
            <strong>Example</strong>: <code>maximum([3, 8, 1, 5])</code> is 8.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
        def maximum(nums):
            pass
      `}
      tests={(expect) => ({
        'maximum calls itself': expect.code.toCall('maximum'),
        'The example': expect.function('maximum').toBehaveLike(MAXIMUM_MODEL, [[[3, 8, 1, 5]]]),
        'A single number': expect.function('maximum').toBehaveLike(MAXIMUM_MODEL, [[[7]]]),
        'Negative numbers and odd lengths': expect
          .function('maximum')
          .toBehaveLike(MAXIMUM_MODEL, [[[-4, -2, -9]], [[5, 3, 8, 8, 2, 7, 1, 0, 6]]]),
        'A list of 10 000 numbers': expect.function('maximum').toBehaveLike(MAXIMUM_MODEL, [LONG]),
      })}
    />
    <MultipleChoice
      prompt={
        <p>
          How does the running time of <code>maximum</code> grow with the number {tex`n`} of
          numbers, neglecting the copies made by the slices?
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
  </Sequence>
)

const CONTAINS_MODEL = dedent /* python */ `
  def contains(nums, x):
      if not nums:
          return False
      mid = len(nums) // 2
      if nums[mid] == x:
          return True
      if nums[mid] < x:
          return contains(nums[mid + 1:], x)
      return contains(nums[:mid], x)
`

/** The exercise, then its complexity. */
export const BinarySearch = () => (
  <Sequence id="dc-binary-search">
    <PythonCode
      prompt={
        <>
          <p>
            <code>nums</code> is sorted in increasing order. Write <code>contains(nums, x)</code>,
            which tells whether <code>x</code> is in <code>nums</code>, by divide and conquer.
          </p>
          <p>
            <strong>Example</strong>: <code>contains([1, 3, 4, 8, 9], 8)</code> is <code>True</code>
            , and <code>contains([1, 3, 4, 8, 9], 5)</code> is <code>False</code>.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
        def contains(nums, x):
            pass
      `}
      tests={(expect) => ({
        'contains calls itself': expect.code.toCall('contains'),
        'The examples': expect.function('contains').toBehaveLike(CONTAINS_MODEL, [
          [[1, 3, 4, 8, 9], 8],
          [[1, 3, 4, 8, 9], 5],
        ]),
        'An empty list': expect.function('contains').toBehaveLike(CONTAINS_MODEL, [[[], 3]]),
        'The first and the last': expect.function('contains').toBehaveLike(CONTAINS_MODEL, [
          [[2, 4, 6, 8, 10, 12], 2],
          [[2, 4, 6, 8, 10, 12], 12],
          [[2, 4, 6, 8, 10, 12], 13],
          [[2, 4, 6, 8, 10, 12], 1],
        ]),
        'A list of 10 000 numbers': expect
          .function('contains')
          .toBehaveLike(CONTAINS_MODEL, [
            'list(range(0, 20_000, 2)), 13_578',
            'list(range(0, 20_000, 2)), 13_579',
          ]),
      })}
    />
    <MultipleChoice
      prompt={
        <p>
          How does the running time of <code>contains</code> grow with the number {tex`n`} of
          numbers, in the worst case, neglecting the copies made by the slices?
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
      return sort_and_count(nums)[1]

  def sort_and_count(nums):
      if len(nums) <= 1:
          return nums, 0
      mid = len(nums) // 2
      left, count_left = sort_and_count(nums[:mid])
      right, count_right = sort_and_count(nums[mid:])
      merged, count = [], count_left + count_right
      while left and right:
          if left[0] <= right[0]:
              merged.append(left.pop(0))
          else:
              merged.append(right.pop(0))
              count += len(left)
      return merged + left + right, count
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
        'Fast enough on 30 000 numbers': expect
          .function('count_inversions')
          .toBehaveLike(INVERSIONS_MODEL, ['[i * 7919 % 30_011 for i in range(30_000)]']),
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
