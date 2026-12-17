import { Sequence, tex } from '@learning/core'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'

const SATISFIED = dedent /* python */ `
  def satisfied(greed, sizes):
      greed, sizes = sorted(greed), sorted(sizes)
      i = 0
      for size in sizes:
          if i < len(greed) and greed[i] <= size:
              i += 1
      return i
`

const MIN_ARROWS = dedent /* python */ `
  def min_arrows(balloons):
      arrows = 0
      last = float("-inf")
      for start, end in sorted(balloons, key=lambda b: b[1]):
          if start > last:
              arrows += 1
              last = end
      return arrows
`

const BOATS = dedent /* python */ `
  def boats(weights, limit):
      weights = sorted(weights)
      i, j = 0, len(weights) - 1
      count = 0
      while i <= j:
          if weights[i] + weights[j] <= limit:
              i += 1
          j -= 1
          count += 1
      return count
`

const JOIN_ROPES = dedent /* python */ `
  from heapq import heapify, heappop, heappush

  def join_ropes(lengths):
      heap = list(lengths)
      heapify(heap)
      cost = 0
      while len(heap) > 1:
          a, b = heappop(heap), heappop(heap)
          cost += a + b
          heappush(heap, a + b)
      return cost
`

const MIN_JUMPS = dedent /* python */ `
  def min_jumps(jumps):
      count = 0
      end = farthest = 0
      for i in range(len(jumps) - 1):
          farthest = max(farthest, i + jumps[i])
          if i == end:
              count += 1
              end = farthest
      return count
`

