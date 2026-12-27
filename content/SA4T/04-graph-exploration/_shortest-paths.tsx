import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { Distances, ShortestPath } from './_shortest-paths.step.tsx'

/** BFS's distances, their complexity, why not DFS, then the paths themselves with parent pointers. */
export const ShortestPaths = () => (
  <Sequence id="graphs-shortest-paths">
    <Distances />
    <MultipleChoice
      skill="algorithms/complexity/graphs"
      prompt={
        <p>
          How does the running time of <code>distances</code> grow, with {tex`V`} vertices and{' '}
          {tex`E`} edges?
        </p>
      }
      choices={{
        A: tex`O(V)`,
        B: tex`O(V + E)`,
        C: tex`O(V \cdot E)`,
        D: tex`O(V^2)`,
      }}
      answer={'B'}
    />
    <MultipleChoice
      skill="algorithms/graphs/bfs"
      prompt={
        <p>
          Why would a DFS, giving each vertex the distance of the vertex that discovered it plus 1,
          not give the distances?
        </p>
      }
      choices={{
        A: 'It does give them, in another order',
        B: 'It can reach a vertex by a long path before a short one, and never comes back to it',
        C: 'It misses the vertices out of reach of the start',
        D: 'It visits some vertices twice',
      }}
      answer={'B'}
    />
    <ShortestPath />
    <MultipleChoice
      skill="algorithms/complexity/graphs"
      prompt={
        <p>
          Once the parents are known, how long does walking back from <code>end</code> take, with a
          path of {tex`k`} edges?
        </p>
      }
      choices={{
        A: tex`O(1)`,
        B: tex`O(k)`,
        C: tex`O(V + E)`,
        D: tex`O(k^2)`,
      }}
      answer={'B'}
    />
  </Sequence>
)
