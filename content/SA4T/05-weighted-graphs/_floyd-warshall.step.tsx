// Generated from _floyd-warshall.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { PythonCode } from '@learning/exercises/python/Code'
import { NEGATIVE } from './_bellman-ford'
import { ELECTRIC, WEIGHTED } from './_graphs'
export const FloydWarshall = () => {
return (
<PythonCode
skill={"algorithms/graphs/floyd-warshall"}
prompt={<>
<p>Write <code>floyd_warshall(graph)</code>, which returns a dictionary of dictionaries: <code>dist[u][v]</code> is the distance from <code>u</code> to <code>v</code>, for every pair of vertices, and <code>math.inf</code> when <code>v</code> can't be reached from <code>u</code>. The weights may be negative, but there is no negative cycle.</p>
<p><strong>Example</strong>: with the electric car's graph, <code>floyd_warshall(graph)["S"]</code> is <code>{'{'}"S": 0, "A": 2, "B": 6, "T": 4{'}'}</code>, and <code>floyd_warshall(graph)["T"]["S"]</code> is <code>math.inf</code>.</p>
</>}
initialCode={`import math

def floyd_warshall(graph):
    pass

graph = {
    "S": {"A": 3, "B": 6},
    "A": {"T": 2},
    "B": {"A": -4, "T": 5},
    "T": {},
}
print(floyd_warshall(graph))`}
tests={(expect, code = expect.code) => {
const $model = `import math

def floyd_warshall(graph):
    dist = {u: {v: math.inf for v in graph} for u in graph}
    for u in graph:
        dist[u][u] = 0
        for v, w in graph[u].items():
            dist[u][v] = min(dist[u][v], w)
    for k in graph:
        for i in graph:
            for j in graph:
                if dist[i][k] + dist[k][j] < dist[i][j]:
                    dist[i][j] = dist[i][k] + dist[k][j]
    return dist`
return {
[`The example`]: expect.function('floyd_warshall').toBehaveLike($model, [[ELECTRIC], ]),
[`Positive weights, undirected`]: expect.function('floyd_warshall').toBehaveLike($model, [[WEIGHTED], ]),
[`Negative edges, a cycle, and vertices out of reach`]: expect.function('floyd_warshall').toBehaveLike($model, [[NEGATIVE], ]),
}
}}
solution={{ code: `import math

def floyd_warshall(graph):
    dist = {u: {v: math.inf for v in graph} for u in graph}
    for u in graph:
        dist[u][u] = 0
        for v, weight in graph[u].items():
            dist[u][v] = min(dist[u][v], weight)
    for k in graph:
        for u in graph:
            for v in graph:
                if dist[u][k] + dist[k][v] < dist[u][v]:
                    dist[u][v] = dist[u][k] + dist[k][v]
    return dist` }}
/>
)
}
