import { GraphDiagram } from '@learning/components'
import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'
import { ByHandTable, WEIGHTED, type WeightedGraph } from './_graphs'

/** Prim from A adds C, B, D, F, G, E, without a tie; its tree, of weight 15, differs from Dijkstra's. */
const NETWORK: WeightedGraph = {
  A: { B: 5, C: 1 },
  B: { A: 5, C: 3, D: 2, E: 8 },
  C: { A: 1, B: 3, D: 6, F: 7 },
  D: { B: 2, C: 6, E: 5, F: 4 },
  E: { B: 8, D: 5, F: 3, G: 6 },
  F: { C: 7, D: 4, E: 3, G: 2 },
  G: { E: 6, F: 2 },
}

const positions: Record<string, [number, number]> = {
  A: [80, 150],
  B: [240, 50],
  C: [240, 250],
  D: [410, 150],
  E: [580, 50],
  F: [580, 250],
  G: [740, 150],
}

const MINIMUM: [string, string][] = [
  ['A', 'C'],
  ['C', 'B'],
  ['B', 'D'],
  ['D', 'F'],
  ['F', 'G'],
  ['F', 'E'],
]

export const Network = () => <GraphDiagram graph={NETWORK} positions={positions} />

/** A spanning tree, of weight 28, far from the lightest. */
export const SpanningTree = () => (
  <GraphDiagram
    graph={NETWORK}
    positions={positions}
    highlighted={[
      ['A', 'B'],
      ['B', 'D'],
      ['B', 'E'],
      ['D', 'F'],
      ['F', 'G'],
      ['C', 'F'],
    ]}
  />
)

/** Prim's start: A in the tree, the others not yet connected. */
export const PrimStart = () => (
  <GraphDiagram
    graph={NETWORK}
    positions={positions}
    colors={{ A: 'blue' }}
    class="w-full"
    labels={Object.fromEntries(Object.keys(NETWORK).map((v) => [v, v === 'A' ? 0 : '∞']))}
  />
)

/** The cost of connecting each vertex to the tree: A, then A added. */
export const PrimTable = () => (
  <ByHandTable
    graph={NETWORK}
    heading="Added"
    filled={[
      ['', '0', '∞', '∞', '∞', '∞', '∞', '∞'],
      ['A', '—', '5', '1', '∞', '∞', '∞', '∞'],
    ]}
  />
)

export const PrimResult = () => (
  <GraphDiagram
    graph={NETWORK}
    positions={positions}
    colors={Object.fromEntries(Object.keys(NETWORK).map((v) => [v, 'orange'] as const))}
    highlighted={MINIMUM}
  />
)

const PRIM_MODEL = dedent /* python */ `
  from heapq import heappop, heappush

  def prim(graph):
      start = next(iter(graph))
      in_tree = set()
      heap = [(0, start)]
      total = 0
      while heap:
          w, u = heappop(heap)
          if u in in_tree:
              continue
          in_tree.add(u)
          total += w
          for v, weight in graph[u].items():
              if v not in in_tree:
                  heappush(heap, (weight, v))
      return total
`

const NEGATIVE: WeightedGraph = {
  A: { B: -2, C: 4 },
  B: { A: -2, C: 1, D: -3 },
  C: { A: 4, B: 1, D: 2 },
  D: { B: -3, C: 2 },
}

const SQUARE: WeightedGraph = {
  A: { B: 1, D: 1 },
  B: { A: 1, C: 1 },
  C: { B: 1, D: 1 },
  D: { A: 1, C: 1 },
}

/** Prim's implementation, its complexity, and negative weights. */
export const Prim = () => (
  <Sequence id="weighted-prim">
    <PythonCode
      skill="algorithms/graphs/prim"
      prompt={() => (
        <>
          <p>
            Write <code>prim(graph)</code>, which returns the total weight of a minimum spanning
            tree of <code>graph</code>, undirected and connected. Start from Dijkstra's code: what
            changes is the priority of a vertex.
          </p>
          <p>
            <strong>Example</strong>: with the graph of the slides, <code>prim(graph)</code> is{' '}
            <code>15</code>.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
        from heapq import heappop, heappush

        def prim(graph):
            pass

        graph = {
            "A": {"B": 5, "C": 1},
            "B": {"A": 5, "C": 3, "D": 2, "E": 8},
            "C": {"A": 1, "B": 3, "D": 6, "F": 7},
            "D": {"B": 2, "C": 6, "E": 5, "F": 4},
            "E": {"B": 8, "D": 5, "F": 3, "G": 6},
            "F": {"C": 7, "D": 4, "E": 3, "G": 2},
            "G": {"E": 6, "F": 2},
        }
        print(prim(graph))
      `}
      tests={(expect) => ({
        'The example': expect.function('prim').toBehaveLike(PRIM_MODEL, [[NETWORK]]),
        'The graph of Dijkstra': expect.function('prim').toBehaveLike(PRIM_MODEL, [[WEIGHTED]]),
        'Ties and a single vertex': expect
          .function('prim')
          .toBehaveLike(PRIM_MODEL, [[SQUARE], 'prim({"A": {}})']),
        'Negative weights': expect.function('prim').toBehaveLike(PRIM_MODEL, [[NEGATIVE]]),
      })}
      solution={{
        code: dedent /* python */ `
          from heapq import heappop, heappush

          def prim(graph):
              start = next(iter(graph))
              in_tree, total = set(), 0
              edges = [(0, start)]
              while edges:
                  weight, vertex = heappop(edges)
                  if vertex in in_tree:
                      continue
                  in_tree.add(vertex)
                  total += weight
                  for neighbour, w in graph[vertex].items():
                      if neighbour not in in_tree:
                          heappush(edges, (w, neighbour))
              return total
        `,
      }}
    />
    <MultipleChoice
      skill="algorithms/complexity/graphs"
      prompt={() => (
        <p>
          How does the running time of <code>prim</code> grow, with {tex`V`} vertices and {tex`E`}{' '}
          edges?
        </p>
      )}
      choices={{
        A: () => tex`O(V + E)`,
        B: () => tex`O((V + E) \log V)`,
        C: () => tex`O(V \cdot E)`,
        D: () => tex`O(V^2 \log V)`,
      }}
      answer={'B'}
    />
    <MultipleChoice
      skill="algorithms/graphs/prim"
      prompt={() => <p>Some weights are negative. What does Prim's algorithm do?</p>}
      choices={{
        A: 'It still finds a minimum spanning tree',
        B: 'It can give a wrong tree, as Dijkstra can give a wrong distance',
        C: 'It never stops',
        D: 'It needs Bellman-Ford first',
      }}
      answer={'A'}
    />
  </Sequence>
)
