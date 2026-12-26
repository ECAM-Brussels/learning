import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { Contains, CountInversions, WriteMaximum, WritePower } from './_problems.step.tsx'

/** The exercise, then its complexity. */
export const Maximum = () => (
  <Sequence id="dc-maximum">
    <WriteMaximum />
    <MultipleChoice
      skill="algorithms/complexity/divide-and-conquer"
      prompt={
        <p>
          How does the running time of <code>maximum</code> grow with the number {tex`n`} of
          numbers, neglecting the copies made by the slices?
        </p>
      }
      choices={{
        A: tex`O(\log n)`,
        B: tex`O(n)`,
        C: tex`O(n \log n)`,
        D: tex`O(n^2)`,
      }}
      answer={'B'}
    />
  </Sequence>
)

/** The exercise, then its complexity. */
export const BinarySearch = () => (
  <Sequence id="dc-binary-search">
    <Contains />
    <MultipleChoice
      skill="algorithms/complexity/divide-and-conquer"
      prompt={
        <p>
          How does the running time of <code>contains</code> grow with the number {tex`n`} of
          numbers, in the worst case, neglecting the copies made by the slices?
        </p>
      }
      choices={{
        A: tex`O(1)`,
        B: tex`O(\log n)`,
        C: tex`O(n)`,
        D: tex`O(n \log n)`,
      }}
      answer={'B'}
    />
  </Sequence>
)

/** The exercise, its complexity, then the same with two recursive calls. */
export const Power = () => (
  <Sequence id="dc-power">
    <WritePower />
    <MultipleChoice
      skill="algorithms/complexity/divide-and-conquer"
      prompt={
        <p>
          How does the running time of <code>power(x, n)</code> grow with {tex`n`}, counting each
          multiplication as constant time?
        </p>
      }
      choices={{
        A: tex`O(\log n)`,
        B: tex`O(\sqrt n)`,
        C: tex`O(n)`,
        D: tex`O(n \log n)`,
      }}
      answer={'A'}
    />
    <MultipleChoice
      skill="algorithms/complexity/divide-and-conquer"
      prompt={
        <p>
          Written <code>power(x, n // 2) * power(x, n // 2)</code> instead, with two calls, how does
          it grow?
        </p>
      }
      choices={{
        A: tex`O(\log n)`,
        B: tex`O(\sqrt n)`,
        C: tex`O(n)`,
        D: tex`O(n \log n)`,
      }}
      answer={'C'}
    />
  </Sequence>
)

/** The exercise, then its complexity, against comparing every pair. */
export const Inversions = () => (
  <Sequence id="dc-inversions">
    <CountInversions />
    <MultipleChoice
      skill="algorithms/complexity/iterative"
      prompt={
        <p>
          Comparing every pair of positions also counts the inversions. How does its running time
          grow with the number {tex`n`} of numbers?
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
