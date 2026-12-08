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
      },
      'algorithms/complexity/iterative': {
        label: { fr: 'Boucles, tris et tas', en: 'Loops, sorts and heaps' },
      },
      'algorithms/complexity/graphs': {
        label: { fr: 'Algorithmes sur les graphes', en: 'Algorithms on graphs' },
      },
    },
  },
  'algorithms/merge-sort': { label: { fr: 'Tri fusion', en: 'Merge sort' } },
  'algorithms/heap': { label: { fr: 'Tas', en: 'Heaps' } },
  'algorithms/greedy': {
    label: { fr: 'Algorithmes gloutons', en: 'Greedy algorithms' },
    children: {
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
      'algorithms/graphs/dijkstra': {
        label: { fr: 'Algorithme de Dijkstra', en: "Dijkstra's algorithm" },
        requires: ['algorithms/graphs/bfs'],
      },
      'algorithms/graphs/prim': { label: { fr: 'Algorithme de Prim', en: "Prim's algorithm" } },
      'algorithms/graphs/pagerank': { label: { fr: 'PageRank', en: 'PageRank' } },
    },
  },
})
