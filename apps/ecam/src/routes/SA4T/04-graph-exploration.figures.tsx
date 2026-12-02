import { GraphDiagram, type DiagramColor } from '@learning/components'
import { For } from 'solid-js'
import { DIRECTED, GRAPH, PUZZLE, type AdjacencyList } from './04-graph-exploration.shared'

type Positions = Record<string, [number, number]>

/** The graph of the slides, drawn by distance from A, so that BFS's layers read from left to right. */
const positions: Positions = {
  A: [80, 150],
  B: [230, 75],
  C: [230, 225],
  D: [380, 30],
  E: [380, 150],
  F: [380, 270],
  G: [530, 150],
}

const directedPositions: Positions = {
  g: [60, 150],
  a: [180, 150],
  b: [300, 70],
  c: [300, 230],
  d: [420, 70],
  e: [420, 230],
  f: [540, 150],
}

/**
 * What a figure shows of an exploration:
 * `started` vertices are in BFS's queue or on DFS's call stack (blue), `finished` ones are done (orange),
 * `tree` holds the edges that discovered a vertex, and `list` the queue or the stack, written below.
 */
type State = {
  started: string[]
  finished: string[]
  tree: [string, string][]
  list: string[]
  distances?: Record<string, number>
}

function bfsSteps(graph: AdjacencyList, start: string): State[] {
  const distances: Record<string, number> = { [start]: 0 }
  const queue = [start]
  const finished: string[] = []
  const tree: [string, string][] = []
  const snapshot = (): State => ({
    started: [...queue],
    finished: [...finished],
    tree: [...tree],
    list: [...queue],
    distances: { ...distances },
  })
  const steps = [snapshot()]
  while (queue.length) {
    const u = queue.shift()!
    finished.push(u)
    for (const v of graph[u]!) {
      if (!(v in distances)) {
        distances[v] = distances[u]! + 1
        tree.push([u, v])
        queue.push(v)
      }
    }
    steps.push(snapshot())
  }
  return steps
}

/** One step per call of `dfs`, as it starts, then one when every call has returned. */
function dfsSteps(graph: AdjacencyList, start: string): State[] {
  const stack: string[] = []
  const finished: string[] = []
  const tree: [string, string][] = []
  const steps: State[] = []
  const snapshot = () =>
    steps.push({ started: [...stack], finished: [...finished], tree: [...tree], list: [...stack] })
  const visit = (u: string) => {
    stack.push(u)
    snapshot()
    for (const v of graph[u]!) {
      if (!stack.includes(v) && !finished.includes(v)) {
        tree.push([u, v])
        visit(v)
      }
    }
    stack.pop()
    finished.push(u)
  }
  visit(start)
  snapshot()
  return steps
}

const bfs = bfsSteps(GRAPH, 'A')
const dfs = dfsSteps(GRAPH, 'A')

/** The graph of the slides at a step of an exploration, with the queue or the call stack below it. */
function Exploration(props: { state: State; listLabel: string }) {
  const colors = () =>
    Object.fromEntries<DiagramColor>([
      ...props.state.started.map((vertex) => [vertex, 'blue'] as const),
      ...props.state.finished.map((vertex) => [vertex, 'orange'] as const),
    ])
  return (
    <GraphDiagram
      graph={GRAPH}
      positions={positions}
      colors={colors()}
      highlighted={props.state.tree}
      labels={props.state.distances}
      list={{ label: props.listLabel, items: props.state.list }}
    />
  )
}

export const Graph = () => <GraphDiagram graph={GRAPH} positions={positions} />

export const DirectedGraph = () => (
  <GraphDiagram graph={DIRECTED} positions={directedPositions} directed />
)

/** BFS from A, after `step` vertices are taken out of the queue. */
export const BfsFigure = (props: { step: number }) => (
  <Exploration state={bfs[props.step]!} listLabel="Queue:" />
)

/** DFS from A, as its `step`-th call starts, counted from 0; the last step is after every call. */
export const DfsFigure = (props: { step: number }) => (
  <Exploration state={dfs[props.step]!} listLabel="Calls:" />
)

