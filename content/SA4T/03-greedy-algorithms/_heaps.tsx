import { TreeDiagram, type TreeNode } from '@learning/components'
import { tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'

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
    prompt={() => <p>At most, how many swaps does a push take in a min heap of 1000 elements?</p>}
    choices={{ A: '1', B: 'About 10', C: 'About 500', D: '999' }}
    answer={'B'}
  />
)

// A common deadline halfway makes half the jobs search through half the slots,
// far beyond the 10 seconds a run may last, whereas a heap takes a fraction of a second.
const JOBS_HEAP_MODEL = dedent /* python */ `
  from heapq import heappop, heappush
  def job_sequencing(deadlines, profits):
      heap = []
      for d, p in sorted(zip(deadlines, profits)):
          heappush(heap, p)
          if len(heap) > d:
              heappop(heap)
      return sum(heap)
`

const MANY_JOBS = '[50_000] * 100_000, [i * 7919 % 100_003 for i in range(100_000)]'

export const JobsWithHeap = () => (
  <PythonCode
    skill="algorithms/heap"
    id="greedy-jobs-heap"
    prompt={() => (
      <>
        <p>
          <strong>Job sequencing, faster.</strong> Write{' '}
          <code>job_sequencing(deadlines, profits)</code> again, in {tex`O(n \log n)`}: take the
          jobs by increasing deadline, and keep the profits of the jobs chosen so far in a min heap.
          When a job doesn't fit before its deadline, the least profitable job chosen so far is
          dropped, at the top of the heap.
        </p>
        <p>
          <strong>Example</strong>:{' '}
          <code>job_sequencing([2, 1, 2, 1, 3], [100, 19, 27, 25, 15])</code> is still 142.
        </p>
      </>
    )}
    initialCode={dedent /* python */ `
      from heapq import heappop, heappush
      def job_sequencing(deadlines, profits):
          pass
    `}
    tests={(expect) => ({
      '`job_sequencing` is correct': expect
        .function('job_sequencing')
        .toBehaveLike(JOBS_HEAP_MODEL, [
          'job_sequencing([2, 1, 2, 1, 3], [100, 19, 27, 25, 15])',
          'job_sequencing([], [])',
          'job_sequencing([5], [10])',
          'job_sequencing([4, 1, 1, 1], [20, 10, 40, 30])',
          'job_sequencing([3, 1, 2, 4, 2, 3, 1, 5, 4, 2], [35, 30, 25, 20, 15, 12, 10, 8, 5, 3])',
        ]),
      'Fast enough on 100 000 jobs (does it use a heap?)': expect
        .function('job_sequencing')
        .toBehaveLike(JOBS_HEAP_MODEL, [`job_sequencing(${MANY_JOBS})`]),
    })}
    solution={{
      code: dedent /* python */ `
        from heapq import heappop, heappush

        def job_sequencing(deadlines, profits):
            chosen = []
            for deadline, profit in sorted(zip(deadlines, profits)):
                heappush(chosen, profit)
                if len(chosen) > deadline:
                    heappop(chosen)
            return sum(chosen)
      `,
    }}
  />
)
