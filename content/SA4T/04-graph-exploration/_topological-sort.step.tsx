// Generated from _topological-sort.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { PythonCode } from '@learning/exercises/python/Code'
import { DIRECTED } from './_graphs'
import { CLOTHES } from './_topological-sort'
export const TopologicalSort = () => {
return (
<PythonCode
skill={"algorithms/graphs/topological-sort"}
prompt={<>
<p>A <strong>topological sort</strong> of a directed graph without cycles lists its vertices so that every edge goes from a vertex to a later one. Since every vertex finishes after those it leads to, the vertices sorted by decreasing finishing time are one. Write <code>topological_sort(graph)</code>, which returns such a list: start a DFS from every vertex not yet seen, add each vertex to a list when its call finishes, and reverse the list.</p>
<p><strong>Example</strong>: <code>topological_sort(clothes)</code> can return <code>["watch", "socks", "shirt", "tie", "underwear", "trousers", "shoes", "belt", "jacket"]</code>: any order that works is right.</p>
</>}
initialCode={`def topological_sort(graph):
    pass`}
tests={(expect, code = expect.code) => {
const $checker = `def check(topological_sort, graph):
    order = topological_sort(graph)
    if sorted(order) != sorted(graph):
        return f"{order} doesn't hold every vertex exactly once"
    position = {u: i for i, u in enumerate(order)}
    for u in graph:
        for v in graph[u]:
            if position[u] > position[v]:
                return f"{v} comes before {u}, despite the edge {u} → {v}"`
return {
[`\`topological_sort\` is defined`]: expect.function('topological_sort').toExist(),
[`The example`]: expect.function('topological_sort').toPass($checker, [[CLOTHES], ]),
[`An empty graph`]: expect.function('topological_sort').toPass($checker, [`topological_sort({})`, ]),
[`The first vertex is not the start`]: expect.function('topological_sort').toPass($checker, [`topological_sort({"a": [], "b": ["a"], "c": ["b"]})`, ]),
[`Several paths to the same vertex`]: expect.function('topological_sort').toPass($checker, [[DIRECTED], ]),
}
}}
solution={{ code: `def topological_sort(graph):
    seen, finished = set(), []

    def visit(vertex):
        seen.add(vertex)
        for neighbour in graph.get(vertex, []):
            if neighbour not in seen:
                visit(neighbour)
        finished.append(vertex)

    for vertex in graph:
        if vertex not in seen:
            visit(vertex)
    return finished[::-1]` }}
/>
)
}
