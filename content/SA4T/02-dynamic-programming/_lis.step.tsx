// Generated from _lis.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { PythonCode } from '@learning/exercises/python/Code'
import { fastEnough } from './_tests'
export const Lis = () => {
return (
<PythonCode
skill={"algorithms/dynamic-programming/recurrence"}
prompt={<>
<p>A subsequence of a list keeps some of its elements, in their order. Write <code>lis(a)</code>, the length of the longest subsequence of the list <code>a</code> whose elements strictly increase.</p>
<p><strong>Example</strong>: <code>lis([10, 9, 2, 5, 3, 7, 101, 18])</code> is 4, for <code>[2, 3, 7, 18]</code>.</p>
</>}
initialCode={`from functools import cache

def lis(a):
    pass`}
tests={(expect, code = expect.code) => {
const $model = `from functools import cache

def lis(a):
    @cache
    def L(i):
        return 1 + max((L(j) for j in range(i + 1, len(a)) if a[j] > a[i]), default=0)
    return max((L(i) for i in range(len(a))), default=0)`
return {
[`\`lis\` is correct`]: expect.function('lis').toBehaveLike($model, [`lis([10, 9, 2, 5, 3, 7, 101, 18])`, `lis([])`, `lis([5, 4, 3])`, `lis([1, 2, 2, 3])`, ]),
[`${fastEnough}`]: expect.function('lis').toBehaveLike($model, [`lis([2, 2, 5, 8, 4, 5, 12, 11, 8, 11, 14, 11, 16, 14, 14, 15, 19, 20, 18, 20, 20, 25, 25, 23, 30, 29, 26, 28, 33, 34, 34, 31, 36, 37, 37, 35, 37, 37, 42, 45, 41, 43, 45, 44, 48, 45, 50, 49, 52, 55, 55, 52, 52, 57, 58, 60, 57, 59, 58, 63])`, ]),
}
}}
solution={{ code: `def longest_from(a):
    # longest[i]: the length of the longest increasing subsequence starting at a[i]
    longest, following = [1] * len(a), [None] * len(a)
    for i in range(len(a) - 1, -1, -1):
        for j in range(i + 1, len(a)):
            if a[j] > a[i] and 1 + longest[j] > longest[i]:
                longest[i], following[i] = 1 + longest[j], j
    return longest, following

def lis(a):
    return max(longest_from(a)[0], default=0)` }}
/>
)
}
export const LisSequence = () => {
return (
<PythonCode
skill={"algorithms/dynamic-programming/parent-pointers"}
prompt={<>
<p><strong>Parent pointers.</strong> Write <code>lis_sequence(a)</code>, which returns a longest increasing subsequence itself, as a list. Remember, for each element, the next element of the longest increasing subsequence that starts with it, then follow these pointers from the best start.</p>
<p><strong>Example</strong>: <code>lis_sequence([10, 9, 2, 5, 3, 7, 101, 18])</code> can return <code>[2, 3, 7, 18]</code> or <code>[2, 5, 7, 101]</code>.</p>
</>}
initialCode={`from functools import cache

def lis_sequence(a):
    pass`}
tests={(expect, code = expect.code) => {
const $checker = `def check(lis_sequence, a):
    from functools import cache
    @cache
    def best(i):
        return 1 + max((best(j) for j in range(i + 1, len(a)) if a[j] > a[i]), default=0)
    longest = max((best(i) for i in range(len(a))), default=0)
    s = list(lis_sequence(a))
    it = iter(a)
    if not all(x in it for x in s):
        return f"{s} is not a subsequence of {a}"
    if any(x >= y for x, y in zip(s, s[1:])):
        return f"{s} is not increasing"
    if len(s) != longest:
        return f"{s} has length {len(s)}, but the longest has length {longest}"`
return {
[`\`lis_sequence\` is defined`]: expect.function('lis_sequence').toExist(),
[`The example`]: expect.function('lis_sequence').toPass($checker, [`lis_sequence([10, 9, 2, 5, 3, 7, 101, 18])`, ]),
[`An empty list`]: expect.function('lis_sequence').toPass($checker, [`lis_sequence([])`, ]),
[`A long list`]: expect.function('lis_sequence').toPass($checker, [`lis_sequence([2, 2, 5, 8, 4, 5, 12, 11, 8, 11, 14, 11, 16, 14, 14, 15, 19, 20, 18, 20, 20, 25, 25, 23, 30, 29, 26, 28, 33, 34, 34, 31, 36, 37, 37, 35, 37, 37, 42, 45, 41, 43, 45, 44, 48, 45, 50, 49, 52, 55, 55, 52, 52, 57, 58, 60, 57, 59, 58, 63])`, ]),
}
}}
solution={{ code: `def longest_from(a):
    # longest[i]: the length of the longest increasing subsequence starting at a[i]
    longest, following = [1] * len(a), [None] * len(a)
    for i in range(len(a) - 1, -1, -1):
        for j in range(i + 1, len(a)):
            if a[j] > a[i] and 1 + longest[j] > longest[i]:
                longest[i], following[i] = 1 + longest[j], j
    return longest, following

def lis_sequence(a):
    if not a:
        return []
    longest, following = longest_from(a)
    i = longest.index(max(longest))
    sequence = []
    while i is not None:
        sequence.append(a[i])
        i = following[i]
    return sequence` }}
/>
)
}
