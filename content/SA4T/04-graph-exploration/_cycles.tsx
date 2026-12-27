import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { HasCycle } from './_cycles.step.tsx'

/** Which edges close a cycle, the code, its complexity, then undirected graphs. */
export const Cycles = () => (
  <Sequence id="graphs-cycles">
    <MultipleChoice
      skill="algorithms/graphs/dfs"
      prompt={
        <p>
          During a DFS of a directed graph, an edge {tex`u \to v`} leads to a vertex {tex`v`}{' '}
          already discovered. When does it close a cycle?
        </p>
      }
      choices={{
        A: 'Always',
        B: 'When v has finished',
        C: "When v is in progress: its call hasn't finished",
        D: 'When v was discovered first of all',
      }}
      answer={'C'}
    />
    <HasCycle />
    <MultipleChoice
      skill="algorithms/complexity/graphs"
      prompt={
        <p>
          How does the running time of <code>has_cycle</code> grow, with {tex`V`} vertices and{' '}
          {tex`E`} edges?
        </p>
      }
      choices={{
        A: tex`O(V + E)`,
        B: tex`O(V \log V)`,
        C: tex`O(V \cdot E)`,
        D: tex`O(V^2)`,
      }}
      answer={'A'}
    />
    <MultipleChoice
      skill="algorithms/graphs/dfs"
      prompt={
        <p>
          In an undirected graph, stored with each edge in the lists of both its ends,{' '}
          <code>has_cycle</code> answers <code>True</code> as soon as there is an edge. Why, and how
          should it be fixed?
        </p>
      }
      choices={{
        A: 'u → v → u looks like a cycle: ignore the edge back to the vertex that discovered u',
        B: 'Undirected graphs always have cycles: nothing to fix',
        C: 'The vertices are visited twice: use a set rather than a dictionary',
        D: 'The DFS starts from every vertex: start from a single one',
      }}
      answer={'A'}
    />
  </Sequence>
)
