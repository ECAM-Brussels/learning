import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'
import { NEGATIVE } from './_bellman-ford'
import { ELECTRIC, WEIGHTED } from './_graphs'

const FLOYD_WARSHALL_MODEL = dedent /* python */ `
  import math

  def floyd_warshall(graph):
      dist = {u: {v: math.inf for v in graph} for u in graph}
      for u in graph:
          dist[u][u] = 0
          for v, w in graph[u].items():
              dist[u][v] = min(dist[u][v], w)
      for k in graph:
          for i in graph:
              for j in graph:
                  if dist[i][k] + dist[k][j] < dist[i][j]:
                      dist[i][j] = dist[i][k] + dist[k][j]
      return dist
`

export const FloydWarshallSubproblems = () => (
  <>
    {tex`FW(i, j, k)`}: shortest path from {tex`i`} to {tex`j`} via {tex`v_1, \ldots, v_k`} only.
  </>
)

/** Floyd-Warshall's distances, its complexity, how it compares with Dijkstra, and negative cycles. */
export const FloydWarshall = () => (
  <Sequence id="weighted-floyd-warshall">
    <PythonCode
      skill="algorithms/graphs/floyd-warshall"
      prompt={() => (
        <>
          <p>
            Write <code>floyd_warshall(graph)</code>, which returns a dictionary of dictionaries:{' '}
            <code>dist[u][v]</code> is the distance from <code>u</code> to <code>v</code>, for every
            pair of vertices, and <code>math.inf</code> when <code>v</code> can't be reached from{' '}
            <code>u</code>. The weights may be negative, but there is no negative cycle.
          </p>
          <p>
            <strong>Example</strong>: with the electric car's graph,{' '}
            <code>floyd_warshall(graph)["S"]</code> is{' '}
            <code>
              {'{'}"S": 0, "A": 2, "B": 6, "T": 4{'}'}
            </code>
            , and <code>floyd_warshall(graph)["T"]["S"]</code> is <code>math.inf</code>.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
        import math

        def floyd_warshall(graph):
            pass

        graph = {
            "S": {"A": 3, "B": 6},
            "A": {"T": 2},
            "B": {"A": -4, "T": 5},
            "T": {},
        }
        print(floyd_warshall(graph))
      `}
      tests={(expect) => ({
        'The example': expect
          .function('floyd_warshall')
          .toBehaveLike(FLOYD_WARSHALL_MODEL, [[ELECTRIC]]),
        'Positive weights, undirected': expect
          .function('floyd_warshall')
          .toBehaveLike(FLOYD_WARSHALL_MODEL, [[WEIGHTED]]),
        'Negative edges, a cycle, and vertices out of reach': expect
          .function('floyd_warshall')
          .toBehaveLike(FLOYD_WARSHALL_MODEL, [[NEGATIVE]]),
      })}
      solution={{
        code: dedent /* python */ `
          import math

          def floyd_warshall(graph):
              dist = {u: {v: math.inf for v in graph} for u in graph}
              for u in graph:
                  dist[u][u] = 0
                  for v, weight in graph[u].items():
                      dist[u][v] = min(dist[u][v], weight)
              for k in graph:
                  for u in graph:
                      for v in graph:
                          if dist[u][k] + dist[k][v] < dist[u][v]:
                              dist[u][v] = dist[u][k] + dist[k][v]
              return dist
        `,
      }}
    />
    <MultipleChoice
      skill="algorithms/complexity/graphs"
      prompt={() => (
        <p>
          How does the running time of <code>floyd_warshall</code> grow, with {tex`V`} vertices and{' '}
          {tex`E`} edges?
        </p>
      )}
      choices={{
        A: () => tex`O(V \cdot E)`,
        B: () => tex`O(V^2)`,
        C: () => tex`O(V^2 \cdot E)`,
        D: () => tex`O(V^3)`,
      }}
      answer={'D'}
    />
    <MultipleChoice
      skill="algorithms/complexity/graphs"
      prompt={() => (
        <p>
          The weights are positive and the graph is sparse: {tex`E`} is about {tex`V`}, as in a road
          network. How long does running Dijkstra from every vertex take, to find the distances
          between all pairs?
        </p>
      )}
      choices={{
        A: () => tex`O(V \log V)`,
        B: () => tex`O(V^2 \log V)`,
        C: () => tex`O(V^3)`,
        D: () => tex`O(V^3 \log V)`,
      }}
      answer={'B'}
    />
    <MultipleChoice
      skill="algorithms/graphs/floyd-warshall"
      prompt={() => (
        <p>
          <strong>Bonus.</strong> Run on a graph that has a negative cycle,{' '}
          <code>floyd_warshall</code> returns wrong distances. How can its result tell that there is
          such a cycle?
        </p>
      )}
      choices={{
        A: () => tex`\texttt{dist[v][v]} < 0 \text{ for some vertex } v`,
        B: () => tex`\texttt{dist[u][v]} < 0 \text{ for some pair } u, v`,
        C: () => tex`\texttt{dist[u][v]} = \infty \text{ for some pair } u, v`,
        D: () => tex`\texttt{dist[u][v]} \neq \texttt{dist[v][u]} \text{ for some pair } u, v`,
      }}
      answer={'A'}
    />
  </Sequence>
)
