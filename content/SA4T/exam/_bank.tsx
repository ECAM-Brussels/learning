import { createQuestionBank } from '@learning/core'
import {
  divideAndConquerComplexity,
  dynamicProgrammingComplexity,
  graphComplexity,
  greedyComplexity,
} from './_complexity'
import { bfsOrder, dfsOrder, dijkstraByHand, pagerankClick, primByHand } from './_graphs-by-hand'
import { activitiesByHand, heapByHand, huffmanByHand } from './_greedy-by-hand'
import { mergeSortByHand } from './_merge-sort-by-hand'

export const byHand = createQuestionBank(
  mergeSortByHand,
  bfsOrder,
  dfsOrder,
  dijkstraByHand,
  primByHand,
  pagerankClick,
  huffmanByHand,
  heapByHand,
  activitiesByHand,
)

export const complexity = createQuestionBank(
  divideAndConquerComplexity,
  dynamicProgrammingComplexity,
  greedyComplexity,
  graphComplexity,
)

export const ByHandPractice = byHand.Practice
export const ComplexityPractice = complexity.Practice