export function SudokuFigure() {
  return (
    <div class="mx-auto grid w-fit grid-cols-9 border-2 border-slate-700 text-2xl">
      <For each={PUZZLE.flatMap((row, r) => row.map((digit, c) => ({ digit, r, c })))}>
        {(cell) => (
          <div
            class={[
              'flex h-11 w-11 items-center justify-center border-slate-300',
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

const LADDERS = [
  [3, 22],
  [5, 8],
  [11, 26],
  [20, 29],
]
const SNAKES = [
  [17, 4],
  [19, 7],
  [21, 9],
  [27, 1],
]

/** The centre of a square, numbered from the bottom left, each row the other way round from the last. */
function square(s: number): [number, number] {
  const row = Math.floor((s - 1) / 6)
  const column = row % 2 === 0 ? (s - 1) % 6 : 5 - ((s - 1) % 6)
  return [column * 90 + 45, (4 - row) * 90 + 45]
}

/** Two rails from a square to another, with rungs every 22 pixels or so. */
function ladder(from: number, to: number) {
  const [x1, y1] = square(from)
  const [x2, y2] = square(to)
  const length = Math.hypot(x2 - x1, y2 - y1)
  const [nx, ny] = [((y1 - y2) / length) * 10, ((x2 - x1) / length) * 10]
  const rungs = Array.from(
    { length: Math.floor(length / 22) },
    (_, i) => (i + 0.5) / Math.floor(length / 22),
  )
  return [
    `M${x1 + nx} ${y1 + ny} L${x2 + nx} ${y2 + ny}`,
    `M${x1 - nx} ${y1 - ny} L${x2 - nx} ${y2 - ny}`,
    ...rungs.map((t) => {
      const [x, y] = [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]
      return `M${x + nx} ${y + ny} L${x - nx} ${y - ny}`
    }),
  ].join(' ')
}

/** A wavy line from the head of a snake to its tail. */
function snake(head: number, tail: number) {
  const [x1, y1] = square(head)
  const [x2, y2] = square(tail)
  const length = Math.hypot(x2 - x1, y2 - y1)
  const [nx, ny] = [(y1 - y2) / length, (x2 - x1) / length]
  const points = Array.from({ length: 41 }, (_, i) => {
    const t = i / 40
    const wave = 14 * Math.sin(t * Math.PI * Math.max(2, Math.round(length / 60)))
    return `${x1 + (x2 - x1) * t + nx * wave} ${y1 + (y2 - y1) * t + ny * wave}`
  })
  return `M${points.join(' L')}`
}

/** The board of the exercise: 30 squares, its ladders in green and its snakes in red, their heads round. */
export function SnakesAndLaddersBoard() {
  return (
    <svg viewBox="-4 -4 548 458" class="mx-auto h-150">
      <For each={Array.from({ length: 30 }, (_, i) => i + 1)}>
        {(s) => {
          const [x, y] = square(s)
          return (
            <g>
              <rect
                x={x - 45}
                y={y - 45}
                width="90"
                height="90"
                fill={((x + y - 90) / 90) % 2 ? '#e2e8f0' : '#f8fafc'}
                stroke="#94a3b8"
              />
              <text x={x - 38} y={y - 22} font-size="22" fill="#475569">
                {s}
              </text>
            </g>
          )
        }}
      </For>
      <For each={LADDERS}>
        {([from, to]) => (
          <path d={ladder(from!, to!)} stroke="#15803d" stroke-width="5" stroke-linecap="round" />
        )}
      </For>
      <For each={SNAKES}>
        {([head, tail]) => (
          <g>
            <path
              d={snake(head!, tail!)}
              fill="none"
              stroke="#dc2626"
              stroke-width="8"
              stroke-linecap="round"
              stroke-opacity="0.85"
            />
            <circle cx={square(head!)[0]} cy={square(head!)[1]} r="12" fill="#dc2626" />
          </g>
        )}
      </For>
    </svg>
  )
}
