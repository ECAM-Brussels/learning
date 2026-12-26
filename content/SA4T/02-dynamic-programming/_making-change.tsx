import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { CoinsUsed, MinCoins } from './_making-change.step.tsx'

export const GreedyCoins = () => (
  <MultipleChoice
    skill="algorithms/greedy/design"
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

/** The exercise, its complexity, then its solution rebuilt from parent pointers. */
export const Coins = () => (
  <Sequence id="dp-coins">
    <MinCoins />
    <MultipleChoice
      skill="algorithms/complexity/dynamic-programming"
      prompt={
        <p>
          With memoization, how does the running time of <code>min_coins</code> grow with the amount{' '}
          {tex`A`} and the number of coin values {tex`k`}?
        </p>
      }
      choices={{
        A: tex`O(A)`,
        B: tex`O(Ak)`,
        C: tex`O(A^2 k)`,
        D: tex`O(k^A)`,
      }}
      answer={'B'}
    />
    <CoinsUsed />
  </Sequence>
)
