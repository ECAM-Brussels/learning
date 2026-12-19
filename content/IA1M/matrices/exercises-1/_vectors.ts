// What these pages need from vectors beyond `@learning/core`.
// `vector`'s `scaleFactorTo` and `isParallel` are async, but a step's answer and a feedback's
// cases are decided at once: these decide them for the whole numbers the questions draw.
// `x.dot(x)` writes 5 · 5, so `writtenDot(x, x)` writes a squared norm as a sum of squares, 5^2.
import { expr, vector, type Vector } from '@learning/core'
import { range } from 'es-toolkit'

type VectorLike = Parameters<Vector['dot']>[0]

/** The components of a vector of whole numbers, as the questions of these pages draw them. */
function wholeNumbers(u: VectorLike) {
  const values = vector(u).components.map((c) => c.N())
  if (!values.every(Number.isInteger))
    throw new Error(
      `Only vectors of whole numbers are supported here, not ${JSON.stringify(values)}`,
    )
  return values
}

/** The λ for which v = λu, as an exact expression, or `undefined` when there is none. */
export function scaleFactorTo(u: VectorLike, v: VectorLike) {
  const [a, b] = [wholeNumbers(u), wholeNumbers(v)]
  if (a.length !== b.length) throw new Error('The vectors have different dimensions')
  const pivot = a.findIndex((c) => c !== 0)
  if (pivot === -1) return undefined
  // Compared without dividing: v = λu exactly when b_i a_p = a_i b_p for every i.
  const [ap, bp] = [a[pivot]!, b[pivot]!]
  if (!a.every((c, i) => b[i]! * ap === c * bp)) return undefined
  return expr(bp).divide(ap).simplify()
}

/** Whether one vector is a multiple of the other, in any dimension, as the zero vector is of any. */
export function areParallel(u: VectorLike, v: VectorLike) {
  return wholeNumbers(u).every((c) => c === 0) || scaleFactorTo(u, v) !== undefined
}

/**
 * The dot product written out, `1 \cdot 5 + 3 \cdot (-2)`, its signs and parentheses set by `subs`;
 * with itself, as a sum of squares.
 */
export function writtenDot(u: VectorLike, v: VectorLike) {
  const [x, y] = [vector(u).components, vector(v).components]
  const withItself = JSON.stringify(x.map((c) => c.json)) === JSON.stringify(y.map((c) => c.json))
  const terms = range(x.length).map((i) => (withItself ? `x_${i}^2` : `x_${i} y_${i}`))
  const values = Object.fromEntries(
    range(x.length).flatMap((i) => [
      [`x_${i}`, x[i]!],
      [`y_${i}`, y[i]!],
    ]),
  )
  return expr(terms.join(' + ')).subs(values)
}
