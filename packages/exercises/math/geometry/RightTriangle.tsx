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
 * sidesJoining('ABC') // { a: 'BC', b: 'AC', c: 'AB' }
 */
export function sidesJoining(vertices: string) {
  const [A, B, C] = vertices
  return { a: `${B}${C}`, b: `${A}${C}`, c: `${A}${B}` }
}

export type SideNames = { a: string; b: string; c: string }

/** A formula in `a`, `b` and `c`, such as `c^2 - b^2`, written with the names of the sides. */
export const withNames = (latex: string, names: SideNames) =>
  latex.replace(/[abc]/g, (side) => names[side as Side])

/** Two of the three sides of a right triangle, and how its figure is turned. */
const sideEntries = {
  /** A side of the right angle, opposite the first vertex. */
  a: v.optional(schemas.expr),
  /** The other side of the right angle, opposite the second vertex. */
  b: v.optional(schemas.expr),
  /** The hypotenuse, opposite the right angle. */
  c: v.optional(schemas.expr),
  /** How many degrees the figure is turned, counterclockwise: 0 by default, the right angle bottom left. */
  rotation: v.optional(v.number(), 0),
}

/** The names of the vertices, three capital letters, the right angle at the third. */
const verticesSchema = v.pipe(
  v.string(),
  v.regex(/^[A-Z]{3}$/, 'Name the vertices with three capital letters, such as PQR'),
  v.check((names) => new Set(names).size === 3, 'Name the three vertices differently'),
)

/**
 * The names of the sides `a`, `b` and `c`, in this order, the hypotenuse third:
 * three lowercase letters, but not `e` and `i`, which the CAS reads as numbers.
 */
const namesSchema = v.pipe(
  v.string(),
  v.regex(
    /^[a-df-hj-z]{3}$/,
    'Name the sides with three lowercase letters but e and i, such as pqr',
  ),
  v.check((names) => new Set(names).size === 3, 'Name the three sides differently'),
)

/** A right triangle whose sides are named by letters, `abc` by default. */
export const namedTriangleEntries = {
  ...sideEntries,
  /** The names of the sides `a`, `b` and `c`, in this order, `abc` by default: `pqr` asks for `r` without `c`. */
  names: v.optional(namesSchema, 'abc'),
  vertices: v.optional(v.undefined()),
}

/** A right triangle whose vertices are named, the right angle at the third: `BC`, `AC` and `AB` for `ABC`. */
export const vertexTriangleEntries = {
  ...sideEntries,
  /** The names of the vertices, three capital letters, the right angle at the third. */
  vertices: verticesSchema,
  names: v.optional(v.undefined()),
}

/** A right triangle, its sides named either by letters (`names`) or by its vertices (`vertices`), never both. */
export const triangleSchema = v.union([
  v.object(namedTriangleEntries),
  v.object(vertexTriangleEntries),
])

type Naming = { names: string; vertices?: undefined } | { vertices: string; names?: undefined }

/**
 * What follows from a triangle's data, filled in once by its schema:
 * the side left out, to find, and the names of the sides.
 * Undefined when not exactly two sides are given.
 */
export function completeTriangle<T extends Sides & Naming>(value: T) {
  const missing = missingSide(value)
  const sides: SideNames =
    value.vertices === undefined
      ? { a: value.names.charAt(0), b: value.names.charAt(1), c: value.names.charAt(2) }
      : sidesJoining(value.vertices)
  return missing && { ...value, missing, sides }
}

/**
 * The props that give another step the same triangle, named the same way.
 *
 * @example
 * <PythagorasSquare {...sameTriangle(ctx.data)} />
 */
export function sameTriangle(data: Sides & Naming & { rotation: number }) {
  const { a, b, c, rotation } = data
  return data.vertices === undefined
    ? { a, b, c, rotation, names: data.names }
    : { a, b, c, rotation, vertices: data.vertices }
}

/** The side left out, when exactly one is. */
function missingSide(sides: Sides): Side | undefined {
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
export function scaleLegs(sides: Sides) {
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
 * and what is asked, if anything: a side, or the angle at the first (`A`) or second (`B`) vertex.
 * With `vertices`, the vertices are named, the known sides labelled with their lengths and the side asked with `?`;
 * without, each side is labelled with its name, and its length when known.
 */
export function RightTriangleFigure(
  props: Sides & {
    ask?: Side | 'A' | 'B'
    sides: SideNames
    vertices: string | undefined
    rotation: number
  },
) {
  const length = (side: Side): FigureLabel | undefined => {
    const value = props[side]
    const name = props.sides[side]
    if (props.vertices) {
      if (value) return tex`${value}`
      return props.ask === side ? '?' : undefined
    }
    if (value) return tex`${name} = ${value}`
    return tex`${name}`
  }
  const triangle = createMemo(
    () => {
      const { a, b } = scaleLegs(props)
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
      label={
        props.vertices
          ? `Triangle ${props.vertices} rectangle en ${props.vertices[2] ?? ''}`
          : `Triangle rectangle de côtés ${props.sides.a}, ${props.sides.b} et ${props.sides.c}`
      }
    >
      <Figure.Polygon
        points={[triangle().A, triangle().B, triangle().C]}
        fill="#eff6ff"
        names={props.vertices ? [0, 1, 2].map((i) => props.vertices?.[i]) : undefined}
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
