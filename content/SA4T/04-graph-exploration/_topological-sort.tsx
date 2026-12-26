import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { WriteTopologicalSort } from './_topological-sort.step.tsx'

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

/** An order by hand, why reversing the finishing order works, the code, then its complexity and cycles. */
export const TopologicalSort = () => (
  <Sequence id="graphs-topological-sort">
    <MultipleChoice
      skill="algorithms/graphs/topological-sort"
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
      skill="algorithms/graphs/topological-sort"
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
    <WriteTopologicalSort />
    <MultipleChoice
      skill="algorithms/complexity/graphs"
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
      skill="algorithms/graphs/topological-sort"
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
