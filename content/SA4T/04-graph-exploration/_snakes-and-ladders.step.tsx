// Generated from _snakes-and-ladders.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { PythonCode } from '@learning/exercises/python/Code'
import { BOARD } from './_snakes-and-ladders'
export const MinThrows = () => {
return (
<PythonCode
skill={"algorithms/graphs/bfs"}
prompt={<>
<p>The squares are numbered from 1 to <code>n</code>, and <code>jumps</code> sends the foot of each ladder to its top, and the head of each snake to its tail. The token starts on square 1, and a throw that would take it past <code>n</code> is not allowed. Write <code>min_throws(n, jumps)</code>, the fewest throws that take the token to square <code>n</code>, if we could choose the number on the die, or <code>None</code> if it can't get there.</p>
<p><strong>Example</strong>: <code>min_throws({BOARD})</code> is 3: up the ladder from 3 to 22, then to 28 and 30.</p>
</>}
initialCode={`def min_throws(n, jumps):
    pass`}
tests={(expect, code = expect.code) => {
const $model = `def min_throws(n, jumps):
    throws = {1: 0}
    queue = [1]
    while queue:
        s = queue.pop(0)
        for t in range(s + 1, min(s + 6, n) + 1):
            t = jumps.get(t, t)
            if t not in throws:
                throws[t] = throws[s] + 1
                queue.append(t)
    return throws.get(n)`
return {
[`The example`]: expect.function('min_throws').toBehaveLike($model, [`min_throws(30, {3: 22, 5: 8, 11: 26, 20: 29, 17: 4, 19: 7, 21: 9, 27: 1})`, ]),
[`No snakes nor ladders`]: expect.function('min_throws').toBehaveLike($model, [`min_throws(100, {})`, `min_throws(7, {})`, `min_throws(1, {})`, ]),
[`A larger board`]: expect.function('min_throws').toBehaveLike($model, [`min_throws(100, {2: 38, 4: 14, 9: 31, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 80: 99, 16: 6, 47: 26, 49: 11, 56: 53, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 78})`, ]),
[`Six snakes in a row`]: expect.function('min_throws').toBehaveLike($model, [`min_throws(20, {i: 1 for i in range(8, 14)})`, ]),
}
}}
solution={{ code: `from collections import deque

def min_throws(n, jumps):
    throws = {1: 0}
    queue = deque([1])
    while queue:
        square = queue.popleft()
        if square == n:
            return throws[square]
        for die in range(1, 7):
            if square + die > n:
                break
            landing = jumps.get(square + die, square + die)
            if landing not in throws:
                throws[landing] = throws[square] + 1
                queue.append(landing)
    return None` }}
/>
)
}
