import { TreeDiagram, type TreeNode } from '@learning/components'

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
