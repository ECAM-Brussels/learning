/** A graph as in Python: the list of the neighbours of each vertex. */
export type AdjacencyList = Record<string, string[]>

/** The graph of the slides, drawn by distance from A, so that BFS's layers read from left to right. */
export const GRAPH: AdjacencyList = {
  A: ['B', 'C'],
  B: ['A', 'D', 'E'],
  C: ['A', 'F'],
  D: ['B'],
  E: ['B', 'F', 'G'],
  F: ['C', 'E'],
  G: ['E'],
}

export const DIRECTED: AdjacencyList = {
  a: ['b', 'c'],
  b: ['d'],
  c: ['d', 'e'],
  d: ['f'],
  e: ['f'],
  f: [],
  g: ['a'],
}

export const GRID = {
  A: ['B', 'D'],
  B: ['A', 'C', 'E'],
  C: ['B', 'F'],
  D: ['A', 'E'],
  E: ['B', 'D', 'F'],
  F: ['C', 'E'],
}

/** The grid of the slides and of the exercise, 0 for an empty cell. */
export const PUZZLE = [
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
export const NO_SOLUTION = [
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
