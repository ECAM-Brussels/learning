import { schemas, tex, type Expression } from '@learning/core'
import { createMemo, For, Show } from 'solid-js'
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

/** A label centred on a point of a figure, in KaTeX: SVG text can't hold LaTeX. */
export function Label(props: { x: number; y: number; children: string | Expression<'output'> }) {
  return (
    <foreignObject overflow="visible" x={props.x - 40} y={props.y - 12} width={80} height={24}>
      <div class="flex h-full items-center justify-center text-sm leading-none whitespace-nowrap">
        {tex`${props.children}`}
      </div>
    </foreignObject>
  )
}

type Point = { x: number; y: number }

const sum = (p: Point, q: Point, k = 1) => ({ x: p.x + k * q.x, y: p.y + k * q.y })
const unit = (p: Point, q: Point) => {
  const length = Math.hypot(q.x - p.x, q.y - p.y)
  return { x: (q.x - p.x) / length, y: (q.y - p.y) / length }
}

/** About how many characters a label shows, its LaTeX commands and braces left out. */
const visibleLength = (label: string | Expression<'output'> | undefined) =>
  (label ?? '').toString().replace(/\\[a-z]+|[{}^_]/gi, '').length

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
 * The labels stay upright, outside the triangle.
 */
export function RightTriangleFigure(
  props: Sides & { ask: Side | 'A' | 'B'; vertices: string; rotation: number },
) {
  const length = (side: Side) => props[side] ?? (props.ask === side ? '?' : undefined)
  const figure = createMemo(
    () => {
      const { a, b } = legsOf(props)
      const k = 200 / Math.hypot(a, b)
      const t = (props.rotation * Math.PI) / 180
      // Turned counterclockwise, then flipped, as y grows downwards in SVG.
      const place = (x: number, y: number) => ({
        x: k * (x * Math.cos(t) - y * Math.sin(t)),
        y: -k * (x * Math.sin(t) + y * Math.cos(t)),
      })
      const C = place(0, 0)
      const B = place(a, 0)
      const A = place(0, b)
      const centre = { x: (A.x + B.x + C.x) / 3, y: (A.y + B.y + C.y) / 3 }
      /** A label's position, `distance` away from a point, away from the triangle's centre. */
      const outside = (p: Point, distance: number) => {
        const u = unit(centre, p)
        // A label is wider than it is high: further away when it lies beside the point.
        return sum(p, u, distance + 14 * Math.abs(u.x))
      }
      /**
       * Where a side's label goes: beside its middle, away from the opposite vertex,
       * far enough that a label of that width doesn't cross the side.
       */
      const beside = (
        p: Point,
        q: Point,
        opposite: Point,
        label: string | Expression<'output'> | undefined,
      ) => {
        const middle = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }
        const along = unit(p, q)
        let normal = { x: -along.y, y: along.x }
        if (normal.x * (opposite.x - middle.x) + normal.y * (opposite.y - middle.y) > 0)
          normal = { x: -normal.x, y: -normal.y }
        const halfWidth = Math.max(6, 4.5 * visibleLength(label))
        return sum(middle, normal, 6 + halfWidth * Math.abs(normal.x) + 9 * Math.abs(normal.y))
      }
      const toA = unit(C, A)
      const toB = unit(C, B)
      const corner = [sum(C, toB, 12), sum(sum(C, toB, 12), toA, 12), sum(C, toA, 12)]
      /** The arc of the angle at a vertex, and where its `?` goes. */
      const arc = (vertex: Point, other: Point) => {
        const u1 = unit(vertex, C)
        const u2 = unit(vertex, other)
        const [p, q] = [sum(vertex, u1, 26), sum(vertex, u2, 26)]
        const clockwise = u1.x * u2.y - u1.y * u2.x > 0 ? 1 : 0
        const bisector = unit({ x: 0, y: 0 }, sum(u1, u2))
        return {
          path: `M${p.x} ${p.y} A26 26 0 0 ${clockwise} ${q.x} ${q.y}`,
          mark: sum(vertex, bisector, 42),
        }
      }
      const xs = [A.x, B.x, C.x]
      const ys = [A.y, B.y, C.y]
      const margin = 44
      const box = {
        x: Math.min(...xs) - margin,
        y: Math.min(...ys) - margin,
        width: Math.max(...xs) - Math.min(...xs) + 2 * margin,
        height: Math.max(...ys) - Math.min(...ys) + 2 * margin,
      }
      return {
        A,
        B,
        C,
        box,
        corner: corner.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' '),
        vertexLabels: [outside(A, 12), outside(B, 12), outside(C, 12)],
        sideLabels: {
          a: beside(B, C, A, length('a')),
          b: beside(A, C, B, length('b')),
          c: beside(A, B, C, length('c')),
        },
        arcs: { A: arc(A, B), B: arc(B, A) },
      }
    },
    { name: 'right-triangle-figure' },
  )
  return (
    <svg
      viewBox={`${figure().box.x} ${figure().box.y} ${figure().box.width} ${figure().box.height}`}
      class="mx-auto my-2"
      style={{ width: `${figure().box.width.toString()}px`, 'max-width': '100%' }}
      role="img"
      aria-label={`Triangle ${props.vertices} rectangle en ${props.vertices[2] ?? ''}`}
    >
      <path
        d={`M${figure().A.x} ${figure().A.y} L${figure().B.x} ${figure().B.y} L${figure().C.x} ${figure().C.y} Z`}
        fill="#eff6ff"
        stroke="currentColor"
        stroke-width="1.5"
      />
      <path d={figure().corner} fill="none" stroke="currentColor" />
      <Show when={props.ask === 'A' || props.ask === 'B' ? figure().arcs[props.ask] : undefined}>
        {(arc) => (
          <>
            <path d={arc().path} fill="none" stroke="currentColor" />
            <Label x={arc().mark.x} y={arc().mark.y}>
              ?
            </Label>
          </>
        )}
      </Show>
      <For each={[0, 1, 2]}>
        {(i) => (
          <Label x={figure().vertexLabels[i]?.x ?? 0} y={figure().vertexLabels[i]?.y ?? 0}>
            {props.vertices[i] ?? ''}
          </Label>
        )}
      </For>
      <For each={['a', 'b', 'c'] as const}>
        {(side) => (
          <Show when={length(side)}>
            {(label) => (
              <Label x={figure().sideLabels[side].x} y={figure().sideLabels[side].y}>
                {label()}
              </Label>
            )}
          </Show>
        )}
      </For>
    </svg>
  )
}
