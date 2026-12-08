import { defineCourse } from '@learning/skills'

export const course = defineCourse({
  '01-divide-and-conquer': ['algorithms/merge-sort', 'algorithms/complexity'],
  '02-dynamic-programming': ['algorithms/complexity/dynamic-programming'],
  '03-greedy-algorithms': [
    'algorithms/greedy',
    'algorithms/heap',
    'algorithms/complexity/iterative',
  ],
  '04-graph-exploration': ['algorithms/graphs', 'algorithms/complexity/graphs'],
  '05-weighted-graphs': ['algorithms/graphs/dijkstra', 'algorithms/graphs/prim'],
  '06-pagerank': ['algorithms/graphs/pagerank'],
})
