// Generated from _cycles.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { PythonCode } from '@learning/exercises/python/Code'
import { DIRECTED } from './_graphs'
import { CLOTHES } from './_topological-sort'
export const HasCycle = () => {
return (
<PythonCode
skill={"algorithms/graphs/dfs"}
prompt={<>
<p>Write <code>has_cycle(graph)</code>, which tells whether the directed graph <code>graph</code> has a cycle. Keep the state of each vertex, new, in progress or done, and start a DFS from every new vertex.</p>
<p><strong>Example</strong>: <code>has_cycle({'{'}"a": ["b"], "b": ["c"], "c": ["a"]{'}'})</code> is <code>True</code>, but <code>has_cycle({'{'}"a": ["b", "c"], "b": ["d"], "c": ["d"], "d": []{'}'})</code> is <code>False</code>: d is reached twice, but by no cycle.</p>
</>}
initialCode={`def has_cycle(graph):
    pass`}
tests={(expect, code = expect.code) => {
const $model = `def has_cycle(graph):
    state = {}
    def visit(u):
        state[u] = "in progress"
        for v in graph[u]:
            if state.get(v) == "in progress" or (v not in state and visit(v)):
                return True
        state[u] = "done"
        return False
    return any(u not in state and visit(u) for u in graph)`
return {
[`The examples`]: expect.function('has_cycle').toBehaveLike($model, [`has_cycle({"a": ["b"], "b": ["c"], "c": ["a"]})`, `has_cycle({"a": ["b", "c"], "b": ["d"], "c": ["d"], "d": []})`, ]),
[`An edge to itself`]: expect.function('has_cycle').toBehaveLike($model, [`has_cycle({"a": ["a"]})`, ]),
[`The cycle is far from the first vertex`]: expect.function('has_cycle').toBehaveLike($model, [`has_cycle({"a": [], "b": ["c"], "c": ["d"], "d": ["e"], "e": ["c"]})`, ]),
[`No cycles`]: expect.function('has_cycle').toBehaveLike($model, [[CLOTHES], [DIRECTED], `has_cycle({})`, ]),
}
}}
solution={{ code: `def has_cycle(graph):
    state = {vertex: "new" for vertex in graph}

    def visit(vertex):
        state[vertex] = "in progress"
        for neighbour in graph.get(vertex, []):
            if state.get(neighbour, "new") == "in progress":
                return True
            if state.get(neighbour, "new") == "new" and visit(neighbour):
                return True
        state[vertex] = "done"
        return False

    return any(state[vertex] == "new" and visit(vertex) for vertex in graph)` }}
/>
)
}
