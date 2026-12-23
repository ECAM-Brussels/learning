import { GraphDiagram, Highlight } from '@learning/components'
import { defineQuestion, tex, type Random } from '@learning/core'
import { dedent } from 'es-toolkit/string'
import { DijkstraByHand } from '../05-weighted-graphs/_dijkstra'
import { ByHand } from './_by-hand'
import { seeded } from './_seeded'

const VERTICES = ['A', 'B', 'C', 'D', 'E', 'F']

const positions: Record<string, [number, number]> = {
  A: [80, 60],
  B: [260, 60],
  C: [440, 60],
  D: [80, 230],
  E: [260, 230],
  F: [440, 230],
}

// A 2 × 3 grid and two parallel diagonals: no two of these edges cross.
const CANDIDATES: [string, string][] = [
  ['A', 'B'],
  ['B', 'C'],
  ['D', 'E'],
  ['E', 'F'],
  ['A', 'D'],
  ['B', 'E'],
  ['C', 'F'],
  ['A', 'E'],
  ['B', 'F'],
]

function connected(edges: [string, string][]) {
  const seen = new Set(['A'])
  const stack = ['A']
  while (stack.length) {
    const u = stack.pop()!
    for (const [a, b] of edges) {
      const v = a === u ? b : b === u ? a : undefined
      if (v && !seen.has(v)) {
        seen.add(v)
        stack.push(v)
      }
    }
  }
  return seen.size === VERTICES.length
}

/** `count` edges of the candidates that connect every vertex; the first seven always do. */
function randomEdges(random: Random, count: number) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const edges = random.shuffle(CANDIDATES).slice(0, count)
    if (connected(edges)) return edges
  }
  return CANDIDATES.slice(0, count)
}

type Graph = Record<string, string[]>

/** An unweighted graph whose lists of neighbours are in a random order, which BFS and DFS follow. */
function randomGraph(random: Random): Graph {
  const edges = randomEdges(random, random.int(6, 9))
  return Object.fromEntries(
    VERTICES.map((u) => [
      u,
      random.shuffle(edges.flatMap(([a, b]) => (a === u ? [b] : b === u ? [a] : []))),
    ]),
  )
}

const pythonGraph = (graph: Graph) =>
  [
    'graph = {',
    ...Object.entries(graph).map(
      ([u, vs]) => `    "${u}": [${vs.map((v) => `"${v}"`).join(', ')}],`,
    ),
    '}',
  ].join('\n')

export function bfs(graph: Graph, start: string) {
  const seen = new Set([start])
  const queue = [start]
  const order: string[] = []
  while (queue.length) {
    const u = queue.shift()!
    order.push(u)
    for (const v of graph[u]!) {
      if (!seen.has(v)) {
        seen.add(v)
        queue.push(v)
      }
    }
  }
  return order
}

export function dfs(graph: Graph, u: string, seen = new Set<string>(), order: string[] = []) {
  order.push(u)
  seen.add(u)
  for (const v of graph[u]!) if (!seen.has(v)) dfs(graph, v, seen, order)
  return order
}

const BFS_CODE = dedent /* python */ `
  def bfs(graph, start):
      seen = {start}
      queue = [start]
      while queue:
          u = queue.pop(0)
          print(u)
          for v in graph[u]:
              if v not in seen:
                  seen.add(v)
                  queue.append(v)
`

const DFS_CODE = dedent /* python */ `
  def dfs(graph, u, seen):
      print(u)
      seen.add(u)
      for v in graph[u]:
          if v not in seen:
              dfs(graph, v, seen)
`

export const bfsOrder = defineQuestion('algorithms/exam/bfs', {
  skill: 'algorithms/graphs/bfs',
  step: ByHand,
  ...seeded(
    (random) => ({ graph: randomGraph(random), start: random.sample(VERTICES) }),
    (data) => ({
      prompt: () => (
        <>
          <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Highlight lang="python" code={`${BFS_CODE}\n\n${pythonGraph(data.graph)}`} />
            <GraphDiagram graph={data.graph} positions={positions} class="w-full max-w-md" />
          </div>
          <p>
            In which order does <code>bfs(graph, "{data.start}")</code> print the vertices?
          </p>
        </>
      ),
      answer: bfs(data.graph, data.start).join(', '),
      example: 'A, B, C, D, E, F',
    }),
  ),
})

export const dfsOrder = defineQuestion('algorithms/exam/dfs', {
  skill: 'algorithms/graphs/dfs',
  step: ByHand,
  ...seeded(
    (random) => ({ graph: randomGraph(random), start: random.sample(VERTICES) }),
    (data) => ({
      prompt: () => (
        <>
          <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Highlight lang="python" code={`${DFS_CODE}\n\n${pythonGraph(data.graph)}`} />
            <GraphDiagram graph={data.graph} positions={positions} class="w-full max-w-md" />
          </div>
          <p>
            In which order does <code>dfs(graph, "{data.start}", set())</code> print the vertices?
          </p>
        </>
      ),
      answer: dfs(data.graph, data.start).join(', '),
      example: 'A, B, C, D, E, F',
    }),
  ),
})

