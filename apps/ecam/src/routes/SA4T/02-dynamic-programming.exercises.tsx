import { tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'

/** The questions of every dynamic programme, left for the teacher, or the students, to answer. */
export function Questions() {
  return (
    <ol class="space-y-6">
      <li>
        <strong>Subproblems</strong>: which smaller problems of the same kind do we solve, and how
        many are there?
      </li>
      <li>
        <strong>Base cases</strong>: which subproblems are small enough to answer directly?
      </li>
      <li>
        <strong>Guess</strong>: what don't we know, so that we try every possibility and keep the
        best?
      </li>
      <li>
        <strong>Recurrence</strong>: how does a subproblem combine the answers of smaller ones, for
        each guess?
      </li>
      <li>
        <strong>Complexity</strong>: the number of subproblems times the time per subproblem,
        recursive calls apart.
      </li>
    </ol>
  )
}

export const NaiveComplexity = () => (
  <MultipleChoice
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

export const FibCalls = () => (
  <PythonCode
    id="dp-fib-calls"
    prompt={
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
    }
    initialCode={dedent /* python */ `
    calls = 0

    def fib(n):
        if n < 2:
            return 1
        return fib(n - 1) + fib(n - 2)

    fib(20)
  `}
    tests={(expect) => ({ 'The number of calls of fib(20)': expect.toShow(21891) })}
  />
)

export const MemoComplexity = () => (
  <MultipleChoice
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

export const GreedyCoins = () => (
  <MultipleChoice
    id="dp-greedy-coins"
    prompt={
      <p>
        With coins of 1, 3 and 4, a greedy cashier always gives the largest coin that fits. How many
        coins does it give for 6, and is it the fewest?
      </p>
    }
    choices={{
      A: '2 coins, the fewest',
      B: '3 coins, the fewest',
      C: '3 coins, but 2 are enough',
      D: '4 coins, but 3 are enough',
    }}
    answer={'C'}
  />
)

export * from './02-dynamic-programming.edit-distance.exercises'
export * from './02-dynamic-programming.knapsack.exercises'
export * from './02-dynamic-programming.lcs.exercises'
export * from './02-dynamic-programming.making-change.exercises'
export * from './02-dynamic-programming.more-practice.exercises'
