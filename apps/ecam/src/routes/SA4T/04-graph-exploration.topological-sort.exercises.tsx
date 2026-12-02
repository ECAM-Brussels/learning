import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'
import { DIRECTED } from './04-graph-exploration.shared'

const CLOTHES = {
  underwear: ['trousers', 'shoes'],
  trousers: ['belt', 'shoes'],
  belt: ['jacket'],
  shirt: ['belt', 'tie'],
  tie: ['jacket'],
  jacket: [],
  socks: ['shoes'],
  shoes: [],
  watch: [],
}

const ClothesCode = () => (
  <pre class="text-sm">{`clothes = {
    "underwear": ["trousers", "shoes"],
    "trousers": ["belt", "shoes"],
    "belt": ["jacket"],
    "shirt": ["belt", "tie"],
    "tie": ["jacket"],
    "jacket": [],
    "socks": ["shoes"],
    "shoes": [],
    "watch": [],
}`}</pre>
)

const TOPOLOGICAL_CHECK = dedent /* python */ `
  def check(topological_sort, graph):
      order = topological_sort(graph)
      if sorted(order) != sorted(graph):
          return f"{order} doesn't hold every vertex exactly once"
      position = {u: i for i, u in enumerate(order)}
      for u in graph:
          for v in graph[u]:
              if position[u] > position[v]:
                  return f"{v} comes before {u}, despite the edge {u} → {v}"
`

/** An order by hand, why reversing the finishing order works, the code, then its complexity and cycles. */
export const TopologicalSort = () => (
  <Sequence id="graphs-topological-sort">
    <MultipleChoice
      prompt={
        <>
          <p>An edge from a piece of clothing to another means that it must be put on first:</p>
          <ClothesCode />
          <p>Which order works?</p>
        </>
      }
      choices={{
        A: 'socks, shoes, underwear, trousers, shirt, belt, tie, jacket, watch',
        B: 'shirt, tie, underwear, trousers, belt, jacket, socks, shoes, watch',
        C: 'underwear, trousers, belt, jacket, shirt, tie, socks, shoes, watch',
        D: 'watch, underwear, shirt, trousers, tie, jacket, belt, socks, shoes',
      }}
      answer={'B'}
    />
    <MultipleChoice
      prompt={
        <p>
          In a graph without cycles, when the DFS call on a vertex {tex`u`} finishes, which vertices
          have already finished?
        </p>
      }
      choices={{
        A: 'Only the neighbours of u',
        B: 'Every vertex that can be reached from u',
        C: 'Every vertex from which u can be reached',
        D: 'Every vertex discovered before u',
      }}
      answer={'B'}
    />
    <PythonCode
      prompt={
        <>
          <p>
            A <strong>topological sort</strong> of a directed graph without cycles lists its
            vertices so that every edge goes from a vertex to a later one. Since every vertex
            finishes after those it leads to, the vertices sorted by decreasing finishing time are
            one. Write <code>topological_sort(graph)</code>, which returns such a list: start a DFS
            from every vertex not yet seen, add each vertex to a list when its call finishes, and
            reverse the list.
          </p>
          <p>
            <strong>Example</strong>: <code>topological_sort(clothes)</code> can return{' '}
            <code>
              ["watch", "socks", "shirt", "tie", "underwear", "trousers", "shoes", "belt", "jacket"]
            </code>
            : any order that works is right.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
        def topological_sort(graph):
            pass
      `}
      tests={(expect) => ({
        'topological_sort is defined': expect.function('topological_sort').toExist(),
        'The example': expect.function('topological_sort').toPass(TOPOLOGICAL_CHECK, [[CLOTHES]]),
        'An empty graph': expect.function('topological_sort').toPass(TOPOLOGICAL_CHECK, [[{}]]),
        'The first vertex is not the start': expect
          .function('topological_sort')
          .toPass(TOPOLOGICAL_CHECK, [[{ a: [], b: ['a'], c: ['b'] }]]),
        'Several paths to the same vertex': expect
          .function('topological_sort')
          .toPass(TOPOLOGICAL_CHECK, [[DIRECTED]]),
      })}
    />
    <MultipleChoice
      prompt={
        <p>
          How does the running time of <code>topological_sort</code> grow, with {tex`V`} vertices
          and {tex`E`} edges?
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
      prompt={
        <p>
          What does <code>topological_sort</code> return on a graph with a cycle, such as{' '}
          <code>{'{"a": ["b"], "b": ["a"]}'}</code>?
        </p>
      }
      choices={{
        A: 'It loops forever',
        B: 'An error',
        C: 'A list where some edge goes backwards, since no order works',
        D: 'A list where every edge goes forward',
      }}
      answer={'C'}
    />
  </Sequence>
)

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
    <PythonCode
      prompt={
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
      }
      initialCode={dedent /* python */ `
        def has_cycle(graph):
            pass
      `}
      tests={(expect) => ({
        'The examples': expect
          .function('has_cycle')
          .toBehaveLike(CYCLE_MODEL, [
            [{ a: ['b'], b: ['c'], c: ['a'] }],
            [{ a: ['b', 'c'], b: ['d'], c: ['d'], d: [] }],
          ]),
        'An edge to itself': expect
          .function('has_cycle')
          .toBehaveLike(CYCLE_MODEL, [[{ a: ['a'] }]]),
        'The cycle is far from the first vertex': expect
          .function('has_cycle')
          .toBehaveLike(CYCLE_MODEL, [[{ a: [], b: ['c'], c: ['d'], d: ['e'], e: ['c'] }]]),
        'No cycles': expect
          .function('has_cycle')
          .toBehaveLike(CYCLE_MODEL, [[CLOTHES], [DIRECTED], [{}]]),
      })}
    />
    <MultipleChoice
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
