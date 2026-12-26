// Generated from _bellman-ford.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { PythonCode } from '@learning/exercises/python/Code'
import { CYCLE_OUT_OF_REACH, NEGATIVE, NEGATIVE_CYCLE } from './_bellman-ford'
import { ELECTRIC, WEIGHTED } from './_graphs'
export const BellmanFord = () => {
return (
<PythonCode
skill={"algorithms/graphs/bellman-ford"}
prompt={<>
<p>Write <code>bellman_ford(graph, start)</code>, which returns a dictionary of the distance from <code>start</code> to every vertex it can reach, in a directed graph whose weights may be negative, but without a negative cycle.</p>
<p><strong>Example</strong>: with the electric car's graph, <code>bellman_ford(graph, "S")</code> is <code>{'{'}"S": 0, "A": 2, "B": 6, "T": 4{'}'}</code>.</p>
</>}
initialCode={`def bellman_ford(graph, start):
    pass

graph = {
    "S": {"A": 3, "B": 6},
    "A": {"T": 2},
    "B": {"A": -4, "T": 5},
    "T": {},
}
print(bellman_ford(graph, "S"))`}
tests={(expect, code = expect.code) => {
const $model = `def bellman_ford(graph, start):
    dist = {start: 0}
    for _ in range(len(graph) - 1):
        for u in graph:
            if u in dist:
                for v, w in graph[u].items():
                    if v not in dist or dist[u] + w < dist[v]:
                        dist[v] = dist[u] + w
    return dist`
return {
[`The example`]: expect.function('bellman_ford').toBehaveLike($model, [[ELECTRIC, 'S'], ]),
[`Positive weights, undirected`]: expect.function('bellman_ford').toBehaveLike($model, [[WEIGHTED, 'A'], [WEIGHTED, 'F'], ]),
[`Negative edges, a cycle, and vertices out of reach`]: expect.function('bellman_ford').toBehaveLike($model, [[NEGATIVE, 'a'], [NEGATIVE, 'g'], [NEGATIVE, 'e'], ]),
}
}}
solution={{ code: `import math

def relax_all(graph, dist):
    improved = False
    for u in graph:
        if u not in dist:
            continue
        for v, weight in graph[u].items():
            if dist[u] + weight < dist.get(v, math.inf):
                dist[v] = dist[u] + weight
                improved = True
    return improved

def bellman_ford(graph, start):
    dist = {start: 0}
    for _ in range(len(graph) - 1):
        relax_all(graph, dist)
    return dist` }}
/>
)
}
export const HasNegativeCycle = () => {
return (
<PythonCode
skill={"algorithms/graphs/bellman-ford"}
prompt={<>
<p><strong>Bonus.</strong> Write <code>has_negative_cycle(graph, start)</code>, which tells whether a negative cycle can be reached from <code>start</code>. After {$tex`V - 1`} rounds, what would one more round do?</p>
</>}
initialCode={`def has_negative_cycle(graph, start):
    pass`}
tests={(expect, code = expect.code) => {
const $model = `def has_negative_cycle(graph, start):
    dist = {start: 0}
    for _ in range(len(graph) - 1):
        for u in graph:
            if u in dist:
                for v, w in graph[u].items():
                    if v not in dist or dist[u] + w < dist[v]:
                        dist[v] = dist[u] + w
    return any(dist[u] + w < dist[v] for u in dist for v, w in graph[u].items())`
return {
[`Without a negative cycle`]: expect.function('has_negative_cycle').toBehaveLike($model, [[ELECTRIC, 'S'], [NEGATIVE, 'a'], ]),
[`With a negative cycle`]: expect.function('has_negative_cycle').toBehaveLike($model, [[NEGATIVE_CYCLE, 'a'], [NEGATIVE_CYCLE, 'c'], ]),
[`A negative cycle out of reach`]: expect.function('has_negative_cycle').toBehaveLike($model, [[CYCLE_OUT_OF_REACH, 's'], [CYCLE_OUT_OF_REACH, 'x'], ]),
}
}}
solution={{ code: `import math

def relax_all(graph, dist):
    improved = False
    for u in graph:
        if u not in dist:
            continue
        for v, weight in graph[u].items():
            if dist[u] + weight < dist.get(v, math.inf):
                dist[v] = dist[u] + weight
                improved = True
    return improved

def has_negative_cycle(graph, start):
    dist = {start: 0}
    for _ in range(len(graph) - 1):
        relax_all(graph, dist)
    return relax_all(graph, dist)` }}
/>
)
}