/** Five exercises like those of session 3: each takes the choice that looks best, and never goes back on it. */
export const GreedyPractice = () => (
  <Sequence id="sa4t-exam-greedy">
    <PythonCode
      skill="algorithms/greedy/design"
      prompt={
        <>
          <p>
            Child <code>i</code> is happy with a cookie of size at least <code>greed[i]</code>, and
            each child gets at most one cookie. Write <code>satisfied(greed, sizes)</code>, the
            largest number of happy children with cookies of the sizes in <code>sizes</code>.
          </p>
          <p>
            <strong>Example</strong>: <code>satisfied([1, 2, 3], [1, 1])</code> is 1, and{' '}
            <code>satisfied([1, 2], [1, 2, 3])</code> is 2.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
        def satisfied(greed, sizes):
            pass
      `}
      tests={(expect) => ({
        'The examples': expect.function('satisfied').toBehaveLike(SATISFIED, [
          [
            [1, 2, 3],
            [1, 1],
          ],
          [
            [1, 2],
            [1, 2, 3],
          ],
        ]),
        'No cookie, or no child': expect.function('satisfied').toBehaveLike(SATISFIED, [
          [[1, 2], []],
          [[], [3]],
        ]),
        'Unsorted lists': expect.function('satisfied').toBehaveLike(SATISFIED, [
          [
            [4, 1, 3, 2],
            [3, 1, 2],
          ],
          [
            [5, 5, 1],
            [4, 6, 2, 1],
          ],
        ]),
        'A large cookie should not go to a small appetite': expect
          .function('satisfied')
          .toBehaveLike(SATISFIED, [
            [
              [1, 3],
              [3, 1],
            ],
            [
              [2, 1],
              [1, 5],
            ],
          ]),
      })}
      solution={{
        code: dedent /* python */ `
          def satisfied(greed, sizes):
              happy = 0
              children = sorted(greed, reverse=True)
              cookies = sorted(sizes, reverse=True)
              for child in children:
                  if happy < len(cookies) and cookies[happy] >= child:
                      happy += 1
              return happy
        `,
      }}
    />
    <PythonCode
      skill="algorithms/greedy/design"
      prompt={
        <>
          <p>
            Balloon <code>(start, end)</code> spans the positions from <code>start</code> to{' '}
            <code>end</code>, both included; an arrow shot at a position bursts every balloon that
            spans it. Write <code>min_arrows(balloons)</code>, the fewest arrows that burst every
            balloon.
          </p>
          <p>
            <strong>Example</strong>: <code>min_arrows([(1, 6), (2, 8), (7, 12), (10, 16)])</code>{' '}
            is 2: at 6 and at 12, say.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
        def min_arrows(balloons):
            pass
      `}
      tests={(expect) => ({
        'The example': expect.function('min_arrows').toBehaveLike(MIN_ARROWS, [
          [
            [
              [1, 6],
              [2, 8],
              [7, 12],
              [10, 16],
            ],
          ],
        ]),
        'No balloon, one balloon': expect
          .function('min_arrows')
          .toBehaveLike(MIN_ARROWS, [[[]], [[[3, 4]]]]),
        'Touching balloons share an arrow': expect.function('min_arrows').toBehaveLike(MIN_ARROWS, [
          [
            [
              [1, 2],
              [2, 3],
              [3, 4],
              [4, 5],
            ],
          ],
        ]),
        'Apart, nested, unsorted': expect.function('min_arrows').toBehaveLike(MIN_ARROWS, [
          [
            [
              [1, 2],
              [5, 6],
              [9, 10],
            ],
          ],
          [
            [
              [1, 10],
              [2, 3],
              [4, 5],
              [6, 7],
            ],
          ],
          [
            [
              [10, 16],
              [2, 8],
              [1, 6],
              [7, 12],
            ],
          ],
        ]),
      })}
      solution={{
        code: dedent /* python */ `
          def min_arrows(balloons):
              arrows, position = 0, None
              for start, end in sorted(balloons, key=lambda balloon: balloon[1]):
                  if position is None or start > position:
                      arrows += 1
                      position = end
              return arrows
        `,
      }}
    />
    <PythonCode
      skill="algorithms/greedy/design"
      prompt={
        <>
          <p>
            A boat carries at most two people, whose weights add up to at most <code>limit</code>;
            nobody weighs more than <code>limit</code>. Write <code>boats(weights, limit)</code>,
            the fewest boats that carry everyone. Who should the heaviest person share a boat with?
          </p>
          <p>
            <strong>Example</strong>: <code>boats([3, 2, 2, 1], 3)</code> is 3: (3), (2, 1) and (2).
          </p>
        </>
      }
      initialCode={dedent /* python */ `
        def boats(weights, limit):
            pass
      `}
      tests={(expect) => ({
        'The example': expect.function('boats').toBehaveLike(BOATS, [[[3, 2, 2, 1], 3]]),
        'Nobody, one person': expect.function('boats').toBehaveLike(BOATS, [
          [[], 5],
          [[4], 5],
        ]),
        'Everyone in pairs': expect.function('boats').toBehaveLike(BOATS, [[[1, 2, 3, 4], 5]]),
        'Everyone alone': expect.function('boats').toBehaveLike(BOATS, [[[4, 5, 4], 6]]),
        'Not the two lightest together': expect.function('boats').toBehaveLike(BOATS, [
          [[1, 2, 4, 5], 6],
          [[3, 5, 3, 4, 1, 2], 6],
        ]),
      })}
      solution={{
        code: dedent /* python */ `
          def boats(weights, limit):
              people = sorted(weights, reverse=True)
              lightest, count = len(people) - 1, 0
              for heaviest in range(len(people)):
                  if heaviest > lightest:
                      break
                  if heaviest < lightest and people[heaviest] + people[lightest] <= limit:
                      lightest -= 1
                  count += 1
              return count
        `,
      }}
    />
    <PythonCode
      skill="algorithms/greedy/design"
      prompt={
        <>
          <p>
            Joining two ropes of lengths {tex`a`} and {tex`b`} costs {tex`a + b`}, and gives a rope
            of length {tex`a + b`}. Write <code>join_ropes(lengths)</code>, the least total cost of
            joining all the ropes into one, in {tex`O(n \log n)`}. Which two ropes should be joined
            first?
          </p>
          <p>
            <strong>Example</strong>: <code>join_ropes([4, 3, 2, 6])</code> is 29: 2 + 3 = 5, 4 + 5
            = 9, then 6 + 9 = 15.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
        from heapq import heapify, heappop, heappush

        def join_ropes(lengths):
            pass
      `}
      tests={(expect) => ({
        'The example': expect.function('join_ropes').toBehaveLike(JOIN_ROPES, [[[4, 3, 2, 6]]]),
        'Nothing to join': expect.function('join_ropes').toBehaveLike(JOIN_ROPES, [[[]], [[7]]]),
        'Equal ropes': expect.function('join_ropes').toBehaveLike(JOIN_ROPES, [[[1, 1, 1, 1]]]),
        'Short ropes first': expect
          .function('join_ropes')
          .toBehaveLike(JOIN_ROPES, [[[20, 4, 8, 2]], [[5, 2, 1, 9, 3]]]),
        'Fast enough on 20 000 ropes (a heap?)': expect
          .function('join_ropes')
          .toBehaveLike(JOIN_ROPES, ['[(i * 7919) % 1000 + 1 for i in range(20_000)]']),
      })}
      solution={{
        code: dedent /* python */ `
          from heapq import heappop, heappush

          def join_ropes(lengths):
              ropes, total = [], 0
              for length in lengths:
                  heappush(ropes, length)
              while len(ropes) >= 2:
                  joined = heappop(ropes) + heappop(ropes)
                  total += joined
                  heappush(ropes, joined)
              return total
        `,
      }}
    />
    <PythonCode
      skill="algorithms/greedy/design"
      prompt={
        <>
          <p>
            From square <code>i</code> of a board, you may jump forward by at most{' '}
            <code>jumps[i]</code> squares. Write <code>min_jumps(jumps)</code>, the fewest jumps
            from the first square to the last, which can always be reached. Jump by jump, how far
            can you get?
          </p>
          <p>
            <strong>Example</strong>: <code>min_jumps([2, 3, 1, 1, 4])</code> is 2: from square 0 to
            1, then to 4.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
        def min_jumps(jumps):
            pass
      `}
      tests={(expect) => ({
        'The example': expect.function('min_jumps').toBehaveLike(MIN_JUMPS, [[[2, 3, 1, 1, 4]]]),
        'Already there': expect.function('min_jumps').toBehaveLike(MIN_JUMPS, [[[0]], [[5]]]),
        'One square at a time': expect
          .function('min_jumps')
          .toBehaveLike(MIN_JUMPS, [[[1, 1, 1, 1]]]),
        'The longest jump is not always the best': expect
          .function('min_jumps')
          .toBehaveLike(MIN_JUMPS, [
            [[3, 4, 1, 1, 1, 1]],
            [[2, 1, 2, 1, 1]],
            [[4, 1, 1, 3, 1, 1, 1]],
          ]),
        'A long board': expect
          .function('min_jumps')
          .toBehaveLike(MIN_JUMPS, ['[(i * 7919) % 5 + 1 for i in range(20_000)]']),
      })}
      solution={{
        code: dedent /* python */ `
          def min_jumps(jumps):
              count, reach, start = 0, 0, 0
              while reach < len(jumps) - 1:
                  farthest = max(i + jumps[i] for i in range(start, reach + 1))
                  start, reach = reach + 1, farthest
                  count += 1
              return count
        `,
      }}
    />
  </Sequence>
)
