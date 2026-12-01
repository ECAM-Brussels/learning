import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'
import { For, Show } from 'solid-js'

/**
 * Python that calls a `_check` on the given arguments,
 * written as JSON, which reads as Python for numbers, strings, lists and dictionaries.
 */
const check = (checker: string, ...values: unknown[]) =>
  `${checker}\n_check(${values.map((value) => JSON.stringify(value)).join(', ')})`

export const GreedyCoins = () => (
  <MultipleChoice
    id="greedy-coins-30"
    prompt={
      <p>
        With coins of 1, 10 and 25 cents, a greedy cashier gives 30 cents. How many coins does it
        give, and is it the fewest?
      </p>
    }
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
      prompt={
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
      }
      initialCode={dedent /* python */ `
      from functools import cmp_to_key
      def largest_number(nums):
          pass
    `}
      tests={(expect) => ({
        'The example': expect
          .function('largest_number')
          .toBehaveLike(LARGEST_MODEL, [[[3, 30, 34, 5, 9]]]),
        'Not the largest first: 10 and 2': expect
          .function('largest_number')
          .toBehaveLike(LARGEST_MODEL, [[[10, 2]]]),
        'Not the strings in decreasing order: 824 and 8247': expect
          .function('largest_number')
          .toBehaveLike(LARGEST_MODEL, [[[824, 8247]], [[121, 12]]]),
        'Only zeros make "0"': expect
          .function('largest_number')
          .toBehaveLike(LARGEST_MODEL, [[[0, 0]], [[0]]]),
        'Longer lists': expect
          .function('largest_number')
          .toBehaveLike(LARGEST_MODEL, [
            [[1, 20, 23, 4, 8]],
            [[34323, 3432]],
            [[999999998, 999999997, 999999999]],
          ]),
      })}
    />
    <MultipleChoice
      prompt={
        <p>
          How does the running time of <code>largest_number</code> grow with the number {tex`n`} of
          integers, counting the comparison of two of them as constant time?
        </p>
      }
      choices={{
        A: tex`O(n)`,
        B: tex`O(n \log n)`,
        C: tex`O(n^2)`,
        D: tex`O(n!)`,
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
      prompt={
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
      }
      initialCode={dedent /* python */ `
      def fractional_knapsack(weights, values, capacity):
          pass
    `}
      tests={(expect) => ({
        'The example': expect
          .function('fractional_knapsack')
          .toBehaveLike(FRACTIONAL_MODEL, [[[10, 20, 30], [60, 100, 120], 50]]),
        'Everything fits': expect
          .function('fractional_knapsack')
          .toBehaveLike(FRACTIONAL_MODEL, [[[5, 10], [10, 5], 100]]),
        'Part of a single item': expect
          .function('fractional_knapsack')
          .toBehaveLike(FRACTIONAL_MODEL, [[[4], [10], 2]]),
        'No items': expect
          .function('fractional_knapsack')
          .toBehaveLike(FRACTIONAL_MODEL, [[[], [], 10]]),
        'Not the most valuable item first': expect
          .function('fractional_knapsack')
          .toBehaveLike(FRACTIONAL_MODEL, [
            [[1, 3, 4, 5], [1, 4, 5, 7], 7],
            [[30, 5, 10], [90, 40, 20], 20],
          ]),
      })}
    />
    <MultipleChoice
      prompt={
        <p>
          How does the running time of <code>fractional_knapsack</code> grow with the number of
          items {tex`n`} and the capacity {tex`W`}?
        </p>
      }
      choices={{
        A: tex`O(n)`,
        B: tex`O(n \log n)`,
        C: tex`O(nW)`,
        D: tex`O(2^n)`,
      }}
      answer={'B'}
    />
    <MultipleChoice
      prompt={
        <p>
          The same rule, the best value per kilogram first, on the 0/1 knapsack of session 2, where
          each item is taken whole or not at all: with weights 10, 20, 30, values 60, 100, 120 and a
          capacity of 50, what does it give?
        </p>
      }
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
  def _check(activities):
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
      return "ok"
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
      prompt={
        <p>
          A room hosts activities, each from a start time to an end time, one at a time. Which
          greedy rule always fits the most activities in the room?
        </p>
      }
      choices={{
        A: 'The shortest activity first',
        B: 'The activity that starts first',
        C: 'The activity that ends first',
        D: 'The activity that overlaps the fewest others first',
      }}
      answer={'C'}
    />
    <PythonCode
      prompt={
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
      }
      initialCode={dedent /* python */ `
      def select_activities(activities):
          pass
    `}
      tests={(expect) => ({
        'select_activities is defined': expect.function('select_activities').toExist(),
        'The example': expect.with(check(ACTIVITIES_CHECK, ACTIVITIES)).toEqual("'ok'"),
        'No activities': expect.with(check(ACTIVITIES_CHECK, [])).toEqual("'ok'"),
        'Not the one that starts first': expect
          .with(
            check(ACTIVITIES_CHECK, [
              [0, 10],
              [1, 2],
              [3, 4],
            ]),
          )
          .toEqual("'ok'"),
        'Not the shortest': expect
          .with(
            check(ACTIVITIES_CHECK, [
              [0, 5],
              [4, 7],
              [6, 11],
            ]),
          )
          .toEqual("'ok'"),
        'One ends when the next starts': expect
          .with(
            check(ACTIVITIES_CHECK, [
              [2, 3],
              [1, 2],
              [3, 4],
            ]),
          )
          .toEqual("'ok'"),
      })}
    />
    <MultipleChoice
      prompt={
        <p>
          How does the running time of <code>select_activities</code> grow with the number {tex`n`}{' '}
          of activities?
        </p>
      }
      choices={{
        A: tex`O(n)`,
        B: tex`O(n \log n)`,
        C: tex`O(n^2)`,
        D: tex`O(2^n)`,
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
      prompt={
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
      }
      initialCode={dedent /* python */ `
      def job_sequencing(deadlines, profits):
          pass
    `}
      tests={(expect) => ({
        'The example': expect.function('job_sequencing').toBehaveLike(JOBS_MODEL, [
          [
            [2, 1, 2, 1, 3],
            [100, 19, 27, 25, 15],
          ],
        ]),
        'No jobs': expect.function('job_sequencing').toBehaveLike(JOBS_MODEL, [[[], []]]),
        'A deadline beyond the number of jobs': expect
          .function('job_sequencing')
          .toBehaveLike(JOBS_MODEL, [[[5], [10]]]),
        'Only one job fits in the first slot': expect
          .function('job_sequencing')
          .toBehaveLike(JOBS_MODEL, [
            [
              [1, 1, 1],
              [5, 10, 3],
            ],
            [
              [4, 1, 1, 1],
              [20, 10, 40, 30],
            ],
          ]),
        'More jobs': expect.function('job_sequencing').toBehaveLike(JOBS_MODEL, [
          [
            [3, 1, 2, 4, 2, 3, 1, 5, 4, 2],
            [35, 30, 25, 20, 15, 12, 10, 8, 5, 3],
          ],
        ]),
      })}
    />
    <MultipleChoice
      prompt={
        <p>
          When each job looks for its slot by going back one slot at a time from its deadline, how
          does the running time of <code>job_sequencing</code> grow, in the worst case, with the
          number {tex`n`} of jobs?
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

const HEAP = [1, 3, 5, 7, 4, 8, 6, 9]

/** Pushing 2, then popping the root, from before the first move; `moving` is the index of the element that moves. */
const heapSteps = {
  push: [
    { values: HEAP },
    { values: [...HEAP, 2], moving: 8 },
    { values: [1, 3, 5, 2, 4, 8, 6, 9, 7], moving: 3 },
    { values: [1, 2, 5, 3, 4, 8, 6, 9, 7], moving: 1 },
  ],
  pop: [
    { values: [1, 2, 5, 3, 4, 8, 6, 9, 7], moving: 0 },
    { values: [7, 2, 5, 3, 4, 8, 6, 9], moving: 0 },
    { values: [2, 7, 5, 3, 4, 8, 6, 9], moving: 1 },
    { values: [2, 3, 5, 7, 4, 8, 6, 9], moving: 3 },
  ],
}

/** A min heap drawn as a tree, level by level, the moving element in orange. */
function HeapTree(props: { values: number[]; moving?: number }) {
  const nodes = () =>
    props.values.map((value, index) => {
      const level = Math.floor(Math.log2(index + 1))
      const position = index + 1 - 2 ** level
      return { value, index, x: ((position + 0.5) * 800) / 2 ** level, y: 40 + level * 85 }
    })
  return (
    <svg viewBox="0 0 800 340" class="mx-auto h-110">
      <For each={nodes().slice(1)}>
        {(node) => {
          const parent = nodes()[(node.index - 1) >> 1]!
          return <line x1={parent.x} y1={parent.y} x2={node.x} y2={node.y} stroke="#94a3b8" />
        }}
      </For>
      <For each={nodes()}>
        {(node) => {
          const isMoving = node.index === props.moving
          return (
            <g>
              <circle
                cx={node.x}
                cy={node.y}
                r="28"
                fill={isMoving ? '#eb811b' : '#f1f5f9'}
                stroke="#475569"
              />
              <text
                x={node.x}
                y={node.y + 9}
                text-anchor="middle"
                font-size="26"
                fill={isMoving ? 'white' : '#1e293b'}
              >
                {node.value}
              </text>
            </g>
          )
        }}
      </For>
    </svg>
  )
}

export const HeapFigure = () => <HeapTree values={HEAP} />

/** The heap after `step` moves of pushing 2: 0 before, 1 when 2 is added at the end. */
export const HeapPush = (props: { step: number }) => <HeapTree {...heapSteps.push[props.step]!} />

/** The heap after `step` moves of popping the root: 0 before, 1 when the last element replaces it. */
export const HeapPop = (props: { step: number }) => <HeapTree {...heapSteps.pop[props.step]!} />

export const HeapSwaps = () => (
  <MultipleChoice
    id="greedy-heap-swaps"
    prompt={<p>At most, how many swaps does a push take in a min heap of 1000 elements?</p>}
    choices={{ A: '1', B: 'About 10', C: 'About 500', D: '999' }}
    answer={'B'}
  />
)

// A common deadline halfway makes half the jobs search through half the slots,
// far beyond the 10 seconds a run may last, whereas a heap takes a fraction of a second.
const JOBS_HEAP_MODEL = dedent /* python */ `
  from heapq import heappop, heappush
  def job_sequencing(deadlines, profits):
      heap = []
      for d, p in sorted(zip(deadlines, profits)):
          heappush(heap, p)
          if len(heap) > d:
              heappop(heap)
      return sum(heap)
`

const MANY_JOBS = '[50_000] * 100_000, [i * 7919 % 100_003 for i in range(100_000)]'

export const JobsWithHeap = () => (
  <PythonCode
    id="greedy-jobs-heap"
    prompt={
      <>
        <p>
          <strong>Job sequencing, faster.</strong> Write{' '}
          <code>job_sequencing(deadlines, profits)</code> again, in {tex`O(n \log n)`}: take the
          jobs by increasing deadline, and keep the profits of the jobs chosen so far in a min heap.
          When a job doesn't fit before its deadline, the least profitable job chosen so far is
          dropped, at the top of the heap.
        </p>
        <p>
          <strong>Example</strong>:{' '}
          <code>job_sequencing([2, 1, 2, 1, 3], [100, 19, 27, 25, 15])</code> is still 142.
        </p>
      </>
    }
    initialCode={dedent /* python */ `
      from heapq import heappop, heappush
      def job_sequencing(deadlines, profits):
          pass
    `}
    tests={(expect) => ({
      'job_sequencing is correct': expect.function('job_sequencing').toBehaveLike(JOBS_HEAP_MODEL, [
        [
          [2, 1, 2, 1, 3],
          [100, 19, 27, 25, 15],
        ],
        [[], []],
        [[5], [10]],
        [
          [4, 1, 1, 1],
          [20, 10, 40, 30],
        ],
        [
          [3, 1, 2, 4, 2, 3, 1, 5, 4, 2],
          [35, 30, 25, 20, 15, 12, 10, 8, 5, 3],
        ],
      ]),
      'Fast enough on 100 000 jobs (does it use a heap?)': expect
        .function('job_sequencing')
        .toBehaveLike(JOBS_HEAP_MODEL, [MANY_JOBS]),
    })}
  />
)

type Tree = { id: number; weight?: number; letter?: string; children?: [Tree, Tree] }

/** The forests of Huffman's algorithm on "abracadabra", from the letters alone to a single tree. */
const huffmanSteps = (() => {
  let forest: Tree[] = (
    [
      ['a', 5],
      ['b', 2],
      ['r', 2],
      ['c', 1],
      ['d', 1],
    ] as const
  ).map(([letter, weight], id) => ({ letter, weight, id }))
  const steps = [forest]
  let id = forest.length
  while (forest.length > 1) {
    const [first, second] = forest.toSorted((p, q) => p.weight! - q.weight! || p.id - q.id)
    forest = [
      ...forest.filter((tree) => tree !== first && tree !== second),
      { weight: first!.weight! + second!.weight!, id: id++, children: [first!, second!] },
    ]
    steps.push(forest)
  }
  return steps
})()

type Placed = { tree: Tree; x: number; y: number; parent?: Placed; bit?: string }

/** Leaves evenly spaced, a gap between trees, and parents above the middle of their children. */
function place(forest: Tree[]) {
  const placed: Placed[] = []
  let next = 0
  const visit = (tree: Tree, y: number, parent?: Placed, bit?: string): Placed => {
    const node: Placed = { tree, x: 0, y, parent, bit }
    placed.push(node)
    if (tree.children) {
      const [left, right] = tree.children.map((child, i) => visit(child, y + 1, node, `${i}`))
      node.x = (left!.x + right!.x) / 2
    } else node.x = next++
    return node
  }
  for (const tree of forest) {
    visit(tree, 0)
    next += 0.6
  }
  return { placed, width: next - 1.6, depth: Math.max(...placed.map((node) => node.y)) }
}

const label = (tree: Tree) =>
  tree.letter === undefined
    ? (tree.weight ?? '')
    : tree.weight === undefined
      ? tree.letter
      : `${tree.letter}:${tree.weight}`

/**
 * Draws a forest in an area `width` leaves wide, the `highlighted` tree in orange,
 * with the bits on the edges unless `bits` is false.
 */
function Forest(props: {
  layout: ReturnType<typeof place>
  width?: number
  highlighted?: Tree
  bits?: boolean
}) {
  const dx = 120
  const dy = 110
  const width = () => props.width ?? props.layout.width
  const x = (node: Placed) => 60 + (node.x + (width() - props.layout.width) / 2) * dx
  const y = (node: Placed) => 50 + node.y * dy
  return (
    <svg
      viewBox={`0 0 ${120 + width() * dx} ${100 + props.layout.depth * dy}`}
      class="mx-auto"
      style={{ height: `${(100 + props.layout.depth * dy) / 16}rem`, 'max-width': '100%' }}
    >
      <For each={props.layout.placed}>
        {(node) => (
          <Show when={node.parent}>
            {(parent) => (
              <>
                <line
                  x1={x(parent())}
                  y1={y(parent())}
                  x2={x(node)}
                  y2={y(node)}
                  stroke="#94a3b8"
                />
                <Show when={props.bits !== false}>
                  <text
                    x={(x(parent()) + x(node)) / 2 + (node.bit === '0' ? -18 : 18)}
                    y={(y(parent()) + y(node)) / 2}
                    text-anchor="middle"
                    font-size="22"
                    font-family="Fira Mono, monospace"
                    fill="#2563eb"
                  >
                    {node.bit}
                  </text>
                </Show>
              </>
            )}
          </Show>
        )}
      </For>
      <For each={props.layout.placed}>
        {(node) => {
          const isHighlighted = () => props.highlighted === node.tree
          return (
            <g>
              <circle
                cx={x(node)}
                cy={y(node)}
                r="30"
                fill={isHighlighted() ? '#eb811b' : node.tree.letter ? '#f1f5f9' : '#e2e8f0'}
                stroke="#475569"
              />
              <text
                x={x(node)}
                y={y(node) + 9}
                text-anchor="middle"
                font-size="26"
                fill={isHighlighted() ? 'white' : '#1e293b'}
              >
                {label(node.tree)}
              </text>
            </g>
          )
        }}
      </For>
    </svg>
  )
}

const leaf = (letter: string, id: number, weight?: number): Tree => ({ letter, id, weight })
const join = (id: number, y: Tree, z: Tree): Tree => ({
  id,
  weight: y.weight === undefined ? undefined : y.weight + z.weight!,
  children: [y, z],
})

const binaryTree = place([
  join(0, leaf('a', 1), join(2, join(3, leaf('b', 4), leaf('c', 5)), leaf('d', 6))),
])

/** A binary tree whose leaves are letters, without bits on its edges. */
export const BinaryTreeFigure = () => <Forest layout={binaryTree} bits={false} />

const [a, b, c, d] = (['a', 'b', 'c', 'd'] as const).map((letter, i) =>
  leaf(letter, i + 1, i ? 4 : 5),
)

/** The shortest code to the most frequent letter, then the shortest code left to the next one. */
const combTree = place([join(0, a!, join(5, b!, join(6, c!, d!)))])
export const CombTreeFigure = () => <Forest layout={combTree} />

const balancedTree = place([join(0, join(5, a!, b!), join(6, c!, d!))])
export const BalancedTreeFigure = () => <Forest layout={balancedTree} />

const huffmanLayouts = huffmanSteps.map(place)
const huffmanWidth = Math.max(...huffmanLayouts.map((layout) => layout.width))

/** The forest after `step` merges of Huffman's algorithm on "abracadabra", the newest tree in orange. */
export function HuffmanForest(props: { step: number }) {
  return (
    <Forest
      layout={{ ...huffmanLayouts[props.step]!, depth: 3 }}
      width={huffmanWidth}
      highlighted={props.step ? huffmanSteps[props.step]!.at(-1) : undefined}
    />
  )
}

export const PrefixCode = () => (
  <MultipleChoice
    id="greedy-prefix-code"
    prompt={<p>Which of these codes is a prefix code, where no code is the start of another?</p>}
    choices={{
      A: <code>a = 0, b = 01, c = 11</code>,
      B: <code>a = 0, b = 10, c = 11</code>,
      C: <code>a = 1, b = 10, c = 0</code>,
      D: <code>a = 00, b = 0, c = 1</code>,
    }}
    answer={'B'}
  />
)

export const HuffmanEncode = () => (
  <MultipleChoice
    id="greedy-huffman-encode"
    prompt={
      <p>
        With the code of <code>abracadabra</code>, <code>a = 0</code>, <code>c = 100</code>,{' '}
        <code>d = 101</code>, <code>b = 110</code> and <code>r = 111</code>, how is <code>cab</code>{' '}
        written?
      </p>
    }
    choices={{
      A: <code>1001100</code>,
      B: <code>1000110</code>,
      C: <code>0100110</code>,
      D: <code>100110</code>,
    }}
    answer={'B'}
  />
)

export const HuffmanDecode = () => (
  <MultipleChoice
    id="greedy-huffman-decode"
    prompt={
      <p>
        With the same code, which word is <code>1100111101</code>?
      </p>
    }
    choices={{ A: 'brad', B: 'bard', C: 'abra', D: 'drab' }}
    answer={'B'}
  />
)

export const HuffmanMississippi = () => (
  <MultipleChoice
    id="greedy-huffman-mississippi"
    prompt={
      <p>
        On paper, build Huffman's tree for <code>mississippi</code>. How many bits does the text
        take with its code?
      </p>
    }
    choices={{ A: '11', B: '18', C: '21', D: '22' }}
    answer={'C'}
  />
)

export const HuffmanFrequencies = () => (
  <MultipleChoice
    id="greedy-huffman-frequencies"
    prompt={
      <>
        <p>On paper, build Huffman's tree for a text of 20 letters, with these frequencies:</p>
        <table class="mx-auto">
          <tbody>
            <tr>
              <th class="px-3">Letter</th>
              <For each={['e', 't', 'a', 'o', 'n']}>
                {(letter) => <td class="px-3">{letter}</td>}
              </For>
            </tr>
            <tr>
              <th class="px-3">Frequency</th>
              <For each={[8, 5, 3, 2, 2]}>{(frequency) => <td class="px-3">{frequency}</td>}</For>
            </tr>
          </tbody>
        </table>
        <p>How many bits does the text take with its code?</p>
      </>
    }
    choices={{ A: '40', B: '43', C: '47', D: '60' }}
    answer={'B'}
  />
)

/** The number of merges, then the time with and without a heap. */
export const HuffmanComplexity = () => (
  <Sequence id="greedy-huffman-complexity">
    <MultipleChoice
      prompt={
        <p>
          With {tex`n`} distinct letters, how many times does the <code>while</code> loop of{' '}
          <code>huffman</code> run?
        </p>
      }
      choices={{
        A: tex`\log_2 n`,
        B: tex`n - 1`,
        C: tex`n`,
        D: tex`2n`,
      }}
      answer={'B'}
    />
    <MultipleChoice
      prompt={
        <p>
          How does the running time of <code>huffman</code> grow with the number {tex`n`} of
          distinct letters, leaving out the counting of the letters?
        </p>
      }
      choices={{
        A: tex`O(n)`,
        B: tex`O(n \log n)`,
        C: tex`O(n^2)`,
        D: tex`O(2^n)`,
      }}
      answer={'B'}
    />
    <MultipleChoice
      prompt={
        <p>
          Without a heap, the "letters" are kept in an ordinary list, and the two least frequent are
          found by going through it. How does the running time grow then?
        </p>
      }
      choices={{
        A: tex`O(n)`,
        B: tex`O(n \log n)`,
        C: tex`O(n^2)`,
        D: tex`O(n^3)`,
      }}
      answer={'C'}
    />
  </Sequence>
)
