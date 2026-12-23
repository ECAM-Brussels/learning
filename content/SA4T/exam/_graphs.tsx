import { Sequence } from '@learning/core'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'

const IS_BIPARTITE = dedent /* python */ `
  from collections import deque

  def is_bipartite(graph):
      colour = {}
      for start in graph:
          if start in colour:
              continue
          colour[start] = 0
          queue = deque([start])
          while queue:
              u = queue.popleft()
              for v in graph[u]:
                  if v not in colour:
                      colour[v] = 1 - colour[u]
                      queue.append(v)
                  elif colour[v] == colour[u]:
                      return False
      return True
`

const MAZE = dedent /* python */ `
  from collections import deque

  def maze(grid):
      n, m = len(grid), len(grid[0])
      if grid[0][0] == "#":
          return -1
      dist = {(0, 0): 0}
      queue = deque([(0, 0)])
      while queue:
          i, j = queue.popleft()
          if (i, j) == (n - 1, m - 1):
              return dist[i, j]
          for a, b in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)):
              if 0 <= a < n and 0 <= b < m and grid[a][b] == "." and (a, b) not in dist:
                  dist[a, b] = dist[i, j] + 1
                  queue.append((a, b))
      return -1
`

const DELAY = dedent /* python */ `
  from heapq import heappop, heappush

  def delay(graph, start):
      dist = {start: 0}
      heap = [(0, start)]
      while heap:
          d, u = heappop(heap)
          if d > dist[u]:
              continue
          for v, w in graph[u].items():
              if v not in dist or d + w < dist[v]:
                  dist[v] = d + w
                  heappush(heap, (dist[v], v))
      return max(dist.values()) if len(dist) == len(graph) else -1
`

const ISLANDS = dedent /* python */ `
  def islands(grid):
      seen = set()
      count = 0
      for i in range(len(grid)):
          for j in range(len(grid[0])):
              if grid[i][j] == "#" and (i, j) not in seen:
                  count += 1
                  seen.add((i, j))
                  stack = [(i, j)]
                  while stack:
                      a, b = stack.pop()
                      for c, d in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                          if 0 <= c < len(grid) and 0 <= d < len(grid[0]) and grid[c][d] == "#" and (c, d) not in seen:
                              seen.add((c, d))
                              stack.append((c, d))
      return count
`

const LONGEST_PATH = dedent /* python */ `
  from functools import cache

  def longest_path(graph):
      @cache
      def L(u):
          return max((1 + L(v) for v in graph[u]), default=0)
      return max(L(u) for u in graph)
`