type WeightedGraph = Record<string, Record<string, number>>

function weighted(edges: [string, string][], weights: number[]): WeightedGraph {
  const graph: WeightedGraph = Object.fromEntries(VERTICES.map((u) => [u, {}]))
  edges.forEach(([a, b], i) => {
    graph[a]![b] = weights[i]!
    graph[b]![a] = weights[i]!
  })
  return graph
}

export const dijkstraByHand = defineQuestion('algorithms/exam/dijkstra', {
  skill: 'algorithms/graphs/dijkstra',
  step: DijkstraByHand,
  ...seeded(
    (random) => {
      const edges = randomEdges(random, random.int(7, 10))
      return { edges, weights: edges.map(() => random.int(1, 10)) }
    },
    ({ edges, weights }) => ({
      graph: weighted(edges, weights),
      start: 'A',
      positions,
    }),
  ),
})

/** The vertices in the order Prim adds them from A; its weights are distinct, so the order is too. */
export function prim(graph: WeightedGraph) {
  const tree = ['A']
  let total = 0
  while (tree.length < VERTICES.length) {
    let best: [number, string] | undefined
    for (const u of tree)
      for (const [v, w] of Object.entries(graph[u]!))
        if (!tree.includes(v) && (!best || w < best[0])) best = [w, v]
    tree.push(best![1])
    total += best![0]
  }
  return { tree, total }
}

export const primByHand = defineQuestion('algorithms/exam/prim', {
  skill: 'algorithms/graphs/prim',
  step: ByHand,
  ...seeded(
    (random) => {
      const edges = randomEdges(random, random.int(7, 10))
      return { edges, weights: random.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) }
    },
    (data) => {
      const graph = weighted(data.edges, data.weights)
      return {
        prompt: () => (
          <>
            <GraphDiagram graph={graph} positions={positions} class="w-full max-w-md" />
            <p>
              Apply Prim's algorithm from A. In which order are the vertices added to the tree? (The
              tree weighs {prim(graph).total}.)
            </p>
          </>
        ),
        answer: prim(graph).tree.join(', '),
        example: 'A, B, C, D, E, F',
      }
    },
  ),
})

const PAGES = ['1', '2', '3', '4']

const webPositions: Record<string, [number, number]> = {
  1: [80, 60],
  2: [400, 60],
  3: [80, 240],
  4: [400, 240],
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)

/** A fraction of 72, which every product of a link's 1/1, 1/2 or 1/3 by a twelfth is. */
const fraction = (seventySeconds: number) => {
  if (seventySeconds === 0) return '0'
  const d = gcd(seventySeconds, 72)
  return 72 / d === 1 ? String(seventySeconds / d) : `${seventySeconds / d}/${72 / d}`
}

/** One click of the random surfer, in 72nds, from probabilities given in twelfths. */
export function click(web: Record<string, string[]>, twelfths: number[]) {
  const next = PAGES.map(() => 0)
  PAGES.forEach((page, j) => {
    for (const target of web[page]!)
      next[PAGES.indexOf(target)]! += (twelfths[j]! * 6) / web[page]!.length
  })
  return next
}

export const pagerankClick = defineQuestion('algorithms/exam/pagerank', {
  skill: 'algorithms/graphs/pagerank',
  step: ByHand,
  ...seeded(
    (random) => {
      const web = Object.fromEntries(
        PAGES.map((page) => [
          page,
          random
            .shuffle(PAGES.filter((other) => other !== page))
            .slice(0, random.int(1, 4))
            .sort(),
        ]),
      )
      const cuts = [0, random.int(0, 13), random.int(0, 13), random.int(0, 13), 12].sort(
        (a, b) => a - b,
      )
      return { web, twelfths: PAGES.map((_, i) => cuts[i + 1]! - cuts[i]!) }
    },
    (data) => ({
      prompt: () => (
        <>
          <GraphDiagram
            graph={data.web}
            positions={webPositions}
            directed
            class="w-full max-w-sm"
          />
          <p>
            The monkey clicks a link of its page at random. After {tex`k`} clicks,{' '}
            {tex`\vec p_k = \begin{pmatrix} ${data.twelfths.map((t) => fraction(6 * t)).join(' \\\\ ')} \end{pmatrix}`}
            . What is {tex`\vec p_{k+1}`}?
          </p>
        </>
      ),
      answer: click(data.web, data.twelfths).map(fraction).join(', '),
      mode: 'numbers' as const,
      example: '1/4, 1/2, 1/4, 0',
    }),
  ),
})
