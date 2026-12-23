import { type DiagramColor, GraphDiagram } from '@learning/components'
import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'

/** A graph as in Python: the list of the neighbours of each vertex. */
export type AdjacencyList = Record<string, string[]>

/** The graph of the slides, drawn by distance from A, so that BFS's layers read from left to right. */
export const GRAPH: AdjacencyList = {
  A: ['B', 'C'],
  B: ['A', 'D', 'E'],
  C: ['A', 'F'],
  D: ['B'],
  E: ['B', 'F', 'G'],
  F: ['C', 'E'],
  G: ['E'],
}

export const DIRECTED: AdjacencyList = {
  a: ['b', 'c'],
  b: ['d'],
  c: ['d', 'e'],
  d: ['f'],
  e: ['f'],
  f: [],
  g: ['a'],
}

export const GRID = {
  A: ['B', 'D'],
  B: ['A', 'C', 'E'],
  C: ['B', 'F'],
  D: ['A', 'E'],
  E: ['B', 'D', 'F'],
  F: ['C', 'E'],
}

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

// Components rather than elements: an element is a single DOM node, which would move from use to use.
const GridCode = () => (
  <pre class="text-sm">{`graph = {
    "A": ["B", "D"],
    "B": ["A", "C", "E"],
    "C": ["B", "F"],
    "D": ["A", "E"],
    "E": ["B", "D", "F"],
    "F": ["C", "E"],
}`}</pre>
)

const orders = {
  A: 'A B D C E F',
  B: 'A B C F E D',
  C: 'A B C D E F',
  D: 'A D E B C F',
}

/** The orders of BFS and DFS on a 2 × 3 grid, neighbours taken in the order of the lists. */
export const ByHand = () => (
  <Sequence id="graphs-by-hand">
    <MultipleChoice
      skill="algorithms/graphs/bfs"
      prompt={() => (
        <>
          <GridCode />
          <p>
            In which order does <code>bfs(graph, "A")</code> print the vertices?
          </p>
        </>
      )}
      choices={orders}
      answer={'A'}
    />
    <MultipleChoice
      skill="algorithms/graphs/dfs"
      prompt={() => (
        <>
          <GridCode />
          <p>
            In which order does <code>dfs(graph, "A", set())</code> print the vertices?
          </p>
        </>
      )}
      choices={orders}
      answer={'B'}
    />
  </Sequence>
)

/** Why BFS and DFS take O(V + E), and what an adjacency matrix would cost. */
export const Complexity = () => (
  <Sequence id="graphs-complexity">
    <MultipleChoice
      skill="algorithms/complexity/graphs"
      prompt={() => (
        <p>
          In <code>bfs</code>, how many times can a vertex be added to the queue?
        </p>
      )}
      choices={{
        A: 'At most once',
        B: 'Once per neighbour',
        C: 'Once per vertex of the graph',
        D: 'As many times as it is taken out',
      }}
      answer={'A'}
    />
    <MultipleChoice
      skill="algorithms/complexity/graphs"
      prompt={() => (
        <p>
          On an undirected graph with {tex`V`} vertices and {tex`E`} edges, reachable from{' '}
          <code>start</code>, how many times does the body of <code>for v in graph[u]</code> run in
          all, over the whole of <code>bfs</code>?
        </p>
      )}
      choices={{ A: () => tex`E`, B: () => tex`2E`, C: () => tex`V \cdot E`, D: () => tex`V^2` }}
      answer={'B'}
    />
    <MultipleChoice
      skill="algorithms/complexity/graphs"
      prompt={() => (
        <p>
          A graph can also be stored as an <strong>adjacency matrix</strong>, a {tex`V \times V`}{' '}
          table where <code>matrix[u][v]</code> tells whether there is an edge from {tex`u`} to{' '}
          {tex`v`}. Finding the neighbours of a vertex then goes through its row. How does{' '}
          <code>bfs</code> grow then?
        </p>
      )}
      choices={{
        A: () => tex`O(V + E)`,
        B: () => tex`O(V \log V)`,
        C: () => tex`O(V^2)`,
        D: () => tex`O(V^2 \cdot E)`,
      }}
      answer={'C'}
    />
  </Sequence>
)
