import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'
import { DIRECTED } from './_graphs'
import { CLOTHES } from './_topological-sort'

const CYCLE_MODEL = dedent /* python */ `
  def has_cycle(graph):
      state = {}
      def visit(u):
          state[u] = "in progress"
          for v in graph[u]:
              if state.get(v) == "in progress" or (v not in state and visit(v)):
                  return True
          state[u] = "done"
          return False
      return any(u not in state and visit(u) for u in graph)
`

/** Which edges close a cycle, the code, its complexity, then undirected graphs. */
export const Cycles = () => (
  <Sequence id="graphs-cycles">
    <MultipleChoice
      skill="algorithms/graphs/dfs"
      prompt={() => (
        <p>
          During a DFS of a directed graph, an edge {tex`u \to v`} leads to a vertex {tex`v`}{' '}
          already discovered. When does it close a cycle?
        </p>
      )}
      choices={{
        A: 'Always',
        B: 'When v has finished',
        C: "When v is in progress: its call hasn't finished",
        D: 'When v was discovered first of all',
      }}
      answer={'C'}
    />
    <PythonCode
      skill="algorithms/graphs/dfs"
      prompt={() => (
        <>
          <p>
            Write <code>has_cycle(graph)</code>, which tells whether the directed graph{' '}
            <code>graph</code> has a cycle. Keep the state of each vertex, new, in progress or done,
            and start a DFS from every new vertex.
          </p>
          <p>
            <strong>Example</strong>:{' '}
            <code>has_cycle({'{"a": ["b"], "b": ["c"], "c": ["a"]}'})</code> is <code>True</code>,
            but <code>has_cycle({'{"a": ["b", "c"], "b": ["d"], "c": ["d"], "d": []}'})</code> is{' '}
            <code>False</code>: d is reached twice, but by no cycle.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
        def has_cycle(graph):
            pass
      `}
      tests={(expect) => ({
        'The examples': expect
          .function('has_cycle')
          .toBehaveLike(CYCLE_MODEL, [
            'has_cycle({"a": ["b"], "b": ["c"], "c": ["a"]})',
            'has_cycle({"a": ["b", "c"], "b": ["d"], "c": ["d"], "d": []})',
          ]),
        'An edge to itself': expect
          .function('has_cycle')
          .toBehaveLike(CYCLE_MODEL, ['has_cycle({"a": ["a"]})']),
        'The cycle is far from the first vertex': expect
          .function('has_cycle')
          .toBehaveLike(CYCLE_MODEL, [
            'has_cycle({"a": [], "b": ["c"], "c": ["d"], "d": ["e"], "e": ["c"]})',
          ]),
        'No cycles': expect
          .function('has_cycle')
          .toBehaveLike(CYCLE_MODEL, [[CLOTHES], [DIRECTED], 'has_cycle({})']),
      })}
      solution={{
        code: dedent /* python */ `
          def has_cycle(graph):
              state = {vertex: "new" for vertex in graph}

              def visit(vertex):
                  state[vertex] = "in progress"
                  for neighbour in graph.get(vertex, []):
                      if state.get(neighbour, "new") == "in progress":
                          return True
                      if state.get(neighbour, "new") == "new" and visit(neighbour):
                          return True
                  state[vertex] = "done"
                  return False

              return any(state[vertex] == "new" and visit(vertex) for vertex in graph)
        `,
      }}
    />
    <MultipleChoice
      skill="algorithms/complexity/graphs"
      prompt={() => (
        <p>
          How does the running time of <code>has_cycle</code> grow, with {tex`V`} vertices and{' '}
          {tex`E`} edges?
        </p>
      )}
      choices={{
        A: () => tex`O(V + E)`,
        B: () => tex`O(V \log V)`,
        C: () => tex`O(V \cdot E)`,
        D: () => tex`O(V^2)`,
      }}
      answer={'A'}
    />
    <MultipleChoice
      skill="algorithms/graphs/dfs"
      prompt={() => (
        <p>
          In an undirected graph, stored with each edge in the lists of both its ends,{' '}
          <code>has_cycle</code> answers <code>True</code> as soon as there is an edge. Why, and how
          should it be fixed?
        </p>
      )}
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
