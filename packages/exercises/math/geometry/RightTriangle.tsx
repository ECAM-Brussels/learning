import { Figure, type FigureLabel, type FigurePoint } from '@learning/components'
import { schemas, tex, type Expression } from '@learning/core'
import { createMemo, Show } from 'solid-js'
import * as v from 'valibot'

export type Side = 'a' | 'b' | 'c'
export type Sides = { a?: Expression<'output'>; b?: Expression<'output'>; c?: Expression<'output'> }

/**
 * The names of the sides of a triangle whose vertices are named `vertices`, right-angled at the third,
 * each named by the vertices it joins, as its opposite vertex names it: `c` is the hypotenuse.
 *
 * @example
 * sideNames('ABC') // { a: 'BC', b: 'AC', c: 'AB' }
 */
export function sideNames(vertices: string) {
  const [A, B, C] = vertices
  return { a: `${B}${C}`, b: `${A}${C}`, c: `${A}${B}` }
}

export type SideNames = ReturnType<typeof sideNames>

/** A formula in `a`, `b` and `c`, such as `c^2 - b^2`, written with the names of the sides. */
export const withNames = (latex: string, names: SideNames) =>
  latex.replace(/[abc]/g, (side) => names[side as Side])

/**
 * The data of a right triangle: two of its three sides, the names of its vertices and how it is turned.
 * Its sides are named as their opposite vertex: `a` opposite the first, `b` the second, `c` the right angle.
 */
export const triangleEntries = {
  /** The side opposite the first vertex, `BC` by default. */
  a: v.optional(schemas.expr),
  /** The side opposite the second vertex, `AC` by default. */
  b: v.optional(schemas.expr),
  /** The hypotenuse, opposite the right angle, `AB` by default. */
  c: v.optional(schemas.expr),
  /** The names of the vertices, three capital letters, the right angle at the third: `ABC` by default. */
  vertices: v.optional(
    v.pipe(
      v.string(),
      v.regex(/^[A-Z]{3}$/, 'Name the vertices with three capital letters, such as PQR'),
      v.check((names) => new Set(names).size === 3, 'Name the three vertices differently'),
    ),
    'ABC',
  ),
  /** How many degrees the figure is turned, counterclockwise: 0 by default, the right angle bottom left. */
  rotation: v.optional(v.number(), 0),
}

type TriangleEntries = v.InferOutput<v.ObjectSchema<typeof triangleEntries, undefined>>

/**
 * What follows from a triangle's data, filled in once by its schema:
 * the side left out, to find, and the names of the sides.
 * Undefined when not exactly two sides are given.
 */
export function completeTriangle<T extends TriangleEntries>(value: T) {
  const missing = missingSide(value)
  return missing && { ...value, missing, sides: sideNames(value.vertices) }
}

/** The side left out, when exactly one is. */
export function missingSide(sides: Sides): Side | undefined {
  const missing = (['a', 'b', 'c'] as const).filter((side) => sides[side] === undefined)
  return missing.length === 1 ? missing[0] : undefined
}

/** The known sides, to substitute in a relation between `a`, `b` and `c`. */
export function known(sides: Sides) {
  const values: Partial<Record<Side, Expression<'output'>>> = {}
  for (const side of ['a', 'b', 'c'] as const) if (sides[side]) values[side] = sides[side]
  return values
}

/** A length, as a number when the side is a known positive number. */
const numeric = (side: Expression<'output'> | undefined) => {
  const n = side?.N()
  return n !== undefined && Number.isFinite(n) && n > 0 ? n : undefined
}

/**
 * The legs to draw: those of the data, the missing one computed,
 * so that the figure is to scale, at most three times as long as it is wide, to keep room for its labels.
 * Sides that aren't numbers, or that make no triangle, are drawn 4 by 3.
 */
function legsOf(sides: Sides) {
  const [a, b, c] = [numeric(sides.a), numeric(sides.b), numeric(sides.c)]
  const legs =
    a && b
      ? { a, b }
      : a && c && c > a
        ? { a, b: Math.sqrt(c * c - a * a) }
        : b && c && c > b
          ? { a: Math.sqrt(c * c - b * b), b }
          : { a: 4, b: 3 }
  return { a: 1, b: Math.min(3, Math.max(1 / 3, legs.b / legs.a)) }
}

/**
 * The triangle right-angled at its third vertex, to scale, turned by `rotation` degrees,
 * its known sides labelled with their lengths, and what is asked marked with `?`:
 * a side, or the angle at the first (`A`) or second (`B`) vertex.
 */
export function RightTriangleFigure(
  props: Sides & { ask: Side | 'A' | 'B'; vertices: string; rotation: number },
) {
  const length = (side: Side): FigureLabel | undefined => {
    const value = props[side]
    if (value) return tex`${value}`
    return props.ask === side ? '?' : undefined
  }
  const triangle = createMemo(
    () => {
      const { a, b } = legsOf(props)
      const t = (props.rotation * Math.PI) / 180
      const turned = (x: number, y: number): FigurePoint => [
        x * Math.cos(t) - y * Math.sin(t),
        x * Math.sin(t) + y * Math.cos(t),
      ]
      // The hypotenuse 200 pixels long, whatever the sides.
      return { A: turned(0, b), B: turned(a, 0), C: turned(0, 0), unit: 200 / Math.hypot(a, b) }
    },
    { name: 'right-triangle-figure' },
  )
  return (
    <Figure
      fit={[triangle().A, triangle().B, triangle().C]}
      unit={triangle().unit}
      padding={44}
      label={`Triangle ${props.vertices} rectangle en ${props.vertices[2] ?? ''}`}
    >
      <Figure.Polygon
        points={[triangle().A, triangle().B, triangle().C]}
        fill="#eff6ff"
        names={[0, 1, 2].map((i) => props.vertices[i])}
        sides={[length('c'), length('a'), length('b')]}
      />
      <Figure.RightAngle at={triangle().C} towards={[triangle().A, triangle().B]} />
      <Show when={props.ask === 'A' || props.ask === 'B'}>
        <Figure.Angle
          at={props.ask === 'A' ? triangle().A : triangle().B}
          between={[triangle().C, props.ask === 'A' ? triangle().B : triangle().A]}
          label="?"
        />
      </Show>
    </Figure>
  )
}
