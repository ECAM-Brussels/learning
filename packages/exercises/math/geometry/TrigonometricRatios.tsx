import { Coach } from '@learning/components'
import { createDerivedStep, expr, tex } from '@learning/core'
import type { JSX } from '@solidjs/web/jsx-runtime'
import { Show } from 'solid-js'
import * as v from 'valibot'
import { MultipleChoice } from '../../MultipleChoice'
import {
  completeTriangle,
  known,
  RightTriangleFigure,
  sidesJoining,
  vertexTriangleEntries,
  type Side,
} from './RightTriangle'

type Angle = 'A' | 'B'

const opposite = { A: 'a', B: 'b' } as const
const adjacent = { A: 'b', B: 'a' } as const

/** Each ratio of an angle, with its inverse function and how a sentence names it. */
export const ratios = {
  tan: { fn: '\\tan', inverse: '\\arctan', its: 'sa tangente' },
  sin: { fn: '\\sin', inverse: '\\arcsin', its: 'son sinus' },
  cos: { fn: '\\cos', inverse: '\\arccos', its: 'son cosinus' },
} as const

/**
 * The ratio the two known sides give for the angle at `at`, the side `missing` being unknown:
 * the tangent without the hypotenuse, the sine without the adjacent side, the cosine without the opposite one.
 */
function ratioOf(missing: Side, at: Angle) {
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

type AngleTriangle = v.InferOutput<v.ObjectSchema<typeof angleTriangleEntries, undefined>>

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
  const ratio = ratioOf(triangle.missing, at)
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

const hat = (vertex: string) => `\\widehat{${vertex}}`

/**
 * Asks which side of a right triangle is opposite one of its vertices, `vertex`:
 * an acute angle, whose opposite side its sine and tangent use,
 * or the right angle, at the third vertex, opposite the hypotenuse.
 * After a wrong pick, it names the side, the one that doesn't pass through the vertex, then goes on with its children.
 * A step of `RightTriangleAngle`'s remediation.
 *
 * @example
 * <OppositeSide a="4" b="3" vertices="ABC" vertex="A" />
 */
export const OppositeSide = createDerivedStep(
  MultipleChoice,
  v.pipe(
    v.object({
      ...vertexTriangleEntries,
      /** The vertex, one of `vertices`. */
      vertex: v.pipe(v.string(), v.regex(/^[A-Z]$/, 'Name the vertex by its letter, such as A')),
    }),
    v.check(({ vertices, vertex }) => vertices.includes(vertex), 'The vertex is one of vertices'),
  ),
  (data) => {
    const sides = sidesJoining(data.vertices)
    const position = data.vertices.indexOf(data.vertex)
    return {
      prompt: (
        <>
          <p>
            Quel côté est opposé à{' '}
            <Show when={position !== 2} fallback="l'angle droit">
              l'angle {tex`${hat(data.vertex)}`}
            </Show>
            {' '}?
          </p>
          <RightTriangleFigure
            a={data.a}
            b={data.b}
            c={data.c}
            ask={position === 0 ? 'A' : position === 1 ? 'B' : undefined}
            sides={sides}
            vertices={data.vertices}
            rotation={data.rotation}
          />
        </>
      ),
      choices: { a: tex`${sides.a}`, b: tex`${sides.b}`, c: tex`${sides.c}` },
      answer: (['a', 'b', 'c'] as const)[position]!,
      shuffle: true,
    }
  },
  {
    skill: 'geometry/trigonometry/ratios',
    feedback: (ctx) => {
      const sides = () => sidesJoining(ctx.data.vertices)
      const side = () =>
        sides()[(['a', 'b', 'c'] as const)[ctx.data.vertices.indexOf(ctx.data.vertex)]!]
      return (
        <Show when={!ctx.correct}>
          <Coach>
            Non{' '}: c'est {tex`${side()}`}, le seul côté qui ne passe pas par{' '}
            {tex`${ctx.data.vertex}`}.
          </Coach>
          {ctx.next}
        </Show>
      )
    },
  },
)

/**
 * The sides of a right triangle seen from its acute angle:
 * the student picks the side opposite the angle, then the hypotenuse, opposite the right angle,
 * the side left being adjacent, then goes on with `children`.
 */
export function SidesOfAngle(props: {
  triangle: v.InferOutput<typeof AngleTriangleData>
  children: JSX.Element
}) {
  const t = () => props.triangle
  return (
    <OppositeSide
      a={t().a}
      b={t().b}
      c={t().c}
      rotation={t().rotation}
      vertices={t().vertices}
      vertex={t().angle}
    >
      <Coach>Puis l'hypoténuse.</Coach>
      <OppositeSide
        a={t().a}
        b={t().b}
        c={t().c}
        rotation={t().rotation}
        vertices={t().vertices}
        vertex={t().vertices[2]!}
      >
        <Coach>
          Le côté qui reste, {tex`${t().sides[adjacent[t().at]]}`}, est donc adjacent à{' '}
          {tex`${hat(t().angle)}`}.
        </Coach>
        {props.children}
      </OppositeSide>
    </OppositeSide>
  )
}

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

/**
 * Asks which equality relates an acute angle of a right triangle to its two known sides:
 * the right ratio among the other two with the same sides, and the right one with the sides swapped.
 * After a wrong pick, the student picks the sides seen from the angle (`SidesOfAngle`), then the equality again;
 * after the right one, it goes on with its children.
 * A step of `RightTriangleAngle`'s remediation, that could also be asked on its own.
 *
 * @example
 * <AngleRelation a="4" b="3" angle="A" />
 */
export const AngleRelation = createDerivedStep(
  MultipleChoice,
  AngleTriangleData,
  (data) => {
    const relation = (fn: string, num: Side, den: Side) =>
      tex`${fn} ${hat(data.angle)} = \frac{${data.sides[num]}}{${data.sides[den]}}`
    const { fn, num, den } = data.ratio
    const others = Object.values(ratios).filter((ratio) => ratio.fn !== fn)
    return {
      prompt: (
        <>
          <p>
            Quelle égalité relie l'angle {tex`${hat(data.angle)}`} aux deux côtés connus{' '}?
          </p>
          <RightTriangleFigure
            a={data.a}
            b={data.b}
            c={data.c}
            ask={data.at}
            sides={data.sides}
            vertices={data.vertices}
            rotation={data.rotation}
          />
        </>
      ),
      choices: {
        right: relation(fn, num, den),
        swapped: relation(fn, den, num),
        other: relation(others[0]!.fn, num, den),
        another: relation(others[1]!.fn, num, den),
      },
      answer: 'right',
      shuffle: true,
    }
  },
  {
    skill: 'geometry/trigonometry/ratios',
    feedback: (ctx) => (
      <Show when={!ctx.correct}>
        <Coach>Repérons d'abord les côtés vus de l'angle {tex`${hat(ctx.data.angle)}`}.</Coach>
        <SidesOfAngle triangle={ctx.data}>
          <Coach>Avec ces côtés, choisis à nouveau l'égalité.</Coach>
          <ctx.Self />
        </SidesOfAngle>
      </Show>
    ),
  },
)
