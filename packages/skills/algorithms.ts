import { defineSkills } from './define'

export const algorithms = defineSkills({
  'algorithms/complexity': {
    label: { fr: "Complexité d'un algorithme", en: 'Complexity of an algorithm' },
    children: {
      'algorithms/complexity/divide-and-conquer': {
        label: { fr: 'Diviser pour régner', en: 'Divide and conquer' },
      },
      'algorithms/complexity/dynamic-programming': {
        label: { fr: 'Programmation dynamique', en: 'Dynamic programming' },
        requires: ['algorithms/dynamic-programming/memoization'],
      },
      'algorithms/complexity/iterative': {
        label: { fr: 'Boucles, tris et tas', en: 'Loops, sorts and heaps' },
      },
      'algorithms/complexity/graphs': {
        label: { fr: 'Algorithmes sur les graphes', en: 'Algorithms on graphs' },
      },
    },
  },
  'algorithms/divide-and-conquer': {
    label: { fr: 'Diviser pour régner', en: 'Divide and conquer' },
    children: {
      'algorithms/divide-and-conquer/design': {
        label: { fr: 'Diviser un problème en deux', en: 'Splitting a problem in two' },
      },
      'algorithms/merge-sort': { label: { fr: 'Tri fusion', en: 'Merge sort' } },
      'algorithms/divide-and-conquer/binary-search': {
        label: { fr: 'Recherche dichotomique', en: 'Binary search' },
      },
    },
  },
  'algorithms/dynamic-programming': {
    label: { fr: 'Programmation dynamique', en: 'Dynamic programming' },
    children: {
      'algorithms/dynamic-programming/memoization': {
        label: { fr: 'Mémoïsation', en: 'Memoization' },
      },
      'algorithms/dynamic-programming/recurrence': {
        label: { fr: 'Trouver la récurrence', en: 'Finding the recurrence' },
        requires: ['algorithms/dynamic-programming/memoization'],
      },
      'algorithms/dynamic-programming/parent-pointers': {
        label: { fr: 'Reconstruire la solution', en: 'Rebuilding the solution' },
        requires: ['algorithms/dynamic-programming/recurrence'],
      },
    },
  },
  'algorithms/heap': { label: { fr: 'Tas', en: 'Heaps' } },
  'algorithms/greedy': {
    label: { fr: 'Algorithmes gloutons', en: 'Greedy algorithms' },
    children: {
      'algorithms/greedy/design': {
        label: { fr: 'Trouver une règle gloutonne', en: 'Finding a greedy rule' },
      },
      'algorithms/greedy/activity-selection': {
        label: { fr: "Sélection d'activités", en: 'Activity selection' },
      },
      'algorithms/greedy/huffman': { label: { fr: 'Codage de Huffman', en: 'Huffman coding' } },
    },
  },
  'algorithms/graphs': {
    label: { fr: 'Algorithmes de graphes', en: 'Graph algorithms' },
    children: {
      'algorithms/graphs/bfs': { label: { fr: 'Parcours en largeur', en: 'Breadth-first search' } },
      'algorithms/graphs/dfs': {
        label: { fr: 'Parcours en profondeur', en: 'Depth-first search' },
      },
      'algorithms/graphs/topological-sort': {
        label: { fr: 'Tri topologique', en: 'Topological sort' },
        requires: ['algorithms/graphs/dfs'],
      },
      'algorithms/graphs/dijkstra': {
        label: { fr: 'Algorithme de Dijkstra', en: "Dijkstra's algorithm" },
        requires: ['algorithms/graphs/bfs', 'algorithms/heap'],
      },
      'algorithms/graphs/bellman-ford': {
        label: { fr: 'Algorithme de Bellman-Ford', en: 'Bellman-Ford algorithm' },
        requires: ['algorithms/dynamic-programming/recurrence'],
      },
      'algorithms/graphs/floyd-warshall': {
        label: { fr: 'Algorithme de Floyd-Warshall', en: 'Floyd-Warshall algorithm' },
        requires: ['algorithms/dynamic-programming/recurrence'],
      },
      'algorithms/graphs/prim': {
        label: { fr: 'Algorithme de Prim', en: "Prim's algorithm" },
        requires: ['algorithms/heap'],
      },
      'algorithms/graphs/pagerank': { label: { fr: 'PageRank', en: 'PageRank' } },
    },
  },
})
