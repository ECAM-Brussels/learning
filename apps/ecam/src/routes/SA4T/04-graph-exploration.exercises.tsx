import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'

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
      prompt={
        <>
          <GridCode />
          <p>
            In which order does <code>bfs(graph, "A")</code> print the vertices?
          </p>
        </>
      }
      choices={orders}
      answer={'A'}
    />
    <MultipleChoice
      prompt={
        <>
          <GridCode />
          <p>
            In which order does <code>dfs(graph, "A", set())</code> print the vertices?
          </p>
        </>
      }
      choices={orders}
      answer={'B'}
    />
  </Sequence>
)

/** Why BFS and DFS take O(V + E), and what an adjacency matrix would cost. */
export const Complexity = () => (
  <Sequence id="graphs-complexity">
    <MultipleChoice
      prompt={
        <p>
          In <code>bfs</code>, how many times can a vertex be added to the queue?
        </p>
      }
      choices={{
        A: 'At most once',
        B: 'Once per neighbour',
        C: 'Once per vertex of the graph',
        D: 'As many times as it is taken out',
      }}
      answer={'A'}
    />
    <MultipleChoice
      prompt={
        <p>
          On an undirected graph with {tex`V`} vertices and {tex`E`} edges, reachable from{' '}
          <code>start</code>, how many times does the body of <code>for v in graph[u]</code> run in
          all, over the whole of <code>bfs</code>?
        </p>
      }
      choices={{ A: tex`E`, B: tex`2E`, C: tex`V \cdot E`, D: tex`V^2` }}
      answer={'B'}
    />
    <MultipleChoice
      prompt={
        <p>
          A graph can also be stored as an <strong>adjacency matrix</strong>, a {tex`V \times V`}{' '}
          table where <code>matrix[u][v]</code> tells whether there is an edge from {tex`u`} to{' '}
          {tex`v`}. Finding the neighbours of a vertex then goes through its row. How does{' '}
          <code>bfs</code> grow then?
        </p>
      }
      choices={{
        A: tex`O(V + E)`,
        B: tex`O(V \log V)`,
        C: tex`O(V^2)`,
        D: tex`O(V^2 \cdot E)`,
      }}
      answer={'C'}
    />
  </Sequence>
)

export * from './04-graph-exploration.shortest-paths.exercises'
export * from './04-graph-exploration.snakes-and-ladders.exercises'
export * from './04-graph-exploration.sudoku.exercises'
export * from './04-graph-exploration.topological-sort.exercises'
