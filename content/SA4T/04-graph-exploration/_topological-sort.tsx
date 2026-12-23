import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'
import { DIRECTED } from './_graphs'

export const CLOTHES = {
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
      skill="algorithms/graphs/topological-sort"
      prompt={() => (
        <>
          <p>An edge from a piece of clothing to another means that it must be put on first:</p>
          <ClothesCode />
          <p>Which order works?</p>
        </>
      )}
      choices={{
        A: 'socks, shoes, underwear, trousers, shirt, belt, tie, jacket, watch',
        B: 'shirt, tie, underwear, trousers, belt, jacket, socks, shoes, watch',
        C: 'underwear, trousers, belt, jacket, shirt, tie, socks, shoes, watch',
        D: 'watch, underwear, shirt, trousers, tie, jacket, belt, socks, shoes',
      }}
      answer={'B'}
    />
    <MultipleChoice
      skill="algorithms/graphs/topological-sort"
      prompt={() => (
        <p>
          In a graph without cycles, when the DFS call on a vertex {tex`u`} finishes, which vertices
          have already finished?
        </p>
      )}
      choices={{
        A: 'Only the neighbours of u',
        B: 'Every vertex that can be reached from u',
        C: 'Every vertex from which u can be reached',
        D: 'Every vertex discovered before u',
      }}
      answer={'B'}
    />
    <PythonCode
      skill="algorithms/graphs/topological-sort"
      prompt={() => (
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
      )}
      initialCode={dedent /* python */ `
        def topological_sort(graph):
            pass
      `}
      tests={(expect) => ({
        '`topological_sort` is defined': expect.function('topological_sort').toExist(),
        'The example': expect.function('topological_sort').toPass(TOPOLOGICAL_CHECK, [[CLOTHES]]),
        'An empty graph': expect
          .function('topological_sort')
          .toPass(TOPOLOGICAL_CHECK, ['topological_sort({})']),
        'The first vertex is not the start': expect
          .function('topological_sort')
          .toPass(TOPOLOGICAL_CHECK, ['topological_sort({"a": [], "b": ["a"], "c": ["b"]})']),
        'Several paths to the same vertex': expect
          .function('topological_sort')
          .toPass(TOPOLOGICAL_CHECK, [[DIRECTED]]),
      })}
      solution={{
        code: dedent /* python */ `
          def topological_sort(graph):
              seen, finished = set(), []

              def visit(vertex):
                  seen.add(vertex)
                  for neighbour in graph.get(vertex, []):
                      if neighbour not in seen:
                          visit(neighbour)
                  finished.append(vertex)

              for vertex in graph:
                  if vertex not in seen:
                      visit(vertex)
              return finished[::-1]
        `,
      }}
    />
    <MultipleChoice
      skill="algorithms/complexity/graphs"
      prompt={() => (
        <p>
          How does the running time of <code>topological_sort</code> grow, with {tex`V`} vertices
          and {tex`E`} edges?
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
      skill="algorithms/graphs/topological-sort"
      prompt={() => (
        <p>
          What does <code>topological_sort</code> return on a graph with a cycle, such as{' '}
          <code>{'{"a": ["b"], "b": ["a"]}'}</code>?
        </p>
      )}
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
