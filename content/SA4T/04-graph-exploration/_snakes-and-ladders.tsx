import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'
import { For } from 'solid-js'

const LADDERS = [
  [3, 22],
  [5, 8],
  [11, 26],
  [20, 29],
]
const SNAKES = [
  [17, 4],
  [19, 7],
  [21, 9],
  [27, 1],
]

/** The centre of a square, numbered from the bottom left, each row the other way round from the last. */
function square(s: number): [number, number] {
  const row = Math.floor((s - 1) / 6)
  const column = row % 2 === 0 ? (s - 1) % 6 : 5 - ((s - 1) % 6)
  return [column * 90 + 45, (4 - row) * 90 + 45]
}

/** Two rails from a square to another, with rungs every 22 pixels or so. */
function ladder(from: number, to: number) {
  const [x1, y1] = square(from)
  const [x2, y2] = square(to)
  const length = Math.hypot(x2 - x1, y2 - y1)
  const [nx, ny] = [((y1 - y2) / length) * 10, ((x2 - x1) / length) * 10]
  const rungs = Array.from(
    { length: Math.floor(length / 22) },
    (_, i) => (i + 0.5) / Math.floor(length / 22),
  )
  return [
    `M${x1 + nx} ${y1 + ny} L${x2 + nx} ${y2 + ny}`,
    `M${x1 - nx} ${y1 - ny} L${x2 - nx} ${y2 - ny}`,
    ...rungs.map((t) => {
      const [x, y] = [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]
      return `M${x + nx} ${y + ny} L${x - nx} ${y - ny}`
    }),
  ].join(' ')
}

/** A wavy line from the head of a snake to its tail. */
function snake(head: number, tail: number) {
  const [x1, y1] = square(head)
  const [x2, y2] = square(tail)
  const length = Math.hypot(x2 - x1, y2 - y1)
  const [nx, ny] = [(y1 - y2) / length, (x2 - x1) / length]
  const points = Array.from({ length: 41 }, (_, i) => {
    const t = i / 40
    const wave = 14 * Math.sin(t * Math.PI * Math.max(2, Math.round(length / 60)))
    return `${x1 + (x2 - x1) * t + nx * wave} ${y1 + (y2 - y1) * t + ny * wave}`
  })
  return `M${points.join(' L')}`
}

/** The board of the exercise: 30 squares, its ladders in green and its snakes in red, their heads round. */
export function SnakesAndLaddersBoard() {
  return (
    <svg viewBox="-4 -4 548 458" class="mx-auto h-150 max-w-full">
      <For each={Array.from({ length: 30 }, (_, i) => i + 1)}>
        {(s) => {
          const [x, y] = square(s)
          return (
            <g>
              <rect
                x={x - 45}
                y={y - 45}
                width="90"
                height="90"
                fill={((x + y - 90) / 90) % 2 ? '#e2e8f0' : '#f8fafc'}
                stroke="#94a3b8"
              />
              <text x={x - 38} y={y - 22} font-size="22" fill="#475569">
                {s}
              </text>
            </g>
          )
        }}
      </For>
      <For each={LADDERS}>
        {([from, to]) => (
          <path d={ladder(from!, to!)} stroke="#15803d" stroke-width="5" stroke-linecap="round" />
        )}
      </For>
      <For each={SNAKES}>
        {([head, tail]) => (
          <g>
            <path
              d={snake(head!, tail!)}
              fill="none"
              stroke="#dc2626"
              stroke-width="8"
              stroke-linecap="round"
              stroke-opacity="0.85"
            />
            <circle cx={square(head!)[0]} cy={square(head!)[1]} r="12" fill="#dc2626" />
          </g>
        )}
      </For>
    </svg>
  )
}

const THROWS_MODEL = dedent /* python */ `
  def min_throws(n, jumps):
      throws = {1: 0}
      queue = [1]
      while queue:
          s = queue.pop(0)
          for t in range(s + 1, min(s + 6, n) + 1):
              t = jumps.get(t, t)
              if t not in throws:
                  throws[t] = throws[s] + 1
                  queue.append(t)
      return throws.get(n)
`

