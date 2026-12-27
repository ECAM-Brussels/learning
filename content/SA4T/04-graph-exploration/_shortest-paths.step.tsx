// Generated from _shortest-paths.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { PythonCode } from '@learning/exercises/python/Code'
import { DIRECTED, GRAPH, GRID } from './_graphs'
export const Distances = () => {
return (
<PythonCode
skill={"algorithms/graphs/bfs"}
prompt={<>
<p>Write <code>distances(graph, start)</code>, which returns a dictionary of the distance, in number of edges, from <code>start</code> to every vertex it can reach.</p>
<p><strong>Example</strong>: with the graph of the slides, <code>distances(graph, "A")</code> is <code>{'{'}"A": 0, "B": 1, "C": 1, "D": 2, "E": 2, "F": 2, "G": 3{'}'}</code>.</p>
</>}
initialCode={`def distances(graph, start):
    pass`}
tests={(expect, code = expect.code) => {
const $model = `def distances(graph, start):
    dist = {start: 0}
    queue = [start]
    while queue:
        u = queue.pop(0)
        for v in graph[u]:
            if v not in dist:
                dist[v] = dist[u] + 1
                queue.append(v)
    return dist`
return {
[`The example`]: expect.function('distances').toBehaveLike($model, [[GRAPH, 'A'], ]),
[`From another vertex`]: expect.function('distances').toBehaveLike($model, [[GRAPH, 'G'], [GRID, 'C'], ]),
[`A directed graph, where some vertices are out of reach`]: expect.function('distances').toBehaveLike($model, [[DIRECTED, 'a'], [DIRECTED, 'c'], [DIRECTED, 'f'], ]),
}
}}
solution={{ code: `from collections import deque

def distances(graph, start):
    found = {start: 0}
    queue = deque([start])
    while queue:
        vertex = queue.popleft()
        for neighbour in graph.get(vertex, []):
            if neighbour not in found:
                found[neighbour] = found[vertex] + 1
                queue.append(neighbour)
    return found` }}
/>
)
}
export const ShortestPath = () => {
return (
<PythonCode
skill={"algorithms/graphs/bfs"}
prompt={<>
<p><strong>Bonus.</strong> Write <code>shortest_path(graph, start, end)</code>, which returns a shortest path from <code>start</code> to <code>end</code>, as the list of its vertices, or <code>None</code> if <code>end</code> can't be reached. Remember the vertex that discovered each vertex, its <strong>parent</strong>, then walk back from <code>end</code>.</p>
<p><strong>Example</strong>: with the graph of the slides, <code>shortest_path(graph, "A", "G")</code> is <code>["A", "B", "E", "G"]</code>. When there are several shortest paths, any of them is right.</p>
</>}
initialCode={`def shortest_path(graph, start, end):
    pass`}
tests={(expect, code = expect.code) => {
const $checker = `def check(shortest_path, graph, start, end):
    path = shortest_path(graph, start, end)
    dist, queue = {start: 0}, [start]
    for u in queue:
        for v in graph[u]:
            if v not in dist:
                dist[v] = dist[u] + 1
                queue.append(v)
    if end not in dist:
        return None if path is None else f"{end} can't be reached from {start}, but the path is {path}"
    if not path or path[0] != start or path[-1] != end:
        return f"{path} doesn't go from {start} to {end}"
    for u, v in zip(path, path[1:]):
        if v not in graph[u]:
            return f"{u} → {v} is not an edge"
    if len(path) - 1 != dist[end]:
        return f"{path} takes {len(path) - 1} edges, but {dist[end]} are enough"`
return {
[`\`shortest_path\` is defined`]: expect.function('shortest_path').toExist(),
[`The example`]: expect.function('shortest_path').toPass($checker, [[GRAPH, 'A', 'G'], ]),
[`Several shortest paths`]: expect.function('shortest_path').toPass($checker, [[GRID, 'A', 'F'], ]),
[`From a vertex to itself`]: expect.function('shortest_path').toPass($checker, [[GRAPH, 'D', 'D'], ]),
[`A directed graph`]: expect.function('shortest_path').toPass($checker, [[DIRECTED, 'g', 'f'], ]),
[`Out of reach`]: expect.function('shortest_path').toPass($checker, [[DIRECTED, 'c', 'b'], ]),
}
}}
solution={{ code: `from collections import deque

def shortest_path(graph, start, end):
    parent = {start: None}
    queue = deque([start])
    while queue:
        vertex = queue.popleft()
        for neighbour in graph.get(vertex, []):
            if neighbour not in parent:
                parent[neighbour] = vertex
                queue.append(neighbour)
    if end not in parent:
        return None
    path = [end]
    while parent[path[-1]] is not None:
        path.append(parent[path[-1]])
    return path[::-1]` }}
/>
)
}
