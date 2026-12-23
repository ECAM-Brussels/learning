import { Attempt, GraphDiagram } from '@learning/components'
import { createStep, omitFromJSON } from '@learning/core'
import { For, Show } from 'solid-js'
import * as v from 'valibot'
import { dijkstra, positions, type WeightedGraph } from './_graphs'

/** The order a student wrote, such as "A, C, B" or "A C B". */
export const parseOrder = (text: string | undefined) =>
  (text ?? '')
    .split(/[\s,;>→-]+/)
    .filter(Boolean)
    .map((vertex) => vertex.toUpperCase())

/** Whether Dijkstra can take the vertices out in this order: any vertex of smallest distance may come next on a tie. */
export function isDijkstraOrder(graph: WeightedGraph, start: string, order: string[]) {
  const dist: Record<string, number> = { [start]: 0 }
  const done = new Set<string>()
  for (const u of order) {
    const pending = Object.keys(dist).filter((vertex) => !done.has(vertex))
    if (!pending.includes(u) || pending.some((vertex) => dist[vertex]! < dist[u]!)) return false
    done.add(u)
    for (const [vertex, w] of Object.entries(graph[u]!)) {
      if (!(vertex in dist) || dist[u]! + w < dist[vertex]!) dist[vertex] = dist[u]! + w
    }
  }
  return done.size === Object.keys(dist).length
}

export function wrongDistances(
  graph: WeightedGraph,
  start: string,
  answers: Record<string, string> = {},
) {
  const { dist } = dijkstra(graph, start)
  return Object.keys(graph).filter(
    (vertex) => Number(answers[vertex]?.trim() || Number.NaN) !== dist[vertex],
  )
}

/**
 * Dijkstra applied by hand to a graph whose vertices can all be reached:
 * the order in which the vertices are taken out, then the distance of each.
 */
export const DijkstraByHand = createStep({
  skill: 'algorithms/graphs/dijkstra',
  schema: {
    data: {
      /** A weighted graph as in Python, whose vertices are letters. */
      graph: v.record(v.string(), v.record(v.string(), v.number())),
      start: v.string(),
      positions: omitFromJSON(v.custom<Record<string, readonly [number, number]>>(() => true)),
    },
    inputs: { order: 'string', distances: v.record(v.string(), v.string()) },
  },
  prompt: (ctx) => (
    <>
      <p>
        Apply Dijkstra's algorithm from {ctx.data.start}, on paper, then give the order in which the
        vertices are taken out, and the distance from {ctx.data.start} to each vertex.
      </p>
      <GraphDiagram graph={ctx.data.graph} positions={ctx.data.positions} class="w-full max-w-lg" />
      <Attempt>
        <div class="my-4 max-w-full min-w-0 space-y-4">
          <label class="block">
            Order (e.g. <code>A, B, C, D, E, F</code>): <ctx.fields.order />
          </label>
          <table class="border-collapse text-center">
            <tbody>
              <tr>
                <th class="border border-slate-300 px-3 py-1">Vertex</th>
                <For each={Object.keys(ctx.data.graph)}>
                  {(vertex) => <th class="border border-slate-300 px-3 py-1">{vertex}</th>}
                </For>
              </tr>
              <tr>
                <th class="border border-slate-300 px-3 py-1">Distance</th>
                <For each={Object.keys(ctx.data.graph)}>
                  {(vertex) => (
                    <td class="border border-slate-300 p-1">
                      <input
                        class="w-14 rounded-sm border border-gray-200 text-center"
                        inputmode="numeric"
                        aria-label={`Distance to ${vertex}`}
                        disabled={ctx.draft.readOnly}
                        value={ctx.draft.saved?.distances?.[vertex] ?? ''}
                        onInput={(event) => {
                          const value = event.currentTarget.value
                          ctx.draft.set('distances', (previous) => ({
                            ...previous,
                            [vertex]: value,
                          }))
                        }}
                      />
                    </td>
                  )}
                </For>
              </tr>
            </tbody>
          </table>
        </div>
      </Attempt>
    </>
  ),
  grade: (ctx) =>
    isDijkstraOrder(ctx.data.graph, ctx.data.start, parseOrder(ctx.inputs.order)) &&
    wrongDistances(ctx.data.graph, ctx.data.start, ctx.inputs.distances).length === 0,
  feedback: (ctx) => (
    <Show when={!ctx.correct}>
      <ul class="list-disc pl-6">
        <Show when={!isDijkstraOrder(ctx.data.graph, ctx.data.start, parseOrder(ctx.inputs.order))}>
          <li>
            The order is not right: each time, the vertex taken out is the closest one not yet done.
          </li>
        </Show>
        <Show when={wrongDistances(ctx.data.graph, ctx.data.start, ctx.inputs.distances).length}>
          <li>
            Wrong distances:{' '}
            {wrongDistances(ctx.data.graph, ctx.data.start, ctx.inputs.distances).join(', ')}.
          </li>
        </Show>
      </ul>
      <ctx.Self />
    </Show>
  ),
})

/** Its order, A C B E D F, differs from the vertices', and D's distance drops twice. */
export const PRACTICE: WeightedGraph = {
  A: { B: 7, C: 3 },
  B: { A: 7, C: 2, D: 4 },
  C: { A: 3, B: 2, D: 8, E: 4 },
  D: { B: 4, C: 8, E: 1, F: 5 },
  E: { C: 4, D: 1, F: 9 },
  F: { D: 5, E: 9 },
}

export const DijkstraPractice = () => (
  <DijkstraByHand id="weighted-dijkstra-by-hand" graph={PRACTICE} start="A" positions={positions} />
)
