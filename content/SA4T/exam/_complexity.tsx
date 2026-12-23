import { Highlight } from '@learning/components'
import { defineQuestion, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import type { SkillId } from '@learning/skills'
import { dedent } from 'es-toolkit/string'

type Question = {
  code: string
  /** What the running time is a function of, such as "the length n of xs". */
  of: string
  answer: string
  distractors: string[]
}

const buildChoices = (question: Question) => ({
  answer: question.answer,
  choices: Object.fromEntries(
    [question.answer, ...question.distractors].map((key) => [key, () => tex`${key}`]),
  ),
  shuffle: true,
})

/** Questions asking the running time of one of these codes, drawn at random. */
const complexityQuestion = <const Id extends string>(
  id: Id,
  skill: SkillId,
  questions: Question[],
) =>
  defineQuestion(id, {
    skill,
    step: MultipleChoice,
    generate: (random) => ({ question: random.int(0, questions.length) }),
    render: (data) => ({
      prompt: () => (
        <>
          <Highlight lang="python" code={questions[data.question]!.code} />
          <p>How does the running time grow with {questions[data.question]!.of}?</p>
        </>
      ),
      ...buildChoices(questions[data.question]!),
    }),
  })

export const divideAndConquerComplexity = complexityQuestion(
  'algorithms/exam/complexity-dc',
  'algorithms/complexity/divide-and-conquer',
  [
    {
      code: dedent /* python */ `
      def contains(xs, x, lo, hi):
          if lo >= hi:
              return False
          mid = (lo + hi) // 2
          if xs[mid] == x:
              return True
          if xs[mid] < x:
              return contains(xs, x, mid + 1, hi)
          return contains(xs, x, lo, mid)
    `,
      of: 'the length n of the sorted list xs, for contains(xs, x, 0, len(xs))',
      answer: 'O(\\log n)',
      distractors: ['O(n)', 'O(n \\log n)', 'O(1)'],
    },
    {
      code: dedent /* python */ `
      def total(xs):
          if len(xs) == 1:
              return xs[0]
          mid = len(xs) // 2
          return total(xs[:mid]) + total(xs[mid:])
    `,
      of: 'the length n of xs (slicing copies the list)',
      answer: 'O(n \\log n)',
      distractors: ['O(n)', 'O(\\log n)', 'O(n^2)'],
    },
    {
      code: dedent /* python */ `
      def largest(xs, lo, hi):
          if hi - lo == 1:
              return xs[lo]
          mid = (lo + hi) // 2
          return max(largest(xs, lo, mid), largest(xs, mid, hi))
    `,
      of: 'the length n of xs, for largest(xs, 0, len(xs))',
      answer: 'O(n)',
      distractors: ['O(\\log n)', 'O(n \\log n)', 'O(n^2)'],
    },
    {
      code: dedent /* python */ `
      def power(x, n):
          if n == 0:
              return 1
          half = power(x, n // 2)
          if n % 2 == 0:
              return half * half
          return half * half * x
    `,
      of: 'n',
      answer: 'O(\\log n)',
      distractors: ['O(n)', 'O(\\sqrt n)', 'O(n \\log n)'],
    },
    {
      code: dedent /* python */ `
      def power(x, n):
          if n == 0:
              return 1
          if n % 2 == 0:
              return power(x, n // 2) * power(x, n // 2)
          return power(x, n // 2) * power(x, n // 2) * x
    `,
      of: 'n',
      answer: 'O(n)',
      distractors: ['O(\\log n)', 'O(n \\log n)', 'O(n^2)'],
    },
    {
      code: dedent /* python */ `
      def f(xs):
          if len(xs) <= 1:
              return 0
          mid = len(xs) // 2
          pairs = sum(1 for a in xs for b in xs if a < b)
          return pairs + f(xs[:mid]) + f(xs[mid:])
    `,
      of: 'the length n of xs',
      answer: 'O(n^2)',
      distractors: ['O(n \\log n)', 'O(n^2 \\log n)', 'O(n^3)'],
    },
  ],
)

export const dynamicProgrammingComplexity = complexityQuestion(
  'algorithms/exam/complexity-dp',
  'algorithms/complexity/dynamic-programming',
  [
    {
      code: dedent /* python */ `
      from functools import cache

      def lcs(a, b):
          @cache
          def L(i, j):
              if i == len(a) or j == len(b):
                  return 0
              if a[i] == b[j]:
                  return 1 + L(i + 1, j + 1)
              return max(L(i + 1, j), L(i, j + 1))
          return L(0, 0)
    `,
      of: 'the lengths n of a and m of b',
      answer: 'O(nm)',
      distractors: ['O(n + m)', 'O(2^{n + m})', 'O(n^2 m^2)'],
    },
    {
      code: dedent /* python */ `
      from functools import cache

      def lis(xs):
          @cache
          def L(i):
              best = 1
              for j in range(i + 1, len(xs)):
                  if xs[j] > xs[i]:
                      best = max(best, 1 + L(j))
              return best
          return max(L(i) for i in range(len(xs)))
    `,
      of: 'the length n of xs',
      answer: 'O(n^2)',
      distractors: ['O(n)', 'O(n \\log n)', 'O(2^n)'],
    },
    {
      code: dedent /* python */ `
      from functools import cache

      def min_coins(amount, coins):
          @cache
          def C(a):
              if a == 0:
                  return 0
              return min((1 + C(a - c) for c in coins if c <= a), default=float("inf"))
          return C(amount)
    `,
      of: 'the amount A and the number k of coins',
      answer: 'O(Ak)',
      distractors: ['O(A)', 'O(k^A)', 'O(A + k)'],
    },
    {
      code: dedent /* python */ `
      def ways(n):
          if n <= 1:
              return 1
          return ways(n - 1) + ways(n - 2)
    `,
      of: 'n (there is no cache)',
      answer: 'O(\\varphi^n)',
      distractors: ['O(n)', 'O(n^2)', 'O(\\log n)'],
    },
    {
      code: dedent /* python */ `
      from functools import cache

      def cut(prices, n):
          @cache
          def R(k):
              if k == 0:
                  return 0
              return max(prices[i - 1] + R(k - i) for i in range(1, k + 1))
          return R(n)
    `,
      of: 'n',
      answer: 'O(n^2)',
      distractors: ['O(n)', 'O(2^n)', 'O(n^3)'],
    },
    {
      code: dedent /* python */ `
      from functools import cache

      def min_path(grid):
          n, m = len(grid), len(grid[0])
          @cache
          def P(i, j):
              if i == n - 1 and j == m - 1:
                  return grid[i][j]
              options = []
              if i + 1 < n:
                  options.append(P(i + 1, j))
              if j + 1 < m:
                  options.append(P(i, j + 1))
              return grid[i][j] + min(options)
          return P(0, 0)
    `,
      of: 'the numbers n of rows and m of columns',
      answer: 'O(nm)',
      distractors: ['O(n + m)', 'O(2^{n + m})', 'O(n^2 m^2)'],
    },
  ],
)

export const greedyComplexity = complexityQuestion(
  'algorithms/exam/complexity-greedy',
  'algorithms/complexity/iterative',
  [
    {
      code: dedent /* python */ `
      def select(activities):
          selected = []
          free = 0
          for start, end in sorted(activities, key=lambda a: a[1]):
              if start >= free:
                  selected.append((start, end))
                  free = end
          return selected
    `,
      of: 'the number n of activities',
      answer: 'O(n \\log n)',
      distractors: ['O(n)', 'O(n^2)', 'O(\\log n)'],
    },
    {
      code: dedent /* python */ `
      def cheapest_first(prices, budget):
          bought = 0
          prices = list(prices)
          while prices and min(prices) <= budget:
              budget -= min(prices)
              prices.remove(min(prices))
              bought += 1
          return bought
    `,
      of: 'the number n of prices',
      answer: 'O(n^2)',
      distractors: ['O(n)', 'O(n \\log n)', 'O(n^3)'],
    },
    {
      code: dedent /* python */ `
      from heapq import heapify, heappop, heappush

      def join(lengths):
          heap = list(lengths)
          heapify(heap)
          cost = 0
          while len(heap) > 1:
              a, b = heappop(heap), heappop(heap)
              cost += a + b
              heappush(heap, a + b)
          return cost
    `,
      of: 'the number n of lengths',
      answer: 'O(n \\log n)',
      distractors: ['O(n)', 'O(n^2)', 'O(\\log n)'],
    },
    {
      code: dedent /* python */ `
      def change(amount, coins):
          used = []
          for c in sorted(coins, reverse=True):
              while amount >= c:
                  amount -= c
                  used.append(c)
          return used
    `,
      of: 'the amount A, when the coins are 1, 2 and 5',
      answer: 'O(A)',
      distractors: ['O(1)', 'O(\\log A)', 'O(A^2)'],
    },
    {
      code: dedent /* python */ `
      def schedule(jobs, slots):
          free = [True] * slots
          profit = 0
          for deadline, gain in sorted(jobs, key=lambda j: -j[1]):
              for t in range(min(deadline, slots) - 1, -1, -1):
                  if free[t]:
                      free[t] = False
                      profit += gain
                      break
          return profit
    `,
      of: 'the number n of jobs, with n slots',
      answer: 'O(n^2)',
      distractors: ['O(n)', 'O(n \\log n)', 'O(n^3)'],
    },
  ],
)

export const graphComplexity = complexityQuestion(
  'algorithms/exam/complexity-graphs',
  'algorithms/complexity/graphs',
  [
    {
      code: dedent /* python */ `
      from collections import deque

      def bfs(graph, start):
          dist = {start: 0}
          queue = deque([start])
          while queue:
              u = queue.popleft()
              for v in graph[u]:
                  if v not in dist:
                      dist[v] = dist[u] + 1
                      queue.append(v)
          return dist
    `,
      of: 'the numbers V of vertices and E of edges',
      answer: 'O(V + E)',
      distractors: ['O(VE)', 'O(V^2)', 'O((V + E) \\log V)'],
    },
    {
      code: dedent /* python */ `
      def dfs(matrix, u, seen):
          seen.add(u)
          for v in range(len(matrix)):
              if matrix[u][v] and v not in seen:
                  dfs(matrix, v, seen)
    `,
      of: 'the number V of vertices (the graph is an adjacency matrix)',
      answer: 'O(V^2)',
      distractors: ['O(V + E)', 'O(V)', 'O(V^3)'],
    },
    {
      code: dedent /* python */ `
      def floyd_warshall(d):
          n = len(d)
          for k in range(n):
              for i in range(n):
                  for j in range(n):
                      d[i][j] = min(d[i][j], d[i][k] + d[k][j])
          return d
    `,
      of: 'the number V of vertices',
      answer: 'O(V^3)',
      distractors: ['O(V^2)', 'O(V^2 \\log V)', 'O(V^4)'],
    },
    {
      code: dedent /* python */ `
      def bellman_ford(graph, start):
          dist = {v: float("inf") for v in graph} | {start: 0}
          for _ in range(len(graph) - 1):
              for u in graph:
                  for v, w in graph[u].items():
                      dist[v] = min(dist[v], dist[u] + w)
          return dist
    `,
      of: 'the numbers V of vertices and E of edges',
      answer: 'O(VE)',
      distractors: ['O(V + E)', 'O(E \\log V)', 'O(V^3)'],
    },
    {
      code: dedent /* python */ `
      from heapq import heappop, heappush

      def dijkstra(graph, start):
          dist = {v: float("inf") for v in graph} | {start: 0}
          heap = [(0, start)]
          while heap:
              d, u = heappop(heap)
              if d > dist[u]:
                  continue
              for v, w in graph[u].items():
                  if d + w < dist[v]:
                      dist[v] = d + w
                      heappush(heap, (dist[v], v))
          return dist
    `,
      of: 'the numbers V of vertices and E of edges',
      answer: 'O((V + E) \\log V)',
      distractors: ['O(V + E)', 'O(VE)', 'O(V^2 E)'],
    },
    {
      code: dedent /* python */ `
      import numpy as np

      def pagerank(T, clicks):
          p = np.full(len(T), 1 / len(T))
          for _ in range(clicks):
              p = T @ p
          return p
    `,
      of: 'the number n of pages and the number k of clicks (T is a NumPy array)',
      answer: 'O(kn^2)',
      distractors: ['O(kn)', 'O(n^3)', 'O(k + n^2)'],
    },
  ],
)
