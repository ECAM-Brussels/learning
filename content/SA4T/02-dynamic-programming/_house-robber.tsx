import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'
import { fast } from './_tests'

const LOOT_MODEL = dedent /* python */ `
  from functools import cache

  def max_loot(houses):
      @cache
      def R(i):
          if i >= len(houses):
              return 0
          return max(R(i + 1), houses[i] + R(i + 2))
      return R(0)
`

const LOOT_CHECK = dedent /* python */ `
  def check(loot_houses, houses):
      from functools import cache
      @cache
      def best(i):
          if i >= len(houses):
              return 0
          return max(best(i + 1), houses[i] + best(i + 2))
      robbed = sorted(loot_houses(houses))
      if len(set(robbed)) != len(robbed) or not all(isinstance(i, int) and 0 <= i < len(houses) for i in robbed):
          return f"{robbed} should be distinct indices between 0 and {len(houses) - 1}"
      if any(j - i == 1 for i, j in zip(robbed, robbed[1:])):
          return f"{robbed} contains two neighbouring houses"
      loot = sum(houses[i] for i in robbed)
      if loot != best(0):
          return f"the houses {robbed} give {loot}, but the best is {best(0)}"
`

/** The exercise, its complexity, then its solution rebuilt from parent pointers. */
export const HouseRobber = () => (
  <Sequence id="dp-house-robber">
    <PythonCode
      skill="algorithms/dynamic-programming/recurrence"
      prompt={() => (
        <>
          <p>
            A burglar visits a street of houses, <code>houses[i]</code> being the loot in house{' '}
            <code>i</code>, but robbing two neighbouring houses sets off the alarm. Write{' '}
            <code>max_loot(houses)</code>, the largest loot the burglar can take.
          </p>
          <p>
            <strong>Example</strong>: <code>max_loot([2, 7, 9, 3, 1])</code> is 12, robbing the
            houses 0, 2 and 4: 2 + 9 + 1.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
      from functools import cache

      def max_loot(houses):
          pass
    `}
      tests={(expect) => ({
        '`max_loot` is correct': expect
          .function('max_loot')
          .toBehaveLike(LOOT_MODEL, [
            'max_loot([2, 7, 9, 3, 1])',
            'max_loot([])',
            'max_loot([5])',
            'max_loot([2, 1, 1, 2])',
          ]),
        [fast]: expect
          .function('max_loot')
          .toBehaveLike(LOOT_MODEL, [
            'max_loot([49, 23, 47, 12, 42, 41, 7, 33, 21, 18, 38, 5, 19, 21, 11, 17, 17, 5, 1, 27, 50, 17, 27, 1, 4, 7, 16, 2, 20, 8, 7, 44, 36, 37, 23, 21, 50, 30, 39, 41, 42, 46, 40, 3, 26, 21, 39, 14, 39, 30, 28, 44, 8, 44, 24, 33, 44, 17, 25, 19, 23, 4, 48, 46, 28, 2, 19, 45, 22, 19, 47, 50, 8, 20, 50, 27, 21, 38, 2, 35])',
          ]),
      })}
      solution={{
        code: dedent /* python */ `
          def best_from(houses):
              # best[i]: the largest loot from house i onwards
              best = [0] * (len(houses) + 2)
              for i in range(len(houses) - 1, -1, -1):
                  best[i] = max(best[i + 1], houses[i] + best[i + 2])
              return best

          def max_loot(houses):
              return best_from(houses)[0]
        `,
      }}
    />
    <MultipleChoice
      skill="algorithms/complexity/dynamic-programming"
      prompt={() => (
        <p>
          With memoization, how does the running time of <code>max_loot</code> grow with the number
          of houses {tex`n`}?
        </p>
      )}
      choices={{
        A: () => tex`O(n)`,
        B: () => tex`O(n^2)`,
        C: () => tex`O(2^n)`,
        D: () => tex`O(n \log n)`,
      }}
      answer={'A'}
    />
    <PythonCode
      skill="algorithms/dynamic-programming/parent-pointers"
      prompt={() => (
        <>
          <p>
            <strong>Parent pointers.</strong> Write <code>loot_houses(houses)</code>, which returns
            the list of the indices of the houses to rob. House <code>i</code> is robbed when
            robbing it, and skipping its neighbour, gives more than leaving it.
          </p>
          <p>
            <strong>Example</strong>: <code>loot_houses([2, 7, 9, 3, 1])</code> returns{' '}
            <code>[0, 2, 4]</code>.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
      from functools import cache

      def loot_houses(houses):
          pass
    `}
      tests={(expect) => ({
        '`loot_houses` is defined': expect.function('loot_houses').toExist(),
        'The example': expect
          .function('loot_houses')
          .toPass(LOOT_CHECK, ['loot_houses([2, 7, 9, 3, 1])']),
        'Every other house is not always best': expect
          .function('loot_houses')
          .toPass(LOOT_CHECK, ['loot_houses([2, 1, 1, 2])']),
        'A long street': expect
          .function('loot_houses')
          .toPass(LOOT_CHECK, [
            'loot_houses([49, 23, 47, 12, 42, 41, 7, 33, 21, 18, 38, 5, 19, 21, 11, 17, 17, 5, 1, 27, 50, 17, 27, 1, 4, 7, 16, 2, 20, 8, 7, 44, 36, 37, 23, 21, 50, 30, 39, 41, 42, 46, 40, 3, 26, 21, 39, 14, 39, 30, 28, 44, 8, 44, 24, 33, 44, 17, 25, 19, 23, 4, 48, 46, 28, 2, 19, 45, 22, 19, 47, 50, 8, 20, 50, 27, 21, 38, 2, 35])',
          ]),
      })}
      solution={{
        code: dedent /* python */ `
          def best_from(houses):
              # best[i]: the largest loot from house i onwards
              best = [0] * (len(houses) + 2)
              for i in range(len(houses) - 1, -1, -1):
                  best[i] = max(best[i + 1], houses[i] + best[i + 2])
              return best

          def loot_houses(houses):
              best = best_from(houses)
              robbed, i = [], 0
              while i < len(houses):
                  if houses[i] + best[i + 2] > best[i + 1]:
                      robbed.append(i)
                      i += 2
                  else:
                      i += 1
              return robbed
        `,
      }}
    />
  </Sequence>
)
