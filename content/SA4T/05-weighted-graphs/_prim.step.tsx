// Generated from _prim.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { PythonCode } from '@learning/exercises/python/Code'
import { WEIGHTED } from './_graphs'
import { NEGATIVE, NETWORK, SQUARE } from './_prim'
export const Prim = () => {
return (
<PythonCode
skill={"algorithms/graphs/prim"}
prompt={<>
<p>Write <code>prim(graph)</code>, which returns the total weight of a minimum spanning tree of <code>graph</code>, undirected and connected. Start from Dijkstra's code: what changes is the priority of a vertex.</p>
<p><strong>Example</strong>: with the graph of the slides, <code>prim(graph)</code> is <code>15</code>.</p>
</>}
initialCode={`from heapq import heappop, heappush

def prim(graph):
    pass

graph = {
    "A": {"B": 5, "C": 1},
    "B": {"A": 5, "C": 3, "D": 2, "E": 8},
    "C": {"A": 1, "B": 3, "D": 6, "F": 7},
    "D": {"B": 2, "C": 6, "E": 5, "F": 4},
    "E": {"B": 8, "D": 5, "F": 3, "G": 6},
    "F": {"C": 7, "D": 4, "E": 3, "G": 2},
    "G": {"E": 6, "F": 2},
}
print(prim(graph))`}
tests={(expect, code = expect.code) => {
const $model = `from heapq import heappop, heappush

def prim(graph):
    start = next(iter(graph))
    in_tree = set()
    heap = [(0, start)]
    total = 0
    while heap:
        w, u = heappop(heap)
        if u in in_tree:
            continue
        in_tree.add(u)
        total += w
        for v, weight in graph[u].items():
            if v not in in_tree:
                heappush(heap, (weight, v))
    return total`
return {
[`The example`]: expect.function('prim').toBehaveLike($model, [[NETWORK], ]),
[`The graph of Dijkstra`]: expect.function('prim').toBehaveLike($model, [[WEIGHTED], ]),
[`Ties and a single vertex`]: expect.function('prim').toBehaveLike($model, [[SQUARE], `prim({"A": {}})`, ]),
[`Negative weights`]: expect.function('prim').toBehaveLike($model, [[NEGATIVE], ]),
}
}}
solution={{ code: `from heapq import heappop, heappush

def prim(graph):
    start = next(iter(graph))
    in_tree, total = set(), 0
    edges = [(0, start)]
    while edges:
        weight, vertex = heappop(edges)
        if vertex in in_tree:
            continue
        in_tree.add(vertex)
        total += weight
        for neighbour, w in graph[vertex].items():
            if neighbour not in in_tree:
                heappush(edges, (w, neighbour))
    return total` }}
/>
)
}