// Dictionaries with integer keys are written as Python: JSON would turn the keys into strings.
const BOARD = '30, {3: 22, 5: 8, 11: 26, 20: 29, 17: 4, 19: 7, 21: 9, 27: 1}'

/** The graph, the number of throws, its complexity, then why the furthest square isn't the best. */
export const SnakesAndLadders = () => (
  <Sequence id="graphs-snakes-and-ladders">
    <MultipleChoice
      skill="algorithms/complexity/graphs"
      prompt={() => (
        <p>
          On a board of {tex`n`} squares, a throw of a die moves a token from 1 to 6 squares
          forward, then up a ladder or down a snake if it lands at its foot or on its head. As a
          graph, with the squares as vertices and an edge for each throw, how many edges are there,
          at most?
        </p>
      )}
      choices={{ A: () => tex`n`, B: () => tex`6n`, C: () => tex`n^2`, D: () => tex`6^n` }}
      answer={'B'}
    />
    <PythonCode
      skill="algorithms/graphs/bfs"
      prompt={() => (
        <>
          <p>
            The squares are numbered from 1 to <code>n</code>, and <code>jumps</code> sends the foot
            of each ladder to its top, and the head of each snake to its tail. The token starts on
            square 1, and a throw that would take it past <code>n</code> is not allowed. Write{' '}
            <code>min_throws(n, jumps)</code>, the fewest throws that take the token to square{' '}
            <code>n</code>, if we could choose the number on the die, or <code>None</code> if it
            can't get there.
          </p>
          <p>
            <strong>Example</strong>: <code>min_throws({BOARD})</code> is 3: up the ladder from 3 to
            22, then to 28 and 30.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
        def min_throws(n, jumps):
            pass
      `}
      tests={(expect) => ({
        'The example': expect
          .function('min_throws')
          .toBehaveLike(THROWS_MODEL, [`min_throws(${BOARD})`]),
        'No snakes nor ladders': expect
          .function('min_throws')
          .toBehaveLike(THROWS_MODEL, [
            'min_throws(100, {})',
            'min_throws(7, {})',
            'min_throws(1, {})',
          ]),
        'A larger board': expect
          .function('min_throws')
          .toBehaveLike(THROWS_MODEL, [
            'min_throws(100, {2: 38, 4: 14, 9: 31, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 80: 99, 16: 6, 47: 26, 49: 11, 56: 53, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 78})',
          ]),
        'Six snakes in a row': expect
          .function('min_throws')
          .toBehaveLike(THROWS_MODEL, ['min_throws(20, {i: 1 for i in range(8, 14)})']),
      })}
      solution={{
        code: dedent /* python */ `
          from collections import deque

          def min_throws(n, jumps):
              throws = {1: 0}
              queue = deque([1])
              while queue:
                  square = queue.popleft()
                  if square == n:
                      return throws[square]
                  for die in range(1, 7):
                      if square + die > n:
                          break
                      landing = jumps.get(square + die, square + die)
                      if landing not in throws:
                          throws[landing] = throws[square] + 1
                          queue.append(landing)
              return None
        `,
      }}
    />
    <MultipleChoice
      skill="algorithms/complexity/graphs"
      prompt={() => (
        <p>
          How does the running time of <code>min_throws</code> grow with the number {tex`n`} of
          squares?
        </p>
      )}
      choices={{
        A: () => tex`O(\log n)`,
        B: () => tex`O(n)`,
        C: () => tex`O(n^2)`,
        D: () => tex`O(6^n)`,
      }}
      answer={'B'}
    />
    <MultipleChoice
      skill="algorithms/graphs/bfs"
      prompt={() => (
        <p>
          A player who chooses the number on the die always takes the one that leads furthest, after
          the snake or the ladder. Does that give the fewest throws?
        </p>
      )}
      choices={{
        A: 'Yes, going further can only help',
        B: 'Yes, but only without snakes',
        C: 'No, a nearer square can be the foot of a ladder on the next throw',
        D: 'No, it can loop forever',
      }}
      answer={'C'}
    />
  </Sequence>
)
