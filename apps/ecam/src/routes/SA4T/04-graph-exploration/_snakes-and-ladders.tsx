import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'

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
      prompt={
        <p>
          On a board of {tex`n`} squares, a throw of a die moves a token from 1 to 6 squares
          forward, then up a ladder or down a snake if it lands at its foot or on its head. As a
          graph, with the squares as vertices and an edge for each throw, how many edges are there,
          at most?
        </p>
      }
      choices={{ A: tex`n`, B: tex`6n`, C: tex`n^2`, D: tex`6^n` }}
      answer={'B'}
    />
    <PythonCode
      prompt={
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
      }
      initialCode={dedent /* python */ `
        def min_throws(n, jumps):
            pass
      `}
      tests={(expect) => ({
        'The example': expect.function('min_throws').toBehaveLike(THROWS_MODEL, [BOARD]),
        'No snakes nor ladders': expect
          .function('min_throws')
          .toBehaveLike(THROWS_MODEL, ['100, {}', '7, {}', '1, {}']),
        'A larger board': expect
          .function('min_throws')
          .toBehaveLike(THROWS_MODEL, [
            '100, {2: 38, 4: 14, 9: 31, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 80: 99, 16: 6, 47: 26, 49: 11, 56: 53, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 78}',
          ]),
        'Six snakes in a row': expect
          .function('min_throws')
          .toBehaveLike(THROWS_MODEL, ['20, {i: 1 for i in range(8, 14)}']),
      })}
    />
    <MultipleChoice
      prompt={
        <p>
          How does the running time of <code>min_throws</code> grow with the number {tex`n`} of
          squares?
        </p>
      }
      choices={{
        A: tex`O(\log n)`,
        B: tex`O(n)`,
        C: tex`O(n^2)`,
        D: tex`O(6^n)`,
      }}
      answer={'B'}
    />
    <MultipleChoice
      prompt={
        <p>
          A player who chooses the number on the die always takes the one that leads furthest, after
          the snake or the ladder. Does that give the fewest throws?
        </p>
      }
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
