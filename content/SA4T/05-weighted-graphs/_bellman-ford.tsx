import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'
import { ELECTRIC, WEIGHTED, type WeightedGraph } from './_graphs'

/** Negative edges and a cycle of positive weight, c → b → d → e → f → c; g can't be reached from a. */
export const NEGATIVE: WeightedGraph = {
  a: { b: 4, c: 5 },
  b: { d: -2 },
  c: { b: -3, e: 2 },
  d: { e: 1, f: 3 },
  e: { f: -1 },
  f: { c: 6 },
  g: { a: 1 },
}

/** a → b → c → a weighs -2; d lies beyond the cycle. */
const NEGATIVE_CYCLE: WeightedGraph = {
  a: { b: 1 },
  b: { c: -2 },
  c: { a: -1, d: 3 },
  d: {},
}

/** The negative cycle x → y → x can't be reached from s. */
const CYCLE_OUT_OF_REACH: WeightedGraph = {
  s: { t: 2 },
  t: {},
  x: { y: -3 },
  y: { x: 1 },
}

const BELLMAN_FORD_MODEL = dedent /* python */ `
  def bellman_ford(graph, start):
      dist = {start: 0}
      for _ in range(len(graph) - 1):
          for u in graph:
              if u in dist:
                  for v, w in graph[u].items():
                      if v not in dist or dist[u] + w < dist[v]:
                          dist[v] = dist[u] + w
      return dist
`

const NEGATIVE_CYCLE_MODEL = dedent /* python */ `
  def has_negative_cycle(graph, start):
      dist = {start: 0}
      for _ in range(len(graph) - 1):
          for u in graph:
              if u in dist:
                  for v, w in graph[u].items():
                      if v not in dist or dist[u] + w < dist[v]:
                          dist[v] = dist[u] + w
      return any(dist[u] + w < dist[v] for u in dist for v, w in graph[u].items())
`

export const BellmanFordSubproblems = () => (
  <>
    {tex`BF(v, k)`}: shortest path to {tex`v`} using {tex`\leq k`} edges.
  </>
)

/** Bellman-Ford's distances, its complexity, then, as a bonus, negative cycles. */
export const BellmanFord = () => (
  <Sequence id="weighted-bellman-ford">
    <PythonCode
      skill="algorithms/graphs/bellman-ford"
      prompt={() => (
        <>
          <p>
            Write <code>bellman_ford(graph, start)</code>, which returns a dictionary of the
            distance from <code>start</code> to every vertex it can reach, in a directed graph whose
            weights may be negative, but without a negative cycle.
          </p>
          <p>
            <strong>Example</strong>: with the electric car's graph,{' '}
            <code>bellman_ford(graph, "S")</code> is{' '}
            <code>
              {'{'}"S": 0, "A": 2, "B": 6, "T": 4{'}'}
            </code>
            .
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
        def bellman_ford(graph, start):
            pass

        graph = {
            "S": {"A": 3, "B": 6},
            "A": {"T": 2},
            "B": {"A": -4, "T": 5},
            "T": {},
        }
        print(bellman_ford(graph, "S"))
      `}
      tests={(expect) => ({
        'The example': expect
          .function('bellman_ford')
          .toBehaveLike(BELLMAN_FORD_MODEL, [[ELECTRIC, 'S']]),
        'Positive weights, undirected': expect
          .function('bellman_ford')
          .toBehaveLike(BELLMAN_FORD_MODEL, [
            [WEIGHTED, 'A'],
            [WEIGHTED, 'F'],
          ]),
        'Negative edges, a cycle, and vertices out of reach': expect
          .function('bellman_ford')
          .toBehaveLike(BELLMAN_FORD_MODEL, [
            [NEGATIVE, 'a'],
            [NEGATIVE, 'g'],
            [NEGATIVE, 'e'],
          ]),
      })}
      solution={{
        code: dedent /* python */ `
          import math

          def relax_all(graph, dist):
              improved = False
              for u in graph:
                  if u not in dist:
                      continue
                  for v, weight in graph[u].items():
                      if dist[u] + weight < dist.get(v, math.inf):
                          dist[v] = dist[u] + weight
                          improved = True
              return improved

          def bellman_ford(graph, start):
              dist = {start: 0}
              for _ in range(len(graph) - 1):
                  relax_all(graph, dist)
              return dist
        `,
      }}
    />
    <MultipleChoice
      skill="algorithms/complexity/graphs"
      prompt={() => (
        <p>
          How does the running time of <code>bellman_ford</code> grow, with {tex`V`} vertices and{' '}
          {tex`E`} edges?
        </p>
      )}
      choices={{
        A: () => tex`O(V + E)`,
        B: () => tex`O((V + E) \log V)`,
        C: () => tex`O(V \cdot E)`,
        D: () => tex`O(V^3)`,
      }}
      answer={'C'}
    />
    <PythonCode
      skill="algorithms/graphs/bellman-ford"
      prompt={() => (
        <p>
          <strong>Bonus.</strong> Write <code>has_negative_cycle(graph, start)</code>, which tells
          whether a negative cycle can be reached from <code>start</code>. After {tex`V - 1`}{' '}
          rounds, what would one more round do?
        </p>
      )}
      initialCode={dedent /* python */ `
        def has_negative_cycle(graph, start):
            pass
      `}
      tests={(expect) => ({
        'Without a negative cycle': expect
          .function('has_negative_cycle')
          .toBehaveLike(NEGATIVE_CYCLE_MODEL, [
            [ELECTRIC, 'S'],
            [NEGATIVE, 'a'],
          ]),
        'With a negative cycle': expect
          .function('has_negative_cycle')
          .toBehaveLike(NEGATIVE_CYCLE_MODEL, [
            [NEGATIVE_CYCLE, 'a'],
            [NEGATIVE_CYCLE, 'c'],
          ]),
        'A negative cycle out of reach': expect
          .function('has_negative_cycle')
          .toBehaveLike(NEGATIVE_CYCLE_MODEL, [
            [CYCLE_OUT_OF_REACH, 's'],
            [CYCLE_OUT_OF_REACH, 'x'],
          ]),
      })}
      solution={{
        code: dedent /* python */ `
          import math

          def relax_all(graph, dist):
              improved = False
              for u in graph:
                  if u not in dist:
                      continue
                  for v, weight in graph[u].items():
                      if dist[u] + weight < dist.get(v, math.inf):
                          dist[v] = dist[u] + weight
                          improved = True
              return improved

          def has_negative_cycle(graph, start):
              dist = {start: 0}
              for _ in range(len(graph) - 1):
                  relax_all(graph, dist)
              return relax_all(graph, dist)
        `,
      }}
    />
  </Sequence>
)
