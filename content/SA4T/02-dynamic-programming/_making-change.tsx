import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'
import { fast } from './_tests'

export const GreedyCoins = () => (
  <MultipleChoice
    skill="algorithms/greedy/design"
    id="dp-greedy-coins"
    prompt={() => (
      <p>
        With coins of 1, 3 and 4, a greedy cashier always gives the largest coin that fits. How many
        coins does it give for 6, and is it the fewest?
      </p>
    )}
    choices={{
      A: '2 coins, the fewest',
      B: '3 coins, the fewest',
      C: '3 coins, but 2 are enough',
      D: '4 coins, but 3 are enough',
    }}
    answer={'C'}
  />
)

const COINS_MODEL = dedent /* python */ `
  from functools import cache

  def min_coins(coins, amount):
      @cache
      def M(a):
          if a == 0:
              return 0
          return 1 + min(M(a - c) for c in coins if c <= a)
      return M(amount)
`

const COINS_CHECK = dedent /* python */ `
  def check(coins_used, coins, amount):
      from functools import cache
      @cache
      def best(a):
          if a == 0:
              return 0
          return 1 + min(best(a - c) for c in coins if c <= a)
      used = list(coins_used(coins, amount))
      if not all(c in coins for c in used):
          return f"{used} contains a coin that is not in {coins}"
      if sum(used) != amount:
          return f"the coins {used} add up to {sum(used)}, not {amount}"
      if len(used) != best(amount):
          return f"{used} uses {len(used)} coins, but {best(amount)} are enough"
`

/** The exercise, its complexity, then its solution rebuilt from parent pointers. */
export const Coins = () => (
  <Sequence id="dp-coins">
    <PythonCode
      skill="algorithms/dynamic-programming/recurrence"
      prompt={() => (
        <>
          <p>
            Write <code>min_coins(coins, amount)</code>, the fewest coins that add up to{' '}
            <code>amount</code>, each value of <code>coins</code> being usable as many times as
            needed. There is always a coin of 1, so every amount can be given.
          </p>
          <p>
            <strong>Example</strong>: <code>min_coins([1, 3, 4], 6)</code> is 2, for 3 + 3, whereas
            taking the largest coin first gives 4 + 1 + 1.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
      from functools import cache

      def min_coins(coins, amount):
          pass
    `}
      tests={(expect) => ({
        '`min_coins` is correct': expect
          .function('min_coins')
          .toBehaveLike(COINS_MODEL, [
            'min_coins([1, 3, 4], 6)',
            'min_coins([1, 5, 10, 25], 63)',
            'min_coins([1, 7, 10], 14)',
            'min_coins([1, 2, 5], 0)',
          ]),
        [fast]: expect
          .function('min_coins')
          .toBehaveLike(COINS_MODEL, ['min_coins([1, 5, 6, 9], 150)']),
      })}
      solution={{
        code: dedent /* python */ `
          def min_coins(coins, amount):
              fewest = [0] + [float("inf")] * amount
              for total in range(1, amount + 1):
                  fewest[total] = 1 + min(fewest[total - coin] for coin in coins if coin <= total)
              return fewest[amount]
        `,
      }}
    />
    <MultipleChoice
      skill="algorithms/complexity/dynamic-programming"
      prompt={() => (
        <p>
          With memoization, how does the running time of <code>min_coins</code> grow with the amount{' '}
          {tex`A`} and the number of coin values {tex`k`}?
        </p>
      )}
      choices={{
        A: () => tex`O(A)`,
        B: () => tex`O(Ak)`,
        C: () => tex`O(A^2 k)`,
        D: () => tex`O(k^A)`,
      }}
      answer={'B'}
    />
    <PythonCode
      skill="algorithms/dynamic-programming/parent-pointers"
      prompt={() => (
        <>
          <p>
            <strong>Parent pointers.</strong> Write <code>coins_used(coins, amount)</code>, which
            returns the list of the coins to give rather than their number. Remember, for each
            amount, the first coin of a best solution, then give it and continue with what is left.
          </p>
          <p>
            <strong>Example</strong>: <code>coins_used([1, 3, 4], 6)</code> returns{' '}
            <code>[3, 3]</code>.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
      from functools import cache

      def coins_used(coins, amount):
          pass
    `}
      tests={(expect) => ({
        '`coins_used` is defined': expect.function('coins_used').toExist(),
        'Where greedy fails: 6 with 1, 3 and 4': expect
          .function('coins_used')
          .toPass(COINS_CHECK, ['coins_used([1, 3, 4], 6)']),
        'Where greedy fails: 14 with 1, 7 and 10': expect
          .function('coins_used')
          .toPass(COINS_CHECK, ['coins_used([1, 7, 10], 14)']),
        'A larger amount': expect
          .function('coins_used')
          .toPass(COINS_CHECK, ['coins_used([1, 5, 6, 9], 150)']),
      })}
      solution={{
        code: dedent /* python */ `
          def coins_used(coins, amount):
              fewest = [0] + [float("inf")] * amount
              first = [0] * (amount + 1)
              for total in range(1, amount + 1):
                  for coin in coins:
                      if coin <= total and fewest[total - coin] + 1 < fewest[total]:
                          fewest[total] = fewest[total - coin] + 1
                          first[total] = coin
              used = []
              while amount > 0:
                  used.append(first[amount])
                  amount -= first[amount]
              return used
        `,
      }}
    />
  </Sequence>
)
