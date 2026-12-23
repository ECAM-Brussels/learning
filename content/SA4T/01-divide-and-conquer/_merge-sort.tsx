import { MultipleChoice } from '@learning/exercises/MultipleChoice'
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
    skill="algorithms/merge-sort"
    id="dc-merge-by-hand"
    prompt={() => (
      <p>
        <code>merge([1, 4, 7], [2, 3, 9])</code> compares the first numbers left in each list, takes
        the smaller, and so on. How many comparisons does it make?
      </p>
    )}
    choices={{ A: '3', B: '5', C: '6', D: '9' }}
    answer={'B'}
  />
)
