// Generated from _fibonacci.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { PythonCode } from '@learning/exercises/python/Code'
export const FibCalls = () => {
return (
<PythonCode
id={"dp-fib-calls"}
skill={"algorithms/dynamic-programming/memoization"}
prompt={<>
<p>The naive <code>fib</code> calls itself again and again. Add a global counter <code>calls</code>, increased by 1 at the start of each call (declare it with <code>global calls</code> inside the function), then print how many calls <code>fib(20)</code> makes.</p>
<p><strong>Example</strong>: <code>fib(3)</code> makes 5 calls, to <code>fib(3)</code>, <code>fib(2)</code>, <code>fib(1)</code> twice and <code>fib(0)</code>.</p>
</>}
initialCode={`calls = 0

def fib(n):
    if n < 2:
        return 1
    return fib(n - 1) + fib(n - 2)

fib(20)`}
tests={(expect, code = expect.code) => {
return {
[`The number of calls of fib(20)`]: expect.toShow(21891),
}
}}
solution={{ code: `calls = 0

def fib(n):
    global calls
    calls += 1
    if n < 2:
        return 1
    return fib(n - 1) + fib(n - 2)

fib(20)
print(calls)` }}
/>
)
}
