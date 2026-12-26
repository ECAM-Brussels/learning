import { expr, schemas, tex, type Expression } from '@learning/core'
import * as v from 'valibot'
import {
  completeTriangle,
  known,
  namedTriangleEntries,
  RightTriangleFigure,
  triangleSchema,
  withNames,
  type Side,
  type SideNames,
  type Sides,
} from './RightTriangle'

/** The square of each side, from the other two. */
export const squareFormulas = { a: 'c^2 - b^2', b: 'c^2 - a^2', c: 'a^2 + b^2' } as const

/** The theorem, and the relations that frequent mistakes write instead, in `a`, `b` and `c`. */
export const relations = {
  right: 'c^2 = a^2 + b^2',
  hypotenuseA: 'a^2 = b^2 + c^2',
  hypotenuseB: 'b^2 = a^2 + c^2',
  lengths: 'c = a + b',
} as const

export type Triangle = Sides & { missing: Side; sides: SideNames }

/** The known sides by their names, such as `{ p: 3, q: 4 }`, to substitute in what the student writes. */
export const byName = (data: Triangle) => {
  const values: Record<string, Expression<'output'>> = {}
  for (const [side, value] of Object.entries(known(data))) values[data.sides[side as Side]] = value
  return values
}

/** A relation in `a`, `b` and `c`, written with the names of the sides, the known ones replaced by their lengths. */
export const relation = (data: Triangle, latex: string) =>
  expr(withNames(latex, data.sides)).subs(byName(data))

/** The square of the missing side. */
export const computeSquare = (data: Triangle) =>
  expr(squareFormulas[data.missing]).subs(known(data))

/** The length of the missing side, exact. */
export const computeLength = (data: Triangle) => computeSquare(data).sqrt()

/** Whether the student's equation, the known sides replaced by their lengths, is `latex`, a relation in `a`, `b` and `c`. */
export const wroteRelation = (data: Triangle & { attempt: Expression<'output'> }, latex: string) =>
  data.attempt.subs(byName(data)).isEquivalent(relation(data, latex))

/** The missing side with the other operation on the squares: added for a leg, subtracted for the hypotenuse. */
export const withOtherOperation = (data: Triangle) =>
  expr(otherOperation[data.missing]).subs(known(data)).sqrt()

/** The missing side from the lengths themselves, rather than their squares. */
export const withoutSquares = (data: Triangle) =>
  expr(lengthFormulas[data.missing]).subs(known(data))

/** The square of each side with the other operation: the squares added for a leg, subtracted for the hypotenuse. */
const otherOperation = {
  a: 'c^2 + b^2',
  b: 'c^2 + a^2',
  c: '\\left|a^2 - b^2\\right|',
} as const

/** Each side from the lengths themselves, rather than their squares. */
const lengthFormulas = { a: 'c - b', b: 'c - a', c: 'a + b' } as const

/** The tip after a square or a negative length: a check that would have caught it. */
export const sizeCheck =
  "Compare ta réponse aux côtés de la figure\u00a0: l'hypoténuse est le plus long, mais elle est plus courte que les deux autres mis bout à bout."

/** The tip after the hypotenuse taken for another side. */
export const markHypotenuse = "Marque l'hypoténuse sur la figure avant d'écrire le théorème."

/** The frequent mistakes of `Pythagoras`, from the most frequent. */
/** The hint after a square given for a length named `name`, in LaTeX. */
export function SquareHint(props: { name: string }) {
  return (
    <>
      Ta réponse est-elle {tex`${props.name}`}, ou {tex`${props.name}^2`}
      {'\u202f'}?
    </>
  )
}

/** The hint after a negative length, or another `quantity`, such as « Une norme ». */
export function NegativeHint(props: { quantity?: string }) {
  return (
    <>
      {props.quantity ?? 'Une longueur'} peut-elle être négative{'\u202f'}?
    </>
  )
}

/**
 * The figure of a triangle of `Pythagoras`'s steps, the side to find marked:
 * each step of its remediation shows it, so that a student who has scrolled past the question still sees the triangle.
 */
export function TriangleOf(props: {
  triangle: Triangle & { vertices?: string; rotation: number }
}) {
  return (
    <RightTriangleFigure
      a={props.triangle.a}
      b={props.triangle.b}
      c={props.triangle.c}
      ask={props.triangle.missing}
      sides={props.triangle.sides}
      vertices={props.triangle.vertices}
      rotation={props.triangle.rotation}
    />
  )
}

/**
 * The data of `Pythagoras`: two of the three sides, their names or those of the vertices, and how the figure is turned,
 * then, filled in once, the side left out, to find, and the names of the sides.
 */
export const PythagorasData = v.pipe(
  triangleSchema,
  v.rawTransform(({ dataset: { value }, addIssue, NEVER }) => {
    const triangle = completeTriangle(value)
    if (triangle === undefined) {
      addIssue({ message: 'Give exactly two of the sides a, b and c of Pythagoras' })
      return NEVER
    }
    return triangle
  }),
)

/**
 * The data of `PythagorasEquation`: a right triangle whose sides are named by letters,
 * since a student can't type a side named by two vertices, `AB`, as one symbol.
 */
export const PythagorasEquationData = v.pipe(
  v.object(namedTriangleEntries),
  v.rawTransform(({ dataset: { value }, addIssue, NEVER }) => {
    const triangle = completeTriangle(value)
    if (triangle === undefined) {
      addIssue({ message: 'Give exactly two of the sides a, b and c of PythagorasEquation' })
      return NEVER
    }
    return triangle
  }),
)

/** An equation, such as `3^2 + 4^2 = r^2`: an answer without `=` is refused before it is graded. */
export const equationInput = v.pipe(
  schemas.expr,
  v.check((equation) => equation.isEquation(), 'Écris une égalité, avec le signe =.'),
)
