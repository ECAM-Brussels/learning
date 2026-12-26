// Generated from _edit-distance.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { PythonCode } from '@learning/exercises/python/Code'
import { fastEnough } from './_tests'
export const EditDistance = () => {
return (
<PythonCode
skill={"algorithms/dynamic-programming/recurrence"}
prompt={<>
<p>An edit inserts, deletes or replaces one character. Write <code>edit_distance(a, b)</code>, the fewest edits that turn the string <code>a</code> into the string <code>b</code>.</p>
<p><strong>Example</strong>: <code>edit_distance("kitten", "sitting")</code> is 3: replace k by s, replace e by i, and insert g.</p>
</>}
initialCode={`from functools import cache

def edit_distance(a, b):
    pass`}
tests={(expect, code = expect.code) => {
const $model = `from functools import cache

def edit_distance(a, b):
    @cache
    def D(i, j):
        if i == len(a):
            return len(b) - j
        if j == len(b):
            return len(a) - i
        return min(D(i + 1, j + 1) + (a[i] != b[j]), 1 + D(i + 1, j), 1 + D(i, j + 1))
    return D(0, 0)`
return {
[`\`edit_distance\` is correct`]: expect.function('edit_distance').toBehaveLike($model, [`edit_distance("kitten", "sitting")`, `edit_distance("", "abc")`, `edit_distance("abc", "")`, `edit_distance("flaw", "lawn")`, `edit_distance("intention", "execution")`, ]),
[`${fastEnough}`]: expect.function('edit_distance').toBehaveLike($model, [`edit_distance("bcddbbdaadaaccaadccdcaddbbbdcd", "badabbaadbdabbbbbdcddadcbcbcdd")`, ]),
}
}}
solution={{ code: `def edit_distance(a, b):
    distances = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(len(a) + 1):
        for j in range(len(b) + 1):
            if i == 0 or j == 0:
                distances[i][j] = i + j
            elif a[i - 1] == b[j - 1]:
                distances[i][j] = distances[i - 1][j - 1]
            else:
                distances[i][j] = 1 + min(
                    distances[i - 1][j], distances[i][j - 1], distances[i - 1][j - 1]
                )
    return distances[len(a)][len(b)]` }}
/>
)
}
export const EditPath = () => {
return (
<PythonCode
skill={"algorithms/dynamic-programming/parent-pointers"}
prompt={<>
<p><strong>Parent pointers.</strong> Write <code>edit_path(a, b)</code>, which returns the list of the strings from <code>a</code> to <code>b</code>, each one edit away from the previous, with as few edits as possible. Follow the choice that gives the best value, and write down the string after each edit.</p>
<p><strong>Example</strong>: <code>edit_path("kitten", "sitting")</code> can return <code>["kitten", "sitten", "sittin", "sitting"]</code>.</p>
</>}
initialCode={`from functools import cache

def edit_path(a, b):
    pass`}
tests={(expect, code = expect.code) => {
const $checker = `def check(edit_path, a, b):
    from functools import cache
    @cache
    def best(i, j):
        if i == len(a):
            return len(b) - j
        if j == len(b):
            return len(a) - i
        return min(best(i + 1, j + 1) + (a[i] != b[j]), 1 + best(i + 1, j), 1 + best(i, j + 1))
    def one_edit(s, t):
        if len(s) == len(t):
            return sum(x != y for x, y in zip(s, t)) == 1
        if abs(len(s) - len(t)) != 1:
            return False
        short, long = sorted((s, t), key=len)
        return any(long[:k] + long[k + 1:] == short for k in range(len(long)))
    path = list(edit_path(a, b))
    if not path or path[0] != a or path[-1] != b:
        return f"the path should start with {a!r} and end with {b!r}: {path}"
    for s, t in zip(path, path[1:]):
        if not one_edit(s, t):
            return f"{s!r} and {t!r} are not one edit apart"
    if len(path) - 1 != best(0, 0):
        return f"the path makes {len(path) - 1} edits, but {best(0, 0)} are enough"`
return {
[`\`edit_path\` is defined`]: expect.function('edit_path').toExist(),
[`From kitten to sitting`]: expect.function('edit_path').toPass($checker, [`edit_path("kitten", "sitting")`, ]),
[`From an empty string`]: expect.function('edit_path').toPass($checker, [`edit_path("", "abc")`, ]),
[`To an empty string`]: expect.function('edit_path').toPass($checker, [`edit_path("abc", "")`, ]),
[`Long strings`]: expect.function('edit_path').toPass($checker, [`edit_path("bcddbbdaadaaccaadccdcaddbbbdcd", "badabbaadbdabbbbbdcddadcbcbcdd")`, ]),
}
}}
solution={{ code: `def edit_path(a, b):
    n, m = len(a), len(b)
    # distances[i][j]: the fewest edits from a[i:] to b[j:]
    distances = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(n, -1, -1):
        for j in range(m, -1, -1):
            if i == n or j == m:
                distances[i][j] = (n - i) + (m - j)
            elif a[i] == b[j]:
                distances[i][j] = distances[i + 1][j + 1]
            else:
                distances[i][j] = 1 + min(
                    distances[i + 1][j], distances[i][j + 1], distances[i + 1][j + 1]
                )
    path, i, j = [a], 0, 0
    while i < n or j < m:
        if i < n and j < m and a[i] == b[j]:
            i, j = i + 1, j + 1
            continue
        if i < n and j < m and distances[i][j] == 1 + distances[i + 1][j + 1]:
            i, j = i + 1, j + 1
        elif i < n and distances[i][j] == 1 + distances[i + 1][j]:
            i += 1
        else:
            j += 1
        path.append(b[:j] + a[i:])
    return path` }}
/>
)
}
