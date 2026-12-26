// Generated from _lcs.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { PythonCode } from '@learning/exercises/python/Code'
import { fastEnough } from './_tests'
export const Lcs = () => {
return (
<PythonCode
skill={"algorithms/dynamic-programming/recurrence"}
prompt={<>
<p>A subsequence of a string keeps some of its characters, in their order, but not necessarily next to each other. Write <code>lcs(a, b)</code>, the length of the longest subsequence common to the strings <code>a</code> and <code>b</code>.</p>
<p><strong>Example</strong>: <code>lcs("ABCBDAB", "BDCABA")</code> is 4, for the common subsequence <code>"BCBA"</code>.</p>
</>}
initialCode={`from functools import cache

def lcs(a, b):
    pass`}
tests={(expect, code = expect.code) => {
const $model = `from functools import cache

def lcs(a, b):
    @cache
    def L(i, j):
        if i == len(a) or j == len(b):
            return 0
        if a[i] == b[j]:
            return 1 + L(i + 1, j + 1)
        return max(L(i + 1, j), L(i, j + 1))
    return L(0, 0)`
return {
[`\`lcs\` is correct`]: expect.function('lcs').toBehaveLike($model, [`lcs("ABCBDAB", "BDCABA")`, `lcs("", "ABC")`, `lcs("ABC", "ABC")`, `lcs("AGGTAB", "GXTXAYB")`, ]),
[`${fastEnough}`]: expect.function('lcs').toBehaveLike($model, [`lcs("AGACTTTCAAAGATATGCTGGGTAGAGGTCGAGGTTATTA", "TTTGTTACCAATTCTCATTGTGTTTCGGAACTTGCGTTTT")`, ]),
}
}}
solution={{ code: `def table(a, b):
    lengths = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(len(a) - 1, -1, -1):
        for j in range(len(b) - 1, -1, -1):
            if a[i] == b[j]:
                lengths[i][j] = 1 + lengths[i + 1][j + 1]
            else:
                lengths[i][j] = max(lengths[i + 1][j], lengths[i][j + 1])
    return lengths

def lcs(a, b):
    return table(a, b)[0][0]` }}
/>
)
}
export const LcsString = () => {
return (
<PythonCode
skill={"algorithms/dynamic-programming/parent-pointers"}
prompt={<>
<p><strong>Parent pointers.</strong> Write <code>lcs_string(a, b)</code>, which returns a longest common subsequence itself rather than its length. At each step, follow the choice that gives the best value: when <code>a[i] == b[j]</code>, keep the character and move on in both strings; otherwise, leave out the character whose removal keeps the longest subsequence.</p>
<p><strong>Example</strong>: <code>lcs_string("ABCBDAB", "BDCABA")</code> can return <code>"BCBA"</code> or <code>"BDAB"</code>: any common subsequence of length 4 is right.</p>
</>}
initialCode={`from functools import cache

def lcs_string(a, b):
    pass`}
tests={(expect, code = expect.code) => {
const $checker = `def check(lcs_string, a, b):
    from functools import cache
    @cache
    def best(i, j):
        if i == len(a) or j == len(b):
            return 0
        if a[i] == b[j]:
            return 1 + best(i + 1, j + 1)
        return max(best(i + 1, j), best(i, j + 1))
    def subsequence(s, t):
        it = iter(t)
        return all(c in it for c in s)
    s = lcs_string(a, b)
    if not isinstance(s, str):
        return f"lcs_string({a!r}, {b!r}) should return a string, not {type(s).__name__}"
    if not subsequence(s, a) or not subsequence(s, b):
        return f"{s!r} is not a subsequence of both {a!r} and {b!r}"
    if len(s) != best(0, 0):
        return f"{s!r} has length {len(s)}, but the longest has length {best(0, 0)}"`
return {
[`\`lcs_string\` is defined`]: expect.function('lcs_string').toExist(),
[`A longest common subsequence of \`ABCBDAB\` and \`BDCABA\``]: expect.function('lcs_string').toPass($checker, [`lcs_string("ABCBDAB", "BDCABA")`, ]),
[`An empty string has none`]: expect.function('lcs_string').toPass($checker, [`lcs_string("", "ABC")`, ]),
[`On long strings`]: expect.function('lcs_string').toPass($checker, [`lcs_string("AGACTTTCAAAGATATGCTGGGTAGAGGTCGAGGTTATTA", "TTTGTTACCAATTCTCATTGTGTTTCGGAACTTGCGTTTT")`, ]),
}
}}
solution={{ code: `def table(a, b):
    lengths = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(len(a) - 1, -1, -1):
        for j in range(len(b) - 1, -1, -1):
            if a[i] == b[j]:
                lengths[i][j] = 1 + lengths[i + 1][j + 1]
            else:
                lengths[i][j] = max(lengths[i + 1][j], lengths[i][j + 1])
    return lengths

def lcs_string(a, b):
    lengths = table(a, b)
    common, i, j = "", 0, 0
    while i < len(a) and j < len(b):
        if a[i] == b[j]:
            common += a[i]
            i, j = i + 1, j + 1
        elif lengths[i + 1][j] >= lengths[i][j + 1]:
            i += 1
        else:
            j += 1
    return common` }}
/>
)
}
