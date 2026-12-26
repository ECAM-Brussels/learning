import { expr, tex } from '@learning/core'
import * as v from 'valibot'
import {
  completeTriangle,
  known,
  namedTriangleEntries,
  sidesJoining,
  vertexTriangleEntries,
  type Side,
} from './RightTriangle'

export type Angle = 'A' | 'B'

const opposite = { A: 'a', B: 'b' } as const

export const adjacent = { A: 'b', B: 'a' } as const

/** Each ratio of an angle, with its inverse function and how a sentence names it, « sa tangente », « la tangente ». */
export const ratios = {
  tan: { fn: '\\tan', inverse: '\\arctan', its: 'sa tangente', the: 'la tangente' },
  sin: { fn: '\\sin', inverse: '\\arcsin', its: 'son sinus', the: 'le sinus' },
  cos: { fn: '\\cos', inverse: '\\arccos', its: 'son cosinus', the: 'le cosinus' },
} as const

/**
 * The ratio the two known sides give for the angle at `at`, the side `missing` being unknown:
 * the tangent without the hypotenuse, the sine without the adjacent side, the cosine without the opposite one.
 */
function chooseRatio(missing: Side, at: Angle) {
  if (missing === 'c') return { ...ratios.tan, num: opposite[at], den: adjacent[at] }
  if (missing === adjacent[at]) return { ...ratios.sin, num: opposite[at], den: 'c' as const }
  return { ...ratios.cos, num: adjacent[at], den: 'c' as const }
}

/** A right triangle, two of its sides, and one of its acute angles, by the name of its vertex. */
export const angleTriangleEntries = {
  ...vertexTriangleEntries,
  /** The names of the vertices, three capital letters, the right angle at the third: `ABC` by default. */
  vertices: v.optional(vertexTriangleEntries.vertices, 'ABC'),
  /** The acute angle, by the name of its vertex: the first or second of `vertices`, `A` or `B` by default. */
  angle: v.pipe(v.string(), v.regex(/^[A-Z]$/, 'Name the angle by its vertex, such as A')),
}

export type AngleTriangle = v.InferOutput<v.ObjectSchema<typeof angleTriangleEntries, undefined>>

/**
 * What follows from a triangle and its angle, filled in once by its schema:
 * the side left out, the names of the sides, whether the angle is at the first vertex (`A`) or the second (`B`),
 * the other acute angle, and the ratio the known sides give, with its value.
 * A message instead, when the data give no such angle.
 */
export function completeAngle<T extends AngleTriangle>(value: T) {
  const triangle = completeTriangle(value)
  if (triangle === undefined) return 'Give exactly two of the sides a, b and c'
  const position = value.vertices.indexOf(value.angle)
  if (position !== 0 && position !== 1)
    return `The angle is at ${value.vertices[0]} or ${value.vertices[1]}, an acute angle`
  const at: Angle = position === 0 ? 'A' : 'B'
  const ratio = chooseRatio(triangle.missing, at)
  return {
    ...triangle,
    at,
    other: value.vertices[1 - position]!,
    ratio: { ...ratio, value: expr(`\\frac{${ratio.num}}{${ratio.den}}`).subs(known(triangle)) },
  }
}

/** The props that give another step the same triangle and angle. */
export function sameAngle(data: AngleTriangle) {
  const { a, b, c, rotation, vertices, angle } = data
  return { a, b, c, rotation, vertices, angle }
}

export const hat = (vertex: string) => `\\widehat{${vertex}}`

/** The names of the sides and the position of the vertex asked, 2 for the right angle, of `OppositeSide`'s data. */
export function findOpposite(data: { vertices?: string; names?: string; vertex?: string }) {
  if (data.vertices === undefined) {
    const [a = 'a', b = 'b', c = 'c'] = data.names ?? 'abc'
    return { sides: { a, b, c }, position: 2 }
  }
  return {
    sides: sidesJoining(data.vertices),
    position: data.vertices.indexOf(data.vertex ?? data.vertices[2]!),
  }
}

/** The data of `OppositeSide`: a triangle with its vertices named and one of them, or its sides named by letters. */
export const OppositeSideData = v.union([
  v.pipe(
    v.object({
      ...vertexTriangleEntries,
      /** The vertex, one of `vertices`. */
      vertex: v.pipe(v.string(), v.regex(/^[A-Z]$/, 'Name the vertex by its letter, such as A')),
    }),
    v.check(({ vertices, vertex }) => vertices.includes(vertex), 'The vertex is one of vertices'),
  ),
  v.object({ ...namedTriangleEntries, vertex: v.optional(v.undefined()) }),
])

/** The data of `AngleRelation`: a right triangle, two of its sides and the acute angle, as for `RightTriangleAngle`. */
export const AngleTriangleData = v.pipe(
  v.object(angleTriangleEntries),
  v.rawTransform(({ dataset: { value }, addIssue, NEVER }) => {
    const triangle = completeAngle(value)
    if (typeof triangle === 'string') {
      addIssue({ message: triangle })
      return NEVER
    }
    return triangle
  }),
)

/** An equality between `fn` of the angle and a ratio of two sides, by their names. */
export const relate = (
  data: { angle: string; sides: Record<Side, string> },
  fn: string,
  num: Side,
  den: Side,
) => tex`${fn} ${hat(data.angle)} = \frac{${data.sides[num]}}{${data.sides[den]}}`
