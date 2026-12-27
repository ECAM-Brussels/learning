// Generated from _divide-and-conquer.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { PythonCode } from '@learning/exercises/python/Code'
export const FirstIndex = () => {
return (
<PythonCode
skill={"algorithms/divide-and-conquer/binary-search"}
prompt={<>
<p>Write <code>first_index(xs, x)</code>, the index of the first occurrence of <code>x</code> in the sorted list <code>xs</code>, or <code>-1</code> if it isn't there, in {$tex`O(\log n)`}.</p>
<p><strong>Example</strong>: <code>first_index([1, 2, 2, 2, 5], 2)</code> is 1.</p>
</>}
initialCode={`def first_index(xs, x):
    pass`}
tests={(expect, code = expect.code) => {
const $model = `def first_index(xs, x):
    lo, hi = 0, len(xs)
    while lo < hi:
        mid = (lo + hi) // 2
        if xs[mid] < x:
            lo = mid + 1
        else:
            hi = mid
    return lo if lo < len(xs) and xs[lo] == x else -1`
return {
[`The example`]: expect.function('first_index').toBehaveLike($model, [`first_index([1, 2, 2, 2, 5], 2)`, ]),
[`Missing numbers`]: expect.function('first_index').toBehaveLike($model, [`first_index([1, 3, 5], 4)`, `first_index([1, 3, 5], 0)`, `first_index([1, 3, 5], 6)`, `first_index([], 1)`, ]),
[`At either end`]: expect.function('first_index').toBehaveLike($model, [`first_index([2, 2, 2], 2)`, `first_index([1, 2, 3], 3)`, `first_index([1, 1, 2, 3, 3, 3], 3)`, ]),
[`A long list`]: expect.function('first_index').toBehaveLike($model, [`first_index([i // 3 for i in range(30_000)], 4321)`, ]),
}
}}
solution={{ code: `def first_index(xs, x, low=0, high=None):
    if high is None:
        high = len(xs)
    if low == high:
        return low if low < len(xs) and xs[low] == x else -1
    mid = (low + high) // 2
    if xs[mid] >= x:
        return first_index(xs, x, low, mid)
    return first_index(xs, x, mid + 1, high)` }}
/>
)
}
export const MaxSubarray = () => {
return (
<PythonCode
skill={"algorithms/divide-and-conquer/design"}
prompt={<>
<p>Write <code>max_subarray(xs)</code>, the largest sum of a slice <code>xs[i:j]</code> of the non-empty list <code>xs</code>, with {$tex`i < j`}, by divide and conquer: the best slice lies in the left half, in the right half, or across the middle.</p>
<p><strong>Example</strong>: <code>max_subarray([2, -5, 3, -1, 4, -2])</code> is 6, the sum of <code>[3, -1, 4]</code>.</p>
</>}
initialCode={`def max_subarray(xs):
    pass`}
tests={(expect, code = expect.code) => {
const $model = `def max_subarray(xs):
    best, current = xs[0], 0
    for x in xs:
        current = max(current + x, x)
        best = max(best, current)
    return best`
return {
[`The example`]: expect.function('max_subarray').toBehaveLike($model, [`max_subarray([2, -5, 3, -1, 4, -2])`, ]),
[`One number`]: expect.function('max_subarray').toBehaveLike($model, [`max_subarray([7])`, `max_subarray([-3])`, ]),
[`Only negative numbers`]: expect.function('max_subarray').toBehaveLike($model, [`max_subarray([-4, -1, -7])`, ]),
[`Across the middle`]: expect.function('max_subarray').toBehaveLike($model, [`max_subarray([-9, 1, 2, 3, 4, -9])`, `max_subarray([5, -1, -1, 5])`, ]),
[`Fast enough on 20 000 numbers (not every slice)`]: expect.function('max_subarray').toBehaveLike($model, [`max_subarray([(i * 7919) % 201 - 100 for i in range(20_000)])`, ]),
}
}}
solution={{ code: `def max_subarray(xs, low=0, high=None):
    if high is None:
        high = len(xs)
    if high - low == 1:
        return xs[low]
    mid = (low + high) // 2
    left_best, total = xs[mid - 1], 0
    for i in range(mid - 1, low - 1, -1):
        total += xs[i]
        left_best = max(left_best, total)
    right_best, total = xs[mid], 0
    for i in range(mid, high):
        total += xs[i]
        right_best = max(right_best, total)
    return max(max_subarray(xs, low, mid), max_subarray(xs, mid, high), left_best + right_best)` }}
/>
)
}
export const Isqrt = () => {
return (
<PythonCode
skill={"algorithms/divide-and-conquer/binary-search"}
prompt={<>
<p>Write <code>isqrt(n)</code>, the largest whole number whose square is at most <code>n</code>, by binary search on the answer, in {$tex`O(\log n)`}. Floats can't do it: <code>n ** 0.5</code> is wrong on large numbers, which have more than 15 digits.</p>
<p><strong>Example</strong>: <code>isqrt(17)</code> is 4.</p>
</>}
initialCode={`def isqrt(n):
    pass`}
tests={(expect, code = expect.code) => {
const $model = `def isqrt(n):
    lo, hi = 0, n + 1
    while hi - lo > 1:
        mid = (lo + hi) // 2
        if mid * mid <= n:
            lo = mid
        else:
            hi = mid
    return lo`
return {
[`Small numbers`]: expect.function('isqrt').toBehaveLike($model, [`isqrt(0)`, `isqrt(1)`, `isqrt(2)`, `isqrt(15)`, `isqrt(16)`, `isqrt(17)`, ]),
[`Large numbers`]: expect.function('isqrt').toBehaveLike($model, [`isqrt(10**30 + 12345)`, `isqrt((10**20 + 7)**2 - 1)`, `isqrt((10**20 + 7)**2)`, ]),
[`\`math\` is not used`]: code.not.toImport(`math`),
}
}}
solution={{ code: `def isqrt(n):
    low, high = 0, n
    while low < high:
        mid = (low + high + 1) // 2
        if mid * mid <= n:
            low = mid
        else:
            high = mid - 1
    return low` }}
/>
)
}
export const RotatedMin = () => {
return (
<PythonCode
skill={"algorithms/divide-and-conquer/binary-search"}
prompt={<>
<p>A sorted list of distinct numbers was rotated: its end was moved to the front, as in <code>[5, 6, 1, 2, 3, 4]</code>. Write <code>rotated_min(xs)</code>, its smallest number, in {$tex`O(\log n)`}. Compare the middle with the last number: which half holds the smallest?</p>
</>}
initialCode={`def rotated_min(xs):
    pass`}
tests={(expect, code = expect.code) => {
const $model = `def rotated_min(xs):
    return min(xs)`
return {
[`The example`]: expect.function('rotated_min').toBehaveLike($model, [`rotated_min([5, 6, 1, 2, 3, 4])`, ]),
[`Not rotated`]: expect.function('rotated_min').toBehaveLike($model, [`rotated_min([1, 2, 3])`, ]),
[`Short lists`]: expect.function('rotated_min').toBehaveLike($model, [`rotated_min([4])`, `rotated_min([2, 1])`, ]),
[`Every rotation`]: expect.function('rotated_min').toBehaveLike($model, [`rotated_min([3, 8, 9, 12, 20, 31, 40])`, `rotated_min([8, 9, 12, 20, 31, 40, 3])`, `rotated_min([9, 12, 20, 31, 40, 3, 8])`, `rotated_min([12, 20, 31, 40, 3, 8, 9])`, `rotated_min([20, 31, 40, 3, 8, 9, 12])`, `rotated_min([31, 40, 3, 8, 9, 12, 20])`, `rotated_min([40, 3, 8, 9, 12, 20, 31])`, ]),
[`\`min\` is not used`]: code.not.toCall(`min`),
}
}}
solution={{ code: `def rotated_min(xs):
    low, high = 0, len(xs) - 1
    while low < high:
        mid = (low + high) // 2
        if xs[mid] > xs[high]:
            low = mid + 1
        else:
            high = mid
    return xs[low]` }}
/>
)
}
export const Peak = () => {
return (
<PythonCode
skill={"algorithms/divide-and-conquer/design"}
prompt={<>
<p>A <strong>peak</strong> of a list is an index <code>i</code> where <code>xs[i]</code> is at least as large as its neighbours. Write <code>peak(xs)</code>, which returns any peak of a non-empty list, in {$tex`O(\log n)`}: if <code>xs[mid] &lt; xs[mid + 1]</code>, the right half has a peak.</p>
<p><strong>Example</strong>: <code>peak([1, 3, 2, 5, 4])</code> may return 1 or 3.</p>
</>}
initialCode={`def peak(xs):
    pass`}
tests={(expect, code = expect.code) => {
const $checker = `def check(peak, xs):
    i = peak(list(xs))
    if not isinstance(i, int) or not 0 <= i < len(xs):
        return f"peak({xs}) returned {i!r}, which is not an index of the list"
    for j in (i - 1, i + 1):
        if 0 <= j < len(xs) and xs[j] > xs[i]:
            return f"peak({xs}) returned {i}, but xs[{j}] = {xs[j]} is larger than xs[{i}] = {xs[i]}"`
return {
[`The example`]: expect.function('peak').toPass($checker, [`peak([1, 3, 2, 5, 4])`, ]),
[`Short lists`]: expect.function('peak').toPass($checker, [`peak([7])`, `peak([1, 2])`, `peak([2, 1])`, ]),
[`Increasing, then decreasing`]: expect.function('peak').toPass($checker, [`peak([1, 2, 3, 4, 5])`, `peak([5, 4, 3, 2, 1])`, `peak([1, 4, 9, 7, 2])`, ]),
[`A long list`]: expect.function('peak').toPass($checker, [`peak([(i * 7919) % 10_007 for i in range(30_000)])`, ]),
}
}}
solution={{ code: `def peak(xs):
    low, high = 0, len(xs) - 1
    while low < high:
        mid = (low + high) // 2
        if xs[mid] < xs[mid + 1]:
            low = mid + 1
        else:
            high = mid
    return low` }}
/>
)
}
