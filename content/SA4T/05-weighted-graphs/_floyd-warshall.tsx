import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { WriteFloydWarshall } from './_floyd-warshall.step.tsx'

export const FloydWarshallSubproblems = () => (
  <>
    {tex`FW(i, j, k)`}: shortest path from {tex`i`} to {tex`j`} via {tex`v_1, \ldots, v_k`} only.
  </>
)

/** Floyd-Warshall's distances, its complexity, how it compares with Dijkstra, and negative cycles. */
export const FloydWarshall = () => (
  <Sequence id="weighted-floyd-warshall">
    <WriteFloydWarshall />
    <MultipleChoice
      skill="algorithms/complexity/graphs"
      prompt={
        <p>
          How does the running time of <code>floyd_warshall</code> grow, with {tex`V`} vertices and{' '}
          {tex`E`} edges?
        </p>
      }
      choices={{
        A: tex`O(V \cdot E)`,
        B: tex`O(V^2)`,
        C: tex`O(V^2 \cdot E)`,
        D: tex`O(V^3)`,
      }}
      answer={'D'}
    />
    <MultipleChoice
      skill="algorithms/complexity/graphs"
      prompt={
        <p>
          The weights are positive and the graph is sparse: {tex`E`} is about {tex`V`}, as in a road
          network. How long does running Dijkstra from every vertex take, to find the distances
          between all pairs?
        </p>
      }
      choices={{
        A: tex`O(V \log V)`,
        B: tex`O(V^2 \log V)`,
        C: tex`O(V^3)`,
        D: tex`O(V^3 \log V)`,
      }}
      answer={'B'}
    />
    <MultipleChoice
      skill="algorithms/graphs/floyd-warshall"
      prompt={
        <p>
          <strong>Bonus.</strong> Run on a graph that has a negative cycle,{' '}
          <code>floyd_warshall</code> returns wrong distances. How can its result tell that there is
          such a cycle?
        </p>
      }
      choices={{
        A: tex`\texttt{dist[v][v]} < 0 \text{ for some vertex } v`,
        B: tex`\texttt{dist[u][v]} < 0 \text{ for some pair } u, v`,
        C: tex`\texttt{dist[u][v]} = \infty \text{ for some pair } u, v`,
        D: tex`\texttt{dist[u][v]} \neq \texttt{dist[v][u]} \text{ for some pair } u, v`,
      }}
      answer={'A'}
    />
  </Sequence>
)