/** Five exercises like those of sessions 4 and 5, each a graph search or a shortest path. */
export const GraphPractice = () => (
  <Sequence id="sa4t-exam-graphs">
    <PythonCode
      skill="algorithms/graphs/bfs"
      prompt={() => (
        <>
          <p>
            A graph is <strong>bipartite</strong> when its vertices can be coloured in two colours,
            so that every edge joins two vertices of different colours. Write{' '}
            <code>is_bipartite(graph)</code> for an undirected graph, given as in session 4 by the
            list of neighbours of each vertex, and perhaps in several pieces.
          </p>
          <p>
            <strong>Example</strong>: a square is bipartite, a triangle isn't.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
        def is_bipartite(graph):
            pass

        square = {"A": ["B", "D"], "B": ["A", "C"], "C": ["B", "D"], "D": ["A", "C"]}
        triangle = {"A": ["B", "C"], "B": ["A", "C"], "C": ["A", "B"]}
        print(is_bipartite(square), is_bipartite(triangle))
      `}
      tests={(expect) => ({
        'A square and a triangle': expect
          .function('is_bipartite')
          .toBehaveLike(IS_BIPARTITE, [
            'is_bipartite({"A": ["B", "D"], "B": ["A", "C"], "C": ["B", "D"], "D": ["A", "C"]})',
            'is_bipartite({"A": ["B", "C"], "B": ["A", "C"], "C": ["A", "B"]})',
          ]),
        'No edge': expect
          .function('is_bipartite')
          .toBehaveLike(IS_BIPARTITE, ['is_bipartite({"A": [], "B": []})']),
        'A long cycle': expect
          .function('is_bipartite')
          .toBehaveLike(IS_BIPARTITE, [
            'is_bipartite({i: [(i - 1) % 9, (i + 1) % 9] for i in range(9)})',
            'is_bipartite({i: [(i - 1) % 10, (i + 1) % 10] for i in range(10)})',
          ]),
        'In several pieces': expect
          .function('is_bipartite')
          .toBehaveLike(IS_BIPARTITE, [
            'is_bipartite({"A": ["B"], "B": ["A"], "C": ["D", "E"], "D": ["C", "E"], "E": ["C", "D"]})',
            'is_bipartite({"A": ["B"], "B": ["A"], "C": ["D"], "D": ["C", "E"], "E": ["D"]})',
          ]),
      })}
      solution={{
        code: dedent /* python */ `
          def is_bipartite(graph):
              colour = {}

              def paint(vertex, c):
                  colour[vertex] = c
                  for neighbour in graph[vertex]:
                      if neighbour not in colour:
                          if not paint(neighbour, 1 - c):
                              return False
                      elif colour[neighbour] == c:
                          return False
                  return True

              return all(vertex in colour or paint(vertex, 0) for vertex in graph)
        `,
      }}
    />
    <PythonCode
      skill="algorithms/graphs/bfs"
      prompt={() => (
        <>
          <p>
            A maze is a list of strings, where <code>"#"</code> is a wall and <code>"."</code> is
            free. Write <code>maze(grid)</code>, the fewest moves from the top left cell to the
            bottom right one, a move going to a free cell above, below, left or right; or{' '}
            <code>-1</code> if there is no way through.
          </p>
          <p>
            <strong>Example</strong>: <code>maze(["..#", "#..", "#.."])</code> is 4.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
        from collections import deque

        def maze(grid):
            pass
      `}
      tests={(expect) => ({
        'The example': expect.function('maze').toBehaveLike(MAZE, ['maze(["..#", "#..", "#.."])']),
        'One cell': expect.function('maze').toBehaveLike(MAZE, ['maze(["."])']),
        'No way through': expect
          .function('maze')
          .toBehaveLike(MAZE, ['maze([".#", "#."])', 'maze(["...", "###", "..."])']),
        'A winding path': expect
          .function('maze')
          .toBehaveLike(MAZE, ['maze([".....", "####.", ".....", ".####", "....."])']),
        'The shortest of several ways': expect
          .function('maze')
          .toBehaveLike(MAZE, ['maze(["......", ".####.", ".#....", ".#.##.", "......"])']),
        'Fast enough on a large open grid': expect
          .function('maze')
          .toBehaveLike(MAZE, ['maze(["." * 40] * 40)']),
      })}
      solution={{
        code: dedent /* python */ `
          def maze(grid):
              n, m = len(grid), len(grid[0])
              if grid[0][0] == "#":
                  return -1
              frontier, seen, moves = [(0, 0)], {(0, 0)}, 0
              while frontier:
                  if (n - 1, m - 1) in frontier:
                      return moves
                  following = []
                  for i, j in frontier:
                      for a, b in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)):
                          if 0 <= a < n and 0 <= b < m and grid[a][b] == "." and (a, b) not in seen:
                              seen.add((a, b))
                              following.append((a, b))
                  frontier, moves = following, moves + 1
              return -1
        `,
      }}
    />
    <PythonCode
      skill="algorithms/graphs/dijkstra"
      prompt={() => (
        <>
          <p>
            A message leaves the server <code>start</code> of a network and travels along its links;{' '}
            <code>graph[u][v]</code> is the time it takes from <code>u</code> to <code>v</code>, as
            in session 5. Write <code>delay(graph, start)</code>, the time when every server has
            received it, or <code>-1</code> if some server never does.
          </p>
          <p>
            <strong>Example</strong>: with{' '}
            <code>{'{"A": {"B": 1, "C": 4}, "B": {"C": 2}, "C": {}}'}</code>, the message reaches C
            at time 3, through B: <code>delay(graph, "A")</code> is 3.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
        from heapq import heappop, heappush

        def delay(graph, start):
            pass
      `}
      tests={(expect) => ({
        'The example': expect
          .function('delay')
          .toBehaveLike(DELAY, ['delay({"A": {"B": 1, "C": 4}, "B": {"C": 2}, "C": {}}, "A")']),
        Alone: expect.function('delay').toBehaveLike(DELAY, ['delay({"A": {}}, "A")']),
        Unreachable: expect
          .function('delay')
          .toBehaveLike(DELAY, ['delay({"A": {"B": 1}, "B": {}, "C": {"A": 1}}, "A")']),
        'Several paths': expect
          .function('delay')
          .toBehaveLike(DELAY, [
            'delay({"A": {"B": 7, "C": 3}, "B": {"D": 4}, "C": {"B": 2, "D": 8, "E": 4}, "D": {"E": 1, "F": 5}, "E": {"D": 1, "F": 9}, "F": {}}, "A")',
            'delay({"A": {"B": 2}, "B": {"C": 2}, "C": {"A": 1}}, "B")',
          ]),
      })}
      solution={{
        code: dedent /* python */ `
          import math

          def delay(graph, start):
              time = {vertex: math.inf for vertex in graph}
              time[start] = 0
              done = set()
              while len(done) < len(graph):
                  vertex = min((v for v in graph if v not in done), key=lambda v: time[v])
                  if time[vertex] == math.inf:
                      return -1
                  done.add(vertex)
                  for neighbour, weight in graph[vertex].items():
                      time[neighbour] = min(time[neighbour], time[vertex] + weight)
              return max(time.values())
        `,
      }}
    />
    <PythonCode
      skill="algorithms/graphs/dfs"
      prompt={() => (
        <>
          <p>
            A map is a list of strings, where <code>"#"</code> is land and <code>"."</code> is
            water. Write <code>islands(grid)</code>, the number of islands: pieces of land whose
            cells touch above, below, left or right.
          </p>
          <p>
            <strong>Example</strong>: <code>islands(["##..", "#..#", "..##", "#..."])</code> is 3.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
        def islands(grid):
            pass
      `}
      tests={(expect) => ({
        'The example': expect
          .function('islands')
          .toBehaveLike(ISLANDS, ['islands(["##..", "#..#", "..##", "#..."])']),
        'All water, all land': expect
          .function('islands')
          .toBehaveLike(ISLANDS, ['islands(["...", "..."])', 'islands(["###", "###"])']),
        'Diagonals do not touch': expect
          .function('islands')
          .toBehaveLike(ISLANDS, ['islands(["#.#", ".#.", "#.#"])']),
        'A winding island': expect
          .function('islands')
          .toBehaveLike(ISLANDS, ['islands(["#####", "....#", "###.#", "#...#", "#####"])']),
        'A large map': expect
          .function('islands')
          .toBehaveLike(ISLANDS, [
            'islands(["".join("#" if (i * j + i) % 3 else "." for j in range(60)) for i in range(60)])',
          ]),
      })}
      solution={{
        code: dedent /* python */ `
          def islands(grid):
              land = {(i, j) for i, row in enumerate(grid) for j, cell in enumerate(row) if cell == "#"}
              count = 0
              while land:
                  count += 1
                  stack = [land.pop()]
                  while stack:
                      i, j = stack.pop()
                      for cell in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)):
                          if cell in land:
                              land.remove(cell)
                              stack.append(cell)
              return count
        `,
      }}
    />
    <PythonCode
      skill="algorithms/dynamic-programming/recurrence"
      prompt={() => (
        <>
          <p>
            Write <code>longest_path(graph)</code>, the number of edges of the longest path of a
            directed graph without a cycle, given by the list of successors of each vertex. Like a
            topological sort, it explores the graph in depth; memoize the answer from each vertex.
          </p>
          <p>
            <strong>Example</strong>:{' '}
            <code>{'longest_path({"A": ["B", "C"], "B": ["C"], "C": []})'}</code> is 2: A → B → C.
          </p>
        </>
      )}
      initialCode={dedent /* python */ `
        from functools import cache

        def longest_path(graph):
            pass
      `}
      tests={(expect) => ({
        'The example': expect
          .function('longest_path')
          .toBehaveLike(LONGEST_PATH, ['longest_path({"A": ["B", "C"], "B": ["C"], "C": []})']),
        'No edge': expect
          .function('longest_path')
          .toBehaveLike(LONGEST_PATH, ['longest_path({"A": [], "B": []})']),
        'Not from the first vertex': expect
          .function('longest_path')
          .toBehaveLike(LONGEST_PATH, [
            'longest_path({"A": ["B"], "B": [], "C": ["D"], "D": ["E"], "E": ["B"]})',
          ]),
        'Fast enough with many paths (is it memoized?)': expect
          .function('longest_path')
          .toBehaveLike(LONGEST_PATH, [
            'longest_path({i: [j for j in (i + 1, i + 2) if j < 80] for i in range(80)})',
          ]),
      })}
      solution={{
        code: dedent /* python */ `
          def longest_path(graph):
              longest = {}

              def explore(vertex):
                  if vertex not in longest:
                      longest[vertex] = 0
                      for successor in graph[vertex]:
                          longest[vertex] = max(longest[vertex], 1 + explore(successor))
                  return longest[vertex]

              return max((explore(vertex) for vertex in graph), default=0)
        `,
      }}
    />
  </Sequence>
)
