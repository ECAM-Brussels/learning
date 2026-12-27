import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { LootHouses, MaxLoot } from './_house-robber.step.tsx'

/** The exercise, its complexity, then its solution rebuilt from parent pointers. */
export const HouseRobber = () => (
  <Sequence id="dp-house-robber">
    <MaxLoot />
    <MultipleChoice
      skill="algorithms/complexity/dynamic-programming"
      prompt={
        <p>
          With memoization, how does the running time of <code>max_loot</code> grow with the number
          of houses {tex`n`}?
        </p>
      }
      choices={{
        A: tex`O(n)`,
        B: tex`O(n^2)`,
        C: tex`O(2^n)`,
        D: tex`O(n \log n)`,
      }}
      answer={'A'}
    />
    <LootHouses />
  </Sequence>
)
