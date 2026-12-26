import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { HasNegativeCycle, WriteBellmanFord } from './_bellman-ford.step.tsx'
import { type WeightedGraph } from './_graphs'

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
export const NEGATIVE_CYCLE: WeightedGraph = {
  a: { b: 1 },
  b: { c: -2 },
  c: { a: -1, d: 3 },
  d: {},
}

/** The negative cycle x → y → x can't be reached from s. */
export const CYCLE_OUT_OF_REACH: WeightedGraph = {
  s: { t: 2 },
  t: {},
  x: { y: -3 },
  y: { x: 1 },
}

export const BellmanFordSubproblems = () => (
  <>
    {tex`BF(v, k)`}: shortest path to {tex`v`} using {tex`\leq k`} edges.
  </>
)

/** Bellman-Ford's distances, its complexity, then, as a bonus, negative cycles. */
export const BellmanFord = () => (
  <Sequence id="weighted-bellman-ford">
    <WriteBellmanFord />
    <MultipleChoice
      skill="algorithms/complexity/graphs"
      prompt={
        <p>
          How does the running time of <code>bellman_ford</code> grow, with {tex`V`} vertices and{' '}
          {tex`E`} edges?
        </p>
      }
      choices={{
        A: tex`O(V + E)`,
        B: tex`O((V + E) \log V)`,
        C: tex`O(V \cdot E)`,
        D: tex`O(V^3)`,
      }}
      answer={'C'}
    />
    <HasNegativeCycle />
  </Sequence>
)
