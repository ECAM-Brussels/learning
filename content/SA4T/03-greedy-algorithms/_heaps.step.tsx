// Generated from _heaps.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { PythonCode } from '@learning/exercises/python/Code'
export const JobsWithHeap = () => {
return (
<PythonCode
id={"greedy-jobs-heap"}
skill={"algorithms/heap"}
prompt={<>
<p><strong>Job sequencing, faster.</strong> Write <code>job_sequencing(deadlines, profits)</code> again, in {$tex`O(n \log n)`}: take the jobs by increasing deadline, and keep the profits of the jobs chosen so far in a min heap. When a job doesn't fit before its deadline, the least profitable job chosen so far is dropped, at the top of the heap.</p>
<p><strong>Example</strong>: <code>job_sequencing([2, 1, 2, 1, 3], [100, 19, 27, 25, 15])</code> is still 142.</p>
</>}
initialCode={`from heapq import heappop, heappush
def job_sequencing(deadlines, profits):
    pass`}
tests={(expect, code = expect.code) => {
const $model = `from heapq import heappop, heappush
def job_sequencing(deadlines, profits):
    heap = []
    for d, p in sorted(zip(deadlines, profits)):
        heappush(heap, p)
        if len(heap) > d:
            heappop(heap)
    return sum(heap)`
return {
[`\`job_sequencing\` is correct`]: expect.function('job_sequencing').toBehaveLike($model, [`job_sequencing([2, 1, 2, 1, 3], [100, 19, 27, 25, 15])`, `job_sequencing([], [])`, `job_sequencing([5], [10])`, `job_sequencing([4, 1, 1, 1], [20, 10, 40, 30])`, `job_sequencing([3, 1, 2, 4, 2, 3, 1, 5, 4, 2], [35, 30, 25, 20, 15, 12, 10, 8, 5, 3])`, ]),
[`Fast enough on 100 000 jobs (does it use a heap?)`]: expect.function('job_sequencing').toBehaveLike($model, [`job_sequencing([50_000] * 100_000, [i * 7919 % 100_003 for i in range(100_000)])`, ]),
}
}}
solution={{ code: `from heapq import heappop, heappush

def job_sequencing(deadlines, profits):
    chosen = []
    for deadline, profit in sorted(zip(deadlines, profits)):
        heappush(chosen, profit)
        if len(chosen) > deadline:
            heappop(chosen)
    return sum(chosen)` }}
/>
)
}
