import { omitFromJSON } from '@learning/core'
import * as v from 'valibot'

export const LinearCombinationData = {
  c: v.tuple([v.number(), v.number()]),
  v: v.tuple([v.array(v.number()), v.array(v.number())]),
}

export const VectorProductData = {
  type: v.picklist(['dot', 'cross']),
  v: v.tuple([v.array(v.number()), v.array(v.number())]),
}

export const VectorizationData = {
  x: v.array(v.string()),
  fn: v.string(),
  latex: omitFromJSON(v.custom<(x: string) => string>(() => true)),
}

export const NormData = { x: v.array(v.number()) }
