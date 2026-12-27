import { TreeDiagram, type TreeNode } from '@learning/components'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
export { JobsWithHeap } from './_heaps.step.tsx'

const HEAP = [1, 3, 5, 7, 4, 8, 6, 9]

/** Pushing 2, then popping the root, from before the first move; `moving` is the index of the element that moves. */
const heapSteps = {
  push: [
    { values: HEAP },
    { values: [...HEAP, 2], moving: 8 },
    { values: [1, 3, 5, 2, 4, 8, 6, 9, 7], moving: 3 },
    { values: [1, 2, 5, 3, 4, 8, 6, 9, 7], moving: 1 },
  ],
  pop: [
    { values: [1, 2, 5, 3, 4, 8, 6, 9, 7], moving: 0 },
    { values: [7, 2, 5, 3, 4, 8, 6, 9], moving: 0 },
    { values: [2, 7, 5, 3, 4, 8, 6, 9], moving: 1 },
    { values: [2, 3, 5, 7, 4, 8, 6, 9], moving: 3 },
  ],
}

/** The subtree of a heap stored in a list, from index `i`, the moving element in orange. */
const heap = (values: number[], moving?: number, i = 0): TreeNode | undefined =>
  i < values.length
    ? {
        label: values[i]!,
        color: i === moving ? 'orange' : undefined,
        children: [heap(values, moving, 2 * i + 1), heap(values, moving, 2 * i + 2)],
      }
    : undefined

function HeapTree(props: { values: number[]; moving?: number }) {
  return (
    <TreeDiagram
      tree={heap(props.values, props.moving)!}
      complete
      spacing={[100, 85]}
      class="h-110"
    />
  )
}

export const HeapFigure = () => <HeapTree values={HEAP} />

/** The heap after `step` moves of pushing 2: 0 before, 1 when 2 is added at the end. */
export const HeapPush = (props: { step: number }) => <HeapTree {...heapSteps.push[props.step]!} />

/** The heap after `step` moves of popping the root: 0 before, 1 when the last element replaces it. */
export const HeapPop = (props: { step: number }) => <HeapTree {...heapSteps.pop[props.step]!} />

export const HeapSwaps = () => (
  <MultipleChoice
    skill="algorithms/heap"
    id="greedy-heap-swaps"
    prompt={<p>At most, how many swaps does a push take in a min heap of 1000 elements?</p>}
    choices={{ A: '1', B: 'About 10', C: 'About 500', D: '999' }}
    answer={'B'}
  />
)
