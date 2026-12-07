import { GraphDiagram } from '@learning/components'
import { For } from 'solid-js'

/** A weighted graph as in Python: for each vertex, the weight of the edge to each of its neighbours. */
export type WeightedGraph = Record<string, Record<string, number>>

/** Its lightest path from A to F takes 5 edges, where the paths of fewest edges take 3 and weigh more. */
export const WEIGHTED: WeightedGraph = {
  A: { B: 4, C: 2 },
  B: { A: 4, C: 1, D: 5 },
  C: { A: 2, B: 1, D: 8, E: 10 },
  D: { B: 5, C: 8, E: 2, F: 6 },
  E: { C: 10, D: 2, F: 3 },
  F: { D: 6, E: 3 },
}

/** An electric car's energy, in kWh: going down from B to A recharges the battery, which Dijkstra misses. */
export const ELECTRIC: WeightedGraph = {
  S: { A: 3, B: 6 },
  A: { T: 2 },
  B: { A: -4, T: 5 },
  T: {},
}

export const positions: Record<string, [number, number]> = {
  A: [80, 150],
  B: [250, 50],
  C: [250, 250],
  D: [450, 50],
  E: [450, 250],
  F: [620, 150],
}

const electricPositions: Record<string, [number, number]> = {
  S: [60, 150],
  B: [260, 40],
  A: [260, 260],
  T: [460, 150],
}

export function dijkstra(graph: WeightedGraph, start: string) {
  const dist: Record<string, number> = { [start]: 0 }
  const parent: Record<string, string> = {}
  const done = new Set<string>()
  while (true) {
    const u = Object.keys(dist)
      .filter((v) => !done.has(v))
      .sort((a, b) => dist[a]! - dist[b]!)[0]
    if (u === undefined) return { dist, parent }
    done.add(u)
    for (const [v, w] of Object.entries(graph[u]!)) {
      if (!(v in dist) || dist[u]! + w < dist[v]!) {
        dist[v] = dist[u]! + w
        parent[v] = u
      }
    }
  }
}

const result = dijkstra(WEIGHTED, 'A')

export const Weighted = () => <GraphDiagram graph={WEIGHTED} positions={positions} />

export const LightestPath = () => (
  <GraphDiagram
    graph={WEIGHTED}
    positions={positions}
    highlighted={[
      ['A', 'C'],
      ['C', 'B'],
      ['B', 'D'],
      ['D', 'E'],
      ['E', 'F'],
    ]}
  />
)

/** An edge u → v that improves v's distance, 9, to 5 + 3. */
export const Relaxing = () => (
  <GraphDiagram
    graph={{ s: { u: 5, v: 9 }, u: { v: 3 }, v: {} }}
    positions={{ s: [60, 150], u: [260, 40], v: [460, 150] }}
    directed
    colors={{ u: 'blue', v: 'blue' }}
    highlighted={[['u', 'v']]}
    labels={{ s: 0, u: 5, v: '9 → 8' }}
  />
)

/** Dijkstra's start: A at distance 0, the others unknown. */
export const DijkstraStart = () => (
  <GraphDiagram
    graph={WEIGHTED}
    positions={positions}
    colors={{ A: 'blue' }}
    class="w-full"
    labels={Object.fromEntries(Object.keys(WEIGHTED).map((v) => [v, v === 'A' ? 0 : '∞']))}
  />
)

/** Dijkstra's distances from A, and the edges that last lowered them. */
export const DijkstraResult = () => (
  <GraphDiagram
    graph={WEIGHTED}
    positions={positions}
    colors={Object.fromEntries(Object.keys(WEIGHTED).map((v) => [v, 'orange'] as const))}
    labels={result.dist}
    highlighted={Object.entries(result.parent)}
  />
)

/**
 * A table for an algorithm run by hand, one row per vertex it takes, which the teacher completes during the lecture;
 * `filled` gives its first rows, the vertex taken out first.
 */
export const ByHandTable = (props: {
  graph: WeightedGraph
  filled: string[][]
  heading: string
}) => (
  <table class="w-full table-fixed border-collapse text-center">
    <thead>
      <tr>
        <th class="w-40 border border-slate-400 p-2">{props.heading}</th>
        <For each={Object.keys(props.graph)}>
          {(vertex) => <th class="border border-slate-400 p-2">{vertex}</th>}
        </For>
      </tr>
    </thead>
    <tbody>
      <For each={Array.from({ length: Object.keys(props.graph).length + 1 }, (_, i) => i)}>
        {(row) => (
          <tr class="h-14">
            <td class="border border-slate-400">{props.filled[row]?.[0]}</td>
            <For each={Object.keys(props.graph)}>
              {(_, i) => <td class="border border-slate-400">{props.filled[row]?.[i() + 1]}</td>}
            </For>
          </tr>
        )}
      </For>
    </tbody>
  </table>
)

/** Dijkstra from A: the start, then A taken out; a vertex taken out shows a dash, its distance being final. */
export const DijkstraTable = () => (
  <ByHandTable
    graph={WEIGHTED}
    heading="Taken out"
    filled={[
      ['', '0', '∞', '∞', '∞', '∞', '∞'],
      ['A', '—', '4', '2', '∞', '∞', '∞'],
    ]}
  />
)

export const Electric = () => (
  <GraphDiagram graph={ELECTRIC} positions={electricPositions} directed />
)
