import { Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'
import { For, Show } from 'solid-js'

/**
 * Python that calls a `_check` on the given arguments,
 * written as JSON, which reads as Python for numbers, strings, lists and dictionaries.
 */
const check = (checker: string, ...values: unknown[]) =>
  `${checker}\n_check(${values.map((value) => JSON.stringify(value)).join(', ')})`

type Graph = Record<string, string[]>

/** The graph of the slides, drawn by distance from A, so that BFS's layers read from left to right. */
const GRAPH: Graph = {
  A: ['B', 'C'],
  B: ['A', 'D', 'E'],
  C: ['A', 'F'],
  D: ['B'],
  E: ['B', 'F', 'G'],
  F: ['C', 'E'],
  G: ['E'],
}

type Positions = Record<string, [number, number]>

const positions: Positions = {
  A: [80, 150],
  B: [230, 75],
  C: [230, 225],
  D: [380, 30],
  E: [380, 150],
  F: [380, 270],
  G: [530, 150],
}

const DIRECTED: Graph = {
  a: ['b', 'c'],
  b: ['d'],
  c: ['d', 'e'],
  d: ['f'],
  e: ['f'],
  f: [],
  g: ['a'],
}

const directedPositions: Positions = {
  g: [60, 150],
  a: [180, 150],
  b: [300, 70],
  c: [300, 230],
  d: [420, 70],
  e: [420, 230],
  f: [540, 150],
}

/**
 * What a figure shows of an exploration:
 * `started` vertices are in BFS's queue or on DFS's call stack (blue), `finished` ones are done (orange),
 * `tree` holds the edges that discovered a vertex, and `list` the queue or the stack, written below.
 */
type State = {
  started: string[]
  finished: string[]
  tree: string[][]
  list: string[]
  distances?: Record<string, number>
}

function bfsSteps(graph: Graph, start: string): State[] {
  const distances: Record<string, number> = { [start]: 0 }
  const queue = [start]
  const finished: string[] = []
  const tree: string[][] = []
  const snapshot = (): State => ({
    started: [...queue],
    finished: [...finished],
    tree: [...tree],
    list: [...queue],
    distances: { ...distances },
  })
  const steps = [snapshot()]
  while (queue.length) {
    const u = queue.shift()!
    finished.push(u)
    for (const v of graph[u]!) {
      if (!(v in distances)) {
        distances[v] = distances[u]! + 1
        tree.push([u, v])
        queue.push(v)
      }
    }
    steps.push(snapshot())
  }
  return steps
}

/** One step per call of `dfs`, as it starts, then one when every call has returned. */
function dfsSteps(graph: Graph, start: string): State[] {
  const stack: string[] = []
  const finished: string[] = []
  const tree: string[][] = []
  const steps: State[] = []
  const snapshot = () =>
    steps.push({ started: [...stack], finished: [...finished], tree: [...tree], list: [...stack] })
  const visit = (u: string) => {
    stack.push(u)
    snapshot()
    for (const v of graph[u]!) {
      if (!stack.includes(v) && !finished.includes(v)) {
        tree.push([u, v])
        visit(v)
      }
    }
    stack.pop()
    finished.push(u)
  }
  visit(start)
  snapshot()
  return steps
}

const bfs = bfsSteps(GRAPH, 'A')
const dfs = dfsSteps(GRAPH, 'A')

/**
 * A graph, the one of the slides by default, colored by `state`, with the queue or the call stack below it.
 * Directed, an edge is drawn as an arrow; undirected, each edge is in the lists of both its ends.
 */
function GraphFigure(props: {
  graph?: Graph
  positions?: Positions
  directed?: boolean
  state?: State
  listLabel?: string
}) {
  const graph = () => props.graph ?? GRAPH
  const at = (vertex: string) => (props.positions ?? positions)[vertex]!
  const edges = () =>
    Object.entries(graph()).flatMap(([u, vs]) =>
      vs.filter((v) => props.directed || u < v).map((v) => [u, v] as const),
    )
  /** The edge from u to v, stopped short of v's circle so that its arrowhead shows. */
  const line = (u: string, v: string) => {
    const [x1, y1] = at(u)
    const [x2, y2] = at(v)
    const cut = props.directed ? 25 / Math.hypot(x2 - x1, y2 - y1) : 0
    return { x1, y1, x2: x2 - (x2 - x1) * cut, y2: y2 - (y2 - y1) * cut }
  }
  // Drawn as a path rather than a <marker>: markers are found by id across the page,
  // and the first figure to define one is often on a hidden slide, where it doesn't render.
  const arrowhead = (u: string, v: string) => {
    const { x1, y1, x2, y2 } = line(u, v)
    const length = Math.hypot(x2 - x1, y2 - y1)
    const [dx, dy] = [(x2 - x1) / length, (y2 - y1) / length]
    const [bx, by] = [x2 - dx * 14, y2 - dy * 14]
    return `M${x2} ${y2} L${bx - dy * 7} ${by + dx * 7} L${bx + dy * 7} ${by - dx * 7} Z`
  }
  const color = (vertex: string) =>
    props.state?.finished.includes(vertex)
      ? 'finished'
      : props.state?.started.includes(vertex)
        ? 'started'
        : 'new'
  const fills = { new: '#f1f5f9', started: '#bfdbfe', finished: '#eb811b' }
  const strokes = { new: '#475569', started: '#2563eb', finished: '#475569' }
  const inTree = (u: string, v: string) =>
    props.state?.tree.some(([a, b]) => (a === u && b === v) || (a === v && b === u)) ?? false
  const height = () => (props.state ? 380 : 300)
  return (
    <svg viewBox={`20 0 580 ${height()}`} class="mx-auto" style={{ height: `${height() / 13}rem` }}>
      <For each={edges()}>
        {([u, v]) => (
          <>
            <line
              {...line(u, v)}
              stroke={inTree(u, v) ? '#eb811b' : props.directed ? '#475569' : '#94a3b8'}
              stroke-width={inTree(u, v) ? 5 : 2}
            />
            <Show when={props.directed}>
              <path d={arrowhead(u, v)} fill="#475569" />
            </Show>
          </>
        )}
      </For>
      <For each={Object.keys(graph())}>
        {(vertex) => {
          const [x, y] = at(vertex)
          return (
            <g>
              <circle
                cx={x}
                cy={y}
                r="24"
                fill={fills[color(vertex)]}
                stroke={strokes[color(vertex)]}
                stroke-width="2"
              />
              <text
                x={x}
                y={y + 9}
                text-anchor="middle"
                font-size="26"
                fill={color(vertex) === 'finished' ? 'white' : '#1e293b'}
              >
                {vertex}
              </text>
              <Show when={props.state?.distances?.[vertex] !== undefined}>
                <text x={x + 26} y={y - 20} font-size="20" fill="#2563eb">
                  {props.state?.distances?.[vertex]}
                </text>
              </Show>
            </g>
          )
        }}
      </For>
      <Show when={props.state}>
        <>
          <text x="30" y="352" font-size="22" fill="#64748b">
            {props.listLabel}
          </text>
          <For each={props.state?.list ?? []}>
            {(vertex, i) => (
              <g>
                <rect
                  x={170 + i() * 50}
                  y="322"
                  width="42"
                  height="42"
                  rx="6"
                  fill="#bfdbfe"
                  stroke="#2563eb"
                />
                <text x={191 + i() * 50} y="352" text-anchor="middle" font-size="22" fill="#1e293b">
                  {vertex}
                </text>
              </g>
            )}
          </For>
        </>
      </Show>
    </svg>
  )
}

export const Graph = () => <GraphFigure />

export const DirectedGraph = () => (
  <GraphFigure graph={DIRECTED} positions={directedPositions} directed />
)

/** BFS from A, after `step` vertices are taken out of the queue. */
export const BfsFigure = (props: { step: number }) => (
  <GraphFigure state={bfs[props.step]} listLabel="Queue:" />
)

/** DFS from A, as its `step`-th call starts, counted from 0; the last step is after every call. */
export const DfsFigure = (props: { step: number }) => (
  <GraphFigure state={dfs[props.step]} listLabel="Calls:" />
)

const GRID = {
  A: ['B', 'D'],
  B: ['A', 'C', 'E'],
  C: ['B', 'F'],
  D: ['A', 'E'],
  E: ['B', 'D', 'F'],
  F: ['C', 'E'],
}

// Components rather than elements: an element is a single DOM node, which would move from use to use.
const GridCode = () => (
  <pre class="text-sm">{`graph = {
    "A": ["B", "D"],
    "B": ["A", "C", "E"],
    "C": ["B", "F"],
    "D": ["A", "E"],
    "E": ["B", "D", "F"],
    "F": ["C", "E"],
}`}</pre>
)

const orders = {
  A: 'A B D C E F',
  B: 'A B C F E D',
  C: 'A B C D E F',
  D: 'A D E B C F',
}

/** The orders of BFS and DFS on a 2 × 3 grid, neighbours taken in the order of the lists. */
export const ByHand = () => (
  <Sequence id="graphs-by-hand">
    <MultipleChoice
      prompt={
        <>
          <GridCode />
          <p>
            In which order does <code>bfs(graph, "A")</code> print the vertices?
          </p>
        </>
      }
      choices={orders}
      answer={'A'}
    />
    <MultipleChoice
      prompt={
        <>
          <GridCode />
          <p>
            In which order does <code>dfs(graph, "A", set())</code> print the vertices?
          </p>
        </>
      }
      choices={orders}
      answer={'B'}
    />
  </Sequence>
)

/** Why BFS and DFS take O(V + E), and what an adjacency matrix would cost. */
export const Complexity = () => (
  <Sequence id="graphs-complexity">
    <MultipleChoice
      prompt={
        <p>
          In <code>bfs</code>, how many times can a vertex be added to the queue?
        </p>
      }
      choices={{
        A: 'At most once',
        B: 'Once per neighbour',
        C: 'Once per vertex of the graph',
        D: 'As many times as it is taken out',
      }}
      answer={'A'}
    />
    <MultipleChoice
      prompt={
        <p>
          On an undirected graph with {tex`V`} vertices and {tex`E`} edges, reachable from{' '}
          <code>start</code>, how many times does the body of <code>for v in graph[u]</code> run in
          all, over the whole of <code>bfs</code>?
        </p>
      }
      choices={{ A: tex`E`, B: tex`2E`, C: tex`V \cdot E`, D: tex`V^2` }}
      answer={'B'}
    />
    <MultipleChoice
      prompt={
        <p>
          A graph can also be stored as an <strong>adjacency matrix</strong>, a {tex`V \times V`}{' '}
          table where <code>matrix[u][v]</code> tells whether there is an edge from {tex`u`} to{' '}
          {tex`v`}. Finding the neighbours of a vertex then goes through its row. How does{' '}
          <code>bfs</code> grow then?
        </p>
      }
      choices={{
        A: tex`O(V + E)`,
        B: tex`O(V \log V)`,
        C: tex`O(V^2)`,
        D: tex`O(V^2 \cdot E)`,
      }}
      answer={'C'}
    />
  </Sequence>
)

const DISTANCES_MODEL = dedent /* python */ `
  def distances(graph, start):
      dist = {start: 0}
      queue = [start]
      while queue:
          u = queue.pop(0)
          for v in graph[u]:
              if v not in dist:
                  dist[v] = dist[u] + 1
                  queue.append(v)
      return dist
`

const PATH_CHECK = dedent /* python */ `
  def _check(graph, start, end):
      path = shortest_path(graph, start, end)
      dist, queue = {start: 0}, [start]
      for u in queue:
          for v in graph[u]:
              if v not in dist:
                  dist[v] = dist[u] + 1
                  queue.append(v)
      if end not in dist:
          return "ok" if path is None else f"{end} can't be reached from {start}, but the path is {path}"
      if not path or path[0] != start or path[-1] != end:
          return f"{path} doesn't go from {start} to {end}"
      for u, v in zip(path, path[1:]):
          if v not in graph[u]:
              return f"{u} → {v} is not an edge"
      if len(path) - 1 != dist[end]:
          return f"{path} takes {len(path) - 1} edges, but {dist[end]} are enough"
      return "ok"
`

/** BFS's distances, their complexity, why not DFS, then the paths themselves with parent pointers. */
export const ShortestPaths = () => (
  <Sequence id="graphs-shortest-paths">
    <PythonCode
      prompt={
        <>
          <p>
            Write <code>distances(graph, start)</code>, which returns a dictionary of the distance,
            in number of edges, from <code>start</code> to every vertex it can reach.
          </p>
          <p>
            <strong>Example</strong>: with the graph of the slides,{' '}
            <code>distances(graph, "A")</code> is{' '}
            <code>
              {'{'}"A": 0, "B": 1, "C": 1, "D": 2, "E": 2, "F": 2, "G": 3{'}'}
            </code>
            .
          </p>
        </>
      }
      initialCode={dedent /* python */ `
        def distances(graph, start):
            pass
      `}
      tests={(expect) => ({
        'The example': expect.function('distances').toBehaveLike(DISTANCES_MODEL, [[GRAPH, 'A']]),
        'From another vertex': expect.function('distances').toBehaveLike(DISTANCES_MODEL, [
          [GRAPH, 'G'],
          [GRID, 'C'],
        ]),
        'A directed graph, where some vertices are out of reach': expect
          .function('distances')
          .toBehaveLike(DISTANCES_MODEL, [
            [DIRECTED, 'a'],
            [DIRECTED, 'c'],
            [DIRECTED, 'f'],
          ]),
      })}
    />
    <MultipleChoice
      prompt={
        <p>
          How does the running time of <code>distances</code> grow, with {tex`V`} vertices and{' '}
          {tex`E`} edges?
        </p>
      }
      choices={{
        A: tex`O(V)`,
        B: tex`O(V + E)`,
        C: tex`O(V \cdot E)`,
        D: tex`O(V^2)`,
      }}
      answer={'B'}
    />
    <MultipleChoice
      prompt={
        <p>
          Why would a DFS, giving each vertex the distance of the vertex that discovered it plus 1,
          not give the distances?
        </p>
      }
      choices={{
        A: 'It does give them, in another order',
        B: 'It can reach a vertex by a long path before a short one, and never comes back to it',
        C: 'It misses the vertices out of reach of the start',
        D: 'It visits some vertices twice',
      }}
      answer={'B'}
    />
    <PythonCode
      prompt={
        <>
          <p>
            <strong>Bonus.</strong> Write <code>shortest_path(graph, start, end)</code>, which
            returns a shortest path from <code>start</code> to <code>end</code>, as the list of its
            vertices, or <code>None</code> if <code>end</code> can't be reached. Remember the vertex
            that discovered each vertex, its <strong>parent</strong>, then walk back from{' '}
            <code>end</code>.
          </p>
          <p>
            <strong>Example</strong>: with the graph of the slides,{' '}
            <code>shortest_path(graph, "A", "G")</code> is <code>["A", "B", "E", "G"]</code>. When
            there are several shortest paths, any of them is right.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
        def shortest_path(graph, start, end):
            pass
      `}
      tests={(expect) => ({
        'shortest_path is defined': expect.function('shortest_path').toExist(),
        'The example': expect.with(check(PATH_CHECK, GRAPH, 'A', 'G')).toEqual("'ok'"),
        'Several shortest paths': expect.with(check(PATH_CHECK, GRID, 'A', 'F')).toEqual("'ok'"),
        'From a vertex to itself': expect.with(check(PATH_CHECK, GRAPH, 'D', 'D')).toEqual("'ok'"),
        'A directed graph': expect.with(check(PATH_CHECK, DIRECTED, 'g', 'f')).toEqual("'ok'"),
        'Out of reach': expect.with(check(PATH_CHECK, DIRECTED, 'c', 'b')).toEqual("'ok'"),
      })}
    />
    <MultipleChoice
      prompt={
        <p>
          Once the parents are known, how long does walking back from <code>end</code> take, with a
          path of {tex`k`} edges?
        </p>
      }
      choices={{
        A: tex`O(1)`,
        B: tex`O(k)`,
        C: tex`O(V + E)`,
        D: tex`O(k^2)`,
      }}
      answer={'B'}
    />
  </Sequence>
)

/** The grid of the slides and of the exercise, 0 for an empty cell. */
const PUZZLE = [
  [5, 3, 0, 0, 7, 0, 0, 0, 0],
  [6, 0, 0, 1, 9, 5, 0, 0, 0],
  [0, 9, 8, 0, 0, 0, 0, 6, 0],
  [8, 0, 0, 0, 6, 0, 0, 0, 3],
  [4, 0, 0, 8, 0, 3, 0, 0, 1],
  [7, 0, 0, 0, 2, 0, 0, 0, 6],
  [0, 6, 0, 0, 0, 0, 2, 8, 0],
  [0, 0, 0, 4, 1, 9, 0, 0, 5],
  [0, 0, 0, 0, 8, 0, 0, 7, 9],
]

/** A solved grid where the top left cell has been emptied and its neighbour changed, so no digit fits there. */
const NO_SOLUTION = [
  [0, 5, 4, 6, 7, 8, 9, 1, 2],
  [6, 7, 2, 1, 9, 5, 3, 4, 8],
  [1, 9, 8, 3, 4, 2, 5, 6, 7],
  [8, 5, 9, 7, 6, 1, 4, 2, 3],
  [4, 2, 6, 8, 5, 3, 7, 9, 1],
  [7, 1, 3, 9, 2, 4, 8, 5, 6],
  [9, 6, 1, 5, 3, 7, 2, 8, 4],
  [2, 8, 7, 4, 1, 9, 6, 3, 5],
  [3, 4, 5, 2, 8, 6, 1, 7, 9],
]

export function SudokuFigure() {
  return (
    <div class="mx-auto grid w-fit grid-cols-9 border-2 border-slate-700 text-2xl">
      <For each={PUZZLE.flatMap((row, r) => row.map((digit, c) => ({ digit, r, c })))}>
        {(cell) => (
          <div
            class={[
              'flex h-11 w-11 items-center justify-center border-slate-300',
              cell.c % 3 === 2 && cell.c < 8 ? 'border-r-2 border-r-slate-700' : 'border-r',
              cell.r % 3 === 2 && cell.r < 8 ? 'border-b-2 border-b-slate-700' : 'border-b',
            ]}
          >
            {cell.digit || ''}
          </div>
        )}
      </For>
    </div>
  )
}

const ALLOWED_MODEL = dedent /* python */ `
  def allowed(grid, r, c, d):
      if d in grid[r] or d in [grid[i][c] for i in range(9)]:
          return False
      r0, c0 = r - r % 3, c - c % 3
      return all(grid[i][j] != d for i in range(r0, r0 + 3) for j in range(c0, c0 + 3))
`

const SUDOKU_CHECK = dedent /* python */ `
  def _check(grid):
      given = [row[:] for row in grid]
      result = solve(grid)
      if result is not True:
          return f"solve returns {result!r} rather than True"
      for r in range(9):
          for c in range(9):
              if given[r][c] and grid[r][c] != given[r][c]:
                  return f"the given digit at row {r}, column {c} has changed"
      boxes = [[grid[r][c] for r in range(r0, r0 + 3) for c in range(c0, c0 + 3)]
               for r0 in (0, 3, 6) for c0 in (0, 3, 6)]
      for group in grid + [list(column) for column in zip(*grid)] + boxes:
          if sorted(group) != list(range(1, 10)):
              return f"the grid is not solved: {grid}"
      return "ok"
`

const NO_SOLUTION_CHECK = dedent /* python */ `
  def _check(grid):
      result = solve(grid)
      return "ok" if result is False else f"solve returns {result!r} rather than False"
`

/** Which exploration, the rule, the solver, then its complexity and depth. */
export const Sudoku = () => (
  <Sequence id="graphs-sudoku">
    <MultipleChoice
      prompt={
        <p>
          The vertices of the graph are the grids, partly filled, and an edge goes from a grid to
          each grid with one more digit, allowed by the rules. The solved grids are those without
          empty cells. Which exploration should look for them?
        </p>
      }
      choices={{
        A: 'BFS, since it finds the closest solved grid',
        B: 'DFS, since every solved grid lies at the same depth, and it only remembers the grids on its way',
        C: 'BFS, since DFS could loop forever',
        D: 'Either, they both keep about as many grids in memory',
      }}
      answer={'B'}
    />
    <PythonCode
      prompt={
        <>
          <p>
            A grid is a list of 9 rows, each a list of 9 digits, 0 for an empty cell. Write{' '}
            <code>allowed(grid, r, c, d)</code>, which tells whether the digit <code>d</code> can go
            in the empty cell of row <code>r</code> and column <code>c</code>: it is neither in the
            row, nor in the column, nor in the 3 × 3 box of the cell.
          </p>
          <p>
            <strong>Example</strong>: with the grid of the slides,{' '}
            <code>allowed(grid, 0, 2, 1)</code> is <code>True</code>, and{' '}
            <code>allowed(grid, 0, 2, 9)</code> is <code>False</code>, since 9 is in the box.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
        def allowed(grid, r, c, d):
            pass
      `}
      tests={(expect) => ({
        'The examples': expect.function('allowed').toBehaveLike(ALLOWED_MODEL, [
          [PUZZLE, 0, 2, 1],
          [PUZZLE, 0, 2, 9],
        ]),
        'Already in the row': expect
          .function('allowed')
          .toBehaveLike(ALLOWED_MODEL, [[PUZZLE, 4, 1, 3]]),
        'Already in the column': expect
          .function('allowed')
          .toBehaveLike(ALLOWED_MODEL, [[PUZZLE, 8, 0, 4]]),
        'Already in the box': expect
          .function('allowed')
          .toBehaveLike(ALLOWED_MODEL, [[PUZZLE, 7, 7, 2]]),
        'Allowed elsewhere': expect.function('allowed').toBehaveLike(ALLOWED_MODEL, [
          [PUZZLE, 8, 0, 1],
          [PUZZLE, 4, 4, 5],
          [PUZZLE, 2, 0, 1],
        ]),
      })}
    />
    <PythonCode
      prompt={
        <>
          <p>
            Write <code>solve(grid)</code>, which fills <code>grid</code> by DFS and returns{' '}
            <code>True</code>, or returns <code>False</code> if it has no solution. Find the first
            empty cell, try each allowed digit there and solve the rest; if no digit leads to a
            solution, empty the cell again and return <code>False</code>.
          </p>
          <p>
            <strong>Example</strong>: <code>solve(grid)</code> fills the grid of the slides, whose
            first row becomes <code>[5, 3, 4, 6, 7, 8, 9, 1, 2]</code>.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
        def allowed(grid, r, c, d):
            pass

        def solve(grid):
            pass
      `}
      tests={(expect) => ({
        'solve calls itself': expect.code.toCall('solve'),
        'The grid of the slides': expect.with(check(SUDOKU_CHECK, PUZZLE)).toEqual("'ok'"),
        'An empty grid': expect
          .with(
            check(
              SUDOKU_CHECK,
              Array.from({ length: 9 }, () => Array(9).fill(0)),
            ),
          )
          .toEqual("'ok'"),
        'A grid with no solution': expect
          .with(check(NO_SOLUTION_CHECK, NO_SOLUTION))
          .toEqual("'ok'"),
      })}
    />
    <MultipleChoice
      prompt={
        <p>
          With {tex`k`} empty cells, how many grids can <code>solve</code> try, in the worst case?
        </p>
      }
      choices={{
        A: tex`O(k)`,
        B: tex`O(9k)`,
        C: tex`O(k^9)`,
        D: tex`O(9^k)`,
      }}
      answer={'D'}
    />
    <MultipleChoice
      prompt={
        <p>
          Python stops a recursion deeper than about 1000 calls. How deep can the calls of{' '}
          <code>solve</code> go?
        </p>
      }
      choices={{
        A: 'As deep as the number of empty cells, at most 81',
        B: 'As deep as the number of grids tried',
        C: '9 calls, one per digit',
        D: 'Without limit, if no solution exists',
      }}
      answer={'A'}
    />
  </Sequence>
)

const LADDERS = [
  [3, 22],
  [5, 8],
  [11, 26],
  [20, 29],
]
const SNAKES = [
  [17, 4],
  [19, 7],
  [21, 9],
  [27, 1],
]

/** The centre of a square, numbered from the bottom left, each row the other way round from the last. */
function square(s: number): [number, number] {
  const row = Math.floor((s - 1) / 6)
  const column = row % 2 === 0 ? (s - 1) % 6 : 5 - ((s - 1) % 6)
  return [column * 90 + 45, (4 - row) * 90 + 45]
}

/** Two rails from a square to another, with rungs every 22 pixels or so. */
function ladder(from: number, to: number) {
  const [x1, y1] = square(from)
  const [x2, y2] = square(to)
  const length = Math.hypot(x2 - x1, y2 - y1)
  const [nx, ny] = [((y1 - y2) / length) * 10, ((x2 - x1) / length) * 10]
  const rungs = Array.from(
    { length: Math.floor(length / 22) },
    (_, i) => (i + 0.5) / Math.floor(length / 22),
  )
  return [
    `M${x1 + nx} ${y1 + ny} L${x2 + nx} ${y2 + ny}`,
    `M${x1 - nx} ${y1 - ny} L${x2 - nx} ${y2 - ny}`,
    ...rungs.map((t) => {
      const [x, y] = [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]
      return `M${x + nx} ${y + ny} L${x - nx} ${y - ny}`
    }),
  ].join(' ')
}

/** A wavy line from the head of a snake to its tail. */
function snake(head: number, tail: number) {
  const [x1, y1] = square(head)
  const [x2, y2] = square(tail)
  const length = Math.hypot(x2 - x1, y2 - y1)
  const [nx, ny] = [(y1 - y2) / length, (x2 - x1) / length]
  const points = Array.from({ length: 41 }, (_, i) => {
    const t = i / 40
    const wave = 14 * Math.sin(t * Math.PI * Math.max(2, Math.round(length / 60)))
    return `${x1 + (x2 - x1) * t + nx * wave} ${y1 + (y2 - y1) * t + ny * wave}`
  })
  return `M${points.join(' L')}`
}

/** The board of the exercise: 30 squares, its ladders in green and its snakes in red, their heads round. */
export function SnakesAndLaddersBoard() {
  return (
    <svg viewBox="-4 -4 548 458" class="mx-auto h-150">
      <For each={Array.from({ length: 30 }, (_, i) => i + 1)}>
        {(s) => {
          const [x, y] = square(s)
          return (
            <g>
              <rect
                x={x - 45}
                y={y - 45}
                width="90"
                height="90"
                fill={((x + y - 90) / 90) % 2 ? '#e2e8f0' : '#f8fafc'}
                stroke="#94a3b8"
              />
              <text x={x - 38} y={y - 22} font-size="22" fill="#475569">
                {s}
              </text>
            </g>
          )
        }}
      </For>
      <For each={LADDERS}>
        {([from, to]) => (
          <path d={ladder(from!, to!)} stroke="#15803d" stroke-width="5" stroke-linecap="round" />
        )}
      </For>
      <For each={SNAKES}>
        {([head, tail]) => (
          <g>
            <path
              d={snake(head!, tail!)}
              fill="none"
              stroke="#dc2626"
              stroke-width="8"
              stroke-linecap="round"
              stroke-opacity="0.85"
            />
            <circle cx={square(head!)[0]} cy={square(head!)[1]} r="12" fill="#dc2626" />
          </g>
        )}
      </For>
    </svg>
  )
}

const THROWS_MODEL = dedent /* python */ `
  def min_throws(n, jumps):
      throws = {1: 0}
      queue = [1]
      while queue:
          s = queue.pop(0)
          for t in range(s + 1, min(s + 6, n) + 1):
              t = jumps.get(t, t)
              if t not in throws:
                  throws[t] = throws[s] + 1
                  queue.append(t)
      return throws.get(n)
`

// Dictionaries with integer keys are written as Python: JSON would turn the keys into strings.
const BOARD = '30, {3: 22, 5: 8, 11: 26, 20: 29, 17: 4, 19: 7, 21: 9, 27: 1}'

/** The graph, the number of throws, its complexity, then why the furthest square isn't the best. */
export const SnakesAndLadders = () => (
  <Sequence id="graphs-snakes-and-ladders">
    <MultipleChoice
      prompt={
        <p>
          On a board of {tex`n`} squares, a throw of a die moves a token from 1 to 6 squares
          forward, then up a ladder or down a snake if it lands at its foot or on its head. As a
          graph, with the squares as vertices and an edge for each throw, how many edges are there,
          at most?
        </p>
      }
      choices={{ A: tex`n`, B: tex`6n`, C: tex`n^2`, D: tex`6^n` }}
      answer={'B'}
    />
    <PythonCode
      prompt={
        <>
          <p>
            The squares are numbered from 1 to <code>n</code>, and <code>jumps</code> sends the foot
            of each ladder to its top, and the head of each snake to its tail. The token starts on
            square 1, and a throw that would take it past <code>n</code> is not allowed. Write{' '}
            <code>min_throws(n, jumps)</code>, the fewest throws that take the token to square{' '}
            <code>n</code>, if we could choose the number on the die, or <code>None</code> if it
            can't get there.
          </p>
          <p>
            <strong>Example</strong>: <code>min_throws({BOARD})</code> is 3: up the ladder from 3 to
            22, then to 28 and 30.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
        def min_throws(n, jumps):
            pass
      `}
      tests={(expect) => ({
        'The example': expect.function('min_throws').toBehaveLike(THROWS_MODEL, [BOARD]),
        'No snakes nor ladders': expect
          .function('min_throws')
          .toBehaveLike(THROWS_MODEL, ['100, {}', '7, {}', '1, {}']),
        'A larger board': expect
          .function('min_throws')
          .toBehaveLike(THROWS_MODEL, [
            '100, {2: 38, 4: 14, 9: 31, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 80: 99, 16: 6, 47: 26, 49: 11, 56: 53, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 78}',
          ]),
        'Six snakes in a row': expect
          .function('min_throws')
          .toBehaveLike(THROWS_MODEL, ['20, {i: 1 for i in range(8, 14)}']),
      })}
    />
    <MultipleChoice
      prompt={
        <p>
          How does the running time of <code>min_throws</code> grow with the number {tex`n`} of
          squares?
        </p>
      }
      choices={{
        A: tex`O(\log n)`,
        B: tex`O(n)`,
        C: tex`O(n^2)`,
        D: tex`O(6^n)`,
      }}
      answer={'B'}
    />
    <MultipleChoice
      prompt={
        <p>
          A player who chooses the number on the die always takes the one that leads furthest, after
          the snake or the ladder. Does that give the fewest throws?
        </p>
      }
      choices={{
        A: 'Yes, going further can only help',
        B: 'Yes, but only without snakes',
        C: 'No, a nearer square can be the foot of a ladder on the next throw',
        D: 'No, it can loop forever',
      }}
      answer={'C'}
    />
  </Sequence>
)

const CLOTHES = {
  underwear: ['trousers', 'shoes'],
  trousers: ['belt', 'shoes'],
  belt: ['jacket'],
  shirt: ['belt', 'tie'],
  tie: ['jacket'],
  jacket: [],
  socks: ['shoes'],
  shoes: [],
  watch: [],
}

const ClothesCode = () => (
  <pre class="text-sm">{`clothes = {
    "underwear": ["trousers", "shoes"],
    "trousers": ["belt", "shoes"],
    "belt": ["jacket"],
    "shirt": ["belt", "tie"],
    "tie": ["jacket"],
    "jacket": [],
    "socks": ["shoes"],
    "shoes": [],
    "watch": [],
}`}</pre>
)

const TOPOLOGICAL_CHECK = dedent /* python */ `
  def _check(graph):
      order = topological_sort(graph)
      if sorted(order) != sorted(graph):
          return f"{order} doesn't hold every vertex exactly once"
      position = {u: i for i, u in enumerate(order)}
      for u in graph:
          for v in graph[u]:
              if position[u] > position[v]:
                  return f"{v} comes before {u}, despite the edge {u} → {v}"
      return "ok"
`

/** An order by hand, why reversing the finishing order works, the code, then its complexity and cycles. */
export const TopologicalSort = () => (
  <Sequence id="graphs-topological-sort">
    <MultipleChoice
      prompt={
        <>
          <p>An edge from a piece of clothing to another means that it must be put on first:</p>
          <ClothesCode />
          <p>Which order works?</p>
        </>
      }
      choices={{
        A: 'socks, shoes, underwear, trousers, shirt, belt, tie, jacket, watch',
        B: 'shirt, tie, underwear, trousers, belt, jacket, socks, shoes, watch',
        C: 'underwear, trousers, belt, jacket, shirt, tie, socks, shoes, watch',
        D: 'watch, underwear, shirt, trousers, tie, jacket, belt, socks, shoes',
      }}
      answer={'B'}
    />
    <MultipleChoice
      prompt={
        <p>
          In a graph without cycles, when the DFS call on a vertex {tex`u`} finishes, which vertices
          have already finished?
        </p>
      }
      choices={{
        A: 'Only the neighbours of u',
        B: 'Every vertex that can be reached from u',
        C: 'Every vertex from which u can be reached',
        D: 'Every vertex discovered before u',
      }}
      answer={'B'}
    />
    <PythonCode
      prompt={
        <>
          <p>
            A <strong>topological sort</strong> of a directed graph without cycles lists its
            vertices so that every edge goes from a vertex to a later one. Since every vertex
            finishes after those it leads to, the vertices sorted by decreasing finishing time are
            one. Write <code>topological_sort(graph)</code>, which returns such a list: start a DFS
            from every vertex not yet seen, add each vertex to a list when its call finishes, and
            reverse the list.
          </p>
          <p>
            <strong>Example</strong>: <code>topological_sort(clothes)</code> can return{' '}
            <code>
              ["watch", "socks", "shirt", "tie", "underwear", "trousers", "shoes", "belt", "jacket"]
            </code>
            : any order that works is right.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
        def topological_sort(graph):
            pass
      `}
      tests={(expect) => ({
        'topological_sort is defined': expect.function('topological_sort').toExist(),
        'The example': expect.with(check(TOPOLOGICAL_CHECK, CLOTHES)).toEqual("'ok'"),
        'An empty graph': expect.with(check(TOPOLOGICAL_CHECK, {})).toEqual("'ok'"),
        'The first vertex is not the start': expect
          .with(check(TOPOLOGICAL_CHECK, { a: [], b: ['a'], c: ['b'] }))
          .toEqual("'ok'"),
        'Several paths to the same vertex': expect
          .with(check(TOPOLOGICAL_CHECK, DIRECTED))
          .toEqual("'ok'"),
      })}
    />
    <MultipleChoice
      prompt={
        <p>
          How does the running time of <code>topological_sort</code> grow, with {tex`V`} vertices
          and {tex`E`} edges?
        </p>
      }
      choices={{
        A: tex`O(V + E)`,
        B: tex`O(V \log V)`,
        C: tex`O(V \cdot E)`,
        D: tex`O(V^2)`,
      }}
      answer={'A'}
    />
    <MultipleChoice
      prompt={
        <p>
          What does <code>topological_sort</code> return on a graph with a cycle, such as{' '}
          <code>{'{"a": ["b"], "b": ["a"]}'}</code>?
        </p>
      }
      choices={{
        A: 'It loops forever',
        B: 'An error',
        C: 'A list where some edge goes backwards, since no order works',
        D: 'A list where every edge goes forward',
      }}
      answer={'C'}
    />
  </Sequence>
)

const CYCLE_MODEL = dedent /* python */ `
  def has_cycle(graph):
      state = {}
      def visit(u):
          state[u] = "in progress"
          for v in graph[u]:
              if state.get(v) == "in progress" or (v not in state and visit(v)):
                  return True
          state[u] = "done"
          return False
      return any(u not in state and visit(u) for u in graph)
`

/** Which edges close a cycle, the code, its complexity, then undirected graphs. */
export const Cycles = () => (
  <Sequence id="graphs-cycles">
    <MultipleChoice
      prompt={
        <p>
          During a DFS of a directed graph, an edge {tex`u \to v`} leads to a vertex {tex`v`}{' '}
          already discovered. When does it close a cycle?
        </p>
      }
      choices={{
        A: 'Always',
        B: 'When v has finished',
        C: "When v is in progress: its call hasn't finished",
        D: 'When v was discovered first of all',
      }}
      answer={'C'}
    />
    <PythonCode
      prompt={
        <>
          <p>
            Write <code>has_cycle(graph)</code>, which tells whether the directed graph{' '}
            <code>graph</code> has a cycle. Keep the state of each vertex, new, in progress or done,
            and start a DFS from every new vertex.
          </p>
          <p>
            <strong>Example</strong>:{' '}
            <code>has_cycle({'{"a": ["b"], "b": ["c"], "c": ["a"]}'})</code> is <code>True</code>,
            but <code>has_cycle({'{"a": ["b", "c"], "b": ["d"], "c": ["d"], "d": []}'})</code> is{' '}
            <code>False</code>: d is reached twice, but by no cycle.
          </p>
        </>
      }
      initialCode={dedent /* python */ `
        def has_cycle(graph):
            pass
      `}
      tests={(expect) => ({
        'The examples': expect
          .function('has_cycle')
          .toBehaveLike(CYCLE_MODEL, [
            [{ a: ['b'], b: ['c'], c: ['a'] }],
            [{ a: ['b', 'c'], b: ['d'], c: ['d'], d: [] }],
          ]),
        'An edge to itself': expect
          .function('has_cycle')
          .toBehaveLike(CYCLE_MODEL, [[{ a: ['a'] }]]),
        'The cycle is far from the first vertex': expect
          .function('has_cycle')
          .toBehaveLike(CYCLE_MODEL, [[{ a: [], b: ['c'], c: ['d'], d: ['e'], e: ['c'] }]]),
        'No cycles': expect
          .function('has_cycle')
          .toBehaveLike(CYCLE_MODEL, [[CLOTHES], [DIRECTED], [{}]]),
      })}
    />
    <MultipleChoice
      prompt={
        <p>
          How does the running time of <code>has_cycle</code> grow, with {tex`V`} vertices and{' '}
          {tex`E`} edges?
        </p>
      }
      choices={{
        A: tex`O(V + E)`,
        B: tex`O(V \log V)`,
        C: tex`O(V \cdot E)`,
        D: tex`O(V^2)`,
      }}
      answer={'A'}
    />
    <MultipleChoice
      prompt={
        <p>
          In an undirected graph, stored with each edge in the lists of both its ends,{' '}
          <code>has_cycle</code> answers <code>True</code> as soon as there is an edge. Why, and how
          should it be fixed?
        </p>
      }
      choices={{
        A: 'u → v → u looks like a cycle: ignore the edge back to the vertex that discovered u',
        B: 'Undirected graphs always have cycles: nothing to fix',
        C: 'The vertices are visited twice: use a set rather than a dictionary',
        D: 'The DFS starts from every vertex: start from a single one',
      }}
      answer={'A'}
    />
  </Sequence>
)
