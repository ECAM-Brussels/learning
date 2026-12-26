import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import {
  SelectActivities,
  WriteFractionalKnapsack,
  WriteJobSequencing,
  WriteLargestNumber,
} from './_problems.step.tsx'

export const GreedyCoins = () => (
  <MultipleChoice
    skill="algorithms/greedy/design"
    id="greedy-coins-30"
    prompt={
      <p>
        With coins of 1, 10 and 25 cents, a greedy cashier gives 30 cents. How many coins does it
        give, and is it the fewest?
      </p>
    }
    choices={{
      A: '3 coins, the fewest',
      B: '6 coins, the fewest',
      C: '6 coins, but 3 are enough',
      D: '5 coins, but 3 are enough',
    }}
    answer={'C'}
  />
)

/** The exercise, then its complexity. */
export const LargestNumber = () => (
  <Sequence id="greedy-largest-number">
    <WriteLargestNumber />
    <MultipleChoice
      skill="algorithms/complexity/iterative"
      prompt={
        <p>
          How does the running time of <code>largest_number</code> grow with the number {tex`n`} of
          integers, counting the comparison of two of them as constant time?
        </p>
      }
      choices={{
        A: tex`O(n)`,
        B: tex`O(n \log n)`,
        C: tex`O(n^2)`,
        D: tex`O(n!)`,
      }}
      answer={'B'}
    />
  </Sequence>
)

/** The exercise, its complexity, then the same rule on the 0/1 knapsack, where it fails. */
export const FractionalKnapsack = () => (
  <Sequence id="greedy-fractional-knapsack">
    <WriteFractionalKnapsack />
    <MultipleChoice
      skill="algorithms/complexity/iterative"
      prompt={
        <p>
          How does the running time of <code>fractional_knapsack</code> grow with the number of
          items {tex`n`} and the capacity {tex`W`}?
        </p>
      }
      choices={{
        A: tex`O(n)`,
        B: tex`O(n \log n)`,
        C: tex`O(nW)`,
        D: tex`O(2^n)`,
      }}
      answer={'B'}
    />
    <MultipleChoice
      skill="algorithms/greedy/design"
      prompt={
        <p>
          The same rule, the best value per kilogram first, on the 0/1 knapsack of session 2, where
          each item is taken whole or not at all: with weights 10, 20, 30, values 60, 100, 120 and a
          capacity of 50, what does it give?
        </p>
      }
      choices={{
        A: '220, the best',
        B: '160, but 220 is possible',
        C: '240, the best',
        D: '180, but 220 is possible',
      }}
      answer={'B'}
    />
  </Sequence>
)

export const ACTIVITIES = [
  [1, 4],
  [3, 5],
  [0, 6],
  [5, 7],
  [3, 9],
  [5, 9],
  [6, 10],
  [8, 11],
  [8, 12],
  [2, 14],
  [12, 16],
]

/** Which rule, the exercise, then its complexity. */
export const ActivitySelection = () => (
  <Sequence id="greedy-activity-selection">
    <MultipleChoice
      skill="algorithms/greedy/activity-selection"
      prompt={
        <p>
          A room hosts activities, each from a start time to an end time, one at a time. Which
          greedy rule always fits the most activities in the room?
        </p>
      }
      choices={{
        A: 'The shortest activity first',
        B: 'The activity that starts first',
        C: 'The activity that ends first',
        D: 'The activity that overlaps the fewest others first',
      }}
      answer={'C'}
    />
    <SelectActivities />
    <MultipleChoice
      skill="algorithms/complexity/iterative"
      prompt={
        <p>
          How does the running time of <code>select_activities</code> grow with the number {tex`n`}{' '}
          of activities?
        </p>
      }
      choices={{
        A: tex`O(n)`,
        B: tex`O(n \log n)`,
        C: tex`O(n^2)`,
        D: tex`O(2^n)`,
      }}
      answer={'B'}
    />
  </Sequence>
)

/** The exercise, then its complexity. */
export const JobSequencing = () => (
  <Sequence id="greedy-job-sequencing">
    <WriteJobSequencing />
    <MultipleChoice
      skill="algorithms/complexity/iterative"
      prompt={
        <p>
          When each job looks for its slot by going back one slot at a time from its deadline, how
          does the running time of <code>job_sequencing</code> grow, in the worst case, with the
          number {tex`n`} of jobs?
        </p>
      }
      choices={{
        A: tex`O(n)`,
        B: tex`O(n \log n)`,
        C: tex`O(n^2)`,
        D: tex`O(2^n)`,
      }}
      answer={'C'}
    />
  </Sequence>
)
