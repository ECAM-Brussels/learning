import { TreeDiagram, type TreeNode } from '@learning/components'
import { tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'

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
    prompt={() => (
      <p>
        How does the running time of the naive <code>fib(n)</code> grow with <code>n</code>?
      </p>
    )}
    choices={{
      A: () => tex`O(n)`,
      B: () => tex`O(n^2)`,
      C: () => tex`O(n \log n)`,
      D: () => tex`\text{exponential in } n`,
    }}
    answer={'D'}
  />
)

export const FibCalls = () => (
  <PythonCode
    skill="algorithms/dynamic-programming/memoization"
    id="dp-fib-calls"
    prompt={() => (
      <>
        <p>
          The naive <code>fib</code> calls itself again and again. Add a global counter{' '}
          <code>calls</code>, increased by 1 at the start of each call (declare it with{' '}
          <code>global calls</code> inside the function), then print how many calls{' '}
          <code>fib(20)</code> makes.
        </p>
        <p>
          <strong>Example</strong>: <code>fib(3)</code> makes 5 calls, to <code>fib(3)</code>,{' '}
          <code>fib(2)</code>, <code>fib(1)</code> twice and <code>fib(0)</code>.
        </p>
      </>
    )}
    initialCode={dedent /* python */ `
    calls = 0

    def fib(n):
        if n < 2:
            return 1
        return fib(n - 1) + fib(n - 2)

    fib(20)
  `}
    tests={(expect) => ({ 'The number of calls of fib(20)': expect.toShow(21891) })}
    solution={{
      code: dedent /* python */ `
        calls = 0

        def fib(n):
            global calls
            calls += 1
            if n < 2:
                return 1
            return fib(n - 1) + fib(n - 2)

        fib(20)
        print(calls)
      `,
    }}
  />
)

export const MemoComplexity = () => (
  <MultipleChoice
    skill="algorithms/complexity/dynamic-programming"
    id="dp-memo-complexity"
    prompt={() => (
      <p>
        With memoization, how does the running time of <code>fib(n)</code> grow, counting additions
        as constant time?
      </p>
    )}
    choices={{
      A: () => tex`O(1)`,
      B: () => tex`O(n)`,
      C: () => tex`O(n^2)`,
      D: () => tex`\text{exponential in } n`,
    }}
    answer={'B'}
  />
)
