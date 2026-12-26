import { TreeDiagram, type TreeNode } from '@learning/components'
import { tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
export { FibCalls } from './_fibonacci.step.tsx'

const colors = { 3: 'orange', 2: 'blue' } as const

/** The calls of the naive `fib(n)`, the calls of `fib(3)` and `fib(2)` in colour. */
const calls = (n: number): TreeNode => ({
  label: `fib(${n})`,
  color: colors[n as keyof typeof colors],
  children: n < 2 ? [] : [calls(n - 1), calls(n - 2)],
})

/** The recursion tree of the naive `fib(5)`: the same calls, in colour, are computed again and again. */
export const FibTree = () => (
  <TreeDiagram tree={calls(5)} shape="box" mono spacing={[95, 105]} class="h-130" />
)

export const NaiveComplexity = () => (
  <MultipleChoice
    skill="algorithms/complexity/dynamic-programming"
    id="dp-naive-complexity"
    prompt={
      <p>
        How does the running time of the naive <code>fib(n)</code> grow with <code>n</code>?
      </p>
    }
    choices={{
      A: tex`O(n)`,
      B: tex`O(n^2)`,
      C: tex`O(n \log n)`,
      D: tex`\text{exponential in } n`,
    }}
    answer={'D'}
  />
)

export const MemoComplexity = () => (
  <MultipleChoice
    skill="algorithms/complexity/dynamic-programming"
    id="dp-memo-complexity"
    prompt={
      <p>
        With memoization, how does the running time of <code>fib(n)</code> grow, counting additions
        as constant time?
      </p>
    }
    choices={{
      A: tex`O(1)`,
      B: tex`O(n)`,
      C: tex`O(n^2)`,
      D: tex`\text{exponential in } n`,
    }}
    answer={'B'}
  />
)
