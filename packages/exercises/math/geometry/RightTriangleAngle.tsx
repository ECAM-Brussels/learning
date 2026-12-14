import { Attempt, Coach } from '@learning/components'
import { createStep, describeRounding, expr, schemas, tex } from '@learning/core'
import { createMemo, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import {
  completeTriangle,
  known,
  RightTriangleFigure,
  vertexTriangleEntries,
  type Side,
} from './RightTriangle'

type Angle = 'A' | 'B'

const opposite = { A: 'a', B: 'b' } as const
const adjacent = { A: 'b', B: 'a' } as const

/** Each ratio of an angle, with its inverse function and how a sentence names it. */
const ratios = {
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

/**
 * The data of `RightTriangleAngle`: two sides, the angle and the unit,
 * then, filled in once, the ratio the known sides give, the angle exact, in radians and in the unit asked,
 * and the vertex of the other acute angle.
 */
export const RightTriangleAngleData = v.pipe(
  v.object({
    ...vertexTriangleEntries,
    /** The names of the vertices, three capital letters, the right angle at the third: `ABC` by default. */
    vertices: v.optional(vertexTriangleEntries.vertices, 'ABC'),
    /** The acute angle to find, by the name of its vertex: the first or second of `vertices`, `A` or `B` by default. */
    angle: v.pipe(v.string(), v.regex(/^[A-Z]$/, 'Name the angle by its vertex, such as A')),
    /** The unit of the answer, degrees by default. */
    unit: v.optional(v.picklist(['degrees', 'radians']), 'degrees'),
    /** How many decimals a rounded answer has, 1 by default. */
    decimals: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0)), 1),
    /** Whether the answer must be exact, such as `30` or `\arctan(\frac{4}{3})`, rather than rounded. */
    exact: v.optional(v.boolean(), false),
  }),
  v.rawTransform(({ dataset: { value }, addIssue, NEVER }) => {
    const triangle = completeTriangle(value)
    if (triangle === undefined) {
      addIssue({ message: 'Give exactly two of the sides a, b and c of RightTriangleAngle' })
      return NEVER
    }
    const position = value.vertices.indexOf(value.angle)
    if (position !== 0 && position !== 1) {
      addIssue({
        message: `The angle is at ${value.vertices[0]} or ${value.vertices[1]}, an acute angle`,
      })
      return NEVER
    }
    const at: Angle = position === 0 ? 'A' : 'B'
    const ratio = ratioOf(triangle.missing, at)
    const fraction = `\\frac{${ratio.num}}{${ratio.den}}`
    const radians = expr(`${ratio.inverse}\\left(${fraction}\\right)`).subs(known(triangle))
    return {
      ...triangle,
      at,
      other: value.vertices[1 - position]!,
      ratio: { ...ratio, value: expr(fraction).subs(known(triangle)) },
      radians,
      answer: value.unit === 'degrees' ? radians.toDegrees() : radians,
    }
  }),
)

/**
 * Asks for an acute angle of a right triangle ABC, right-angled at C, given two of its sides,
 * named as for `Pythagoras`: `a = BC`, `b = AC`, `c = AB`,
 * its figure to scale, its vertices named otherwise with `vertices`, and turned with `rotation`.
 * The student chooses the ratio: the tangent, the sine or the cosine, from the sides given.
 * The answer is in degrees, or radians with `unit="radians"`,
 * rounded to `decimals` decimals (1 by default), an exact value also being right;
 * with `exact`, only an exact value is right, such as `30` or `\arctan(\frac{4}{3})`.
 * After a wrong answer, it says what the answer comes from when it is a frequent mistake (`expr.diagnose`):
 * a decimal where the exact value is asked, a bad rounding, the calculator in the other unit,
 * the other angle, or the ratio rather than the angle;
 * otherwise, it compares the ratio of the student's angle with that of the sides.
 * Then the question is asked again.
 *
 * @example
 * <RightTriangleAngle id="angle" a="4" b="3" angle="A" />
 * <RightTriangleAngle id="angle-exact" a="1" c="2" angle="A" exact />
 * <RightTriangleAngle id="angle-radians" b="5" c="13" angle="B" unit="radians" decimals={2} />
 * <RightTriangleAngle id="angle-tourne" a="5" b="12" angle="L" vertices="KLM" rotation={200} />
 */
export const RightTriangleAngle = createStep({
  skill: 'geometry/trigonometry/angle',
  schema: {
    data: RightTriangleAngleData,
    inputs: { angle: schemas.expr },
  },
  prompt: (ctx) => (
    <>
      <p>
        Le triangle {tex`${ctx.data.vertices}`} est rectangle en {tex`${ctx.data.vertices[2]}`}.
        Calcule
        <Show
          when={ctx.data.exact}
          fallback={
            <>
              {' '}
              la mesure de l'angle {tex`\widehat{${ctx.data.angle}}`},{' '}
              {ctx.data.unit === 'degrees' ? 'en degrés' : 'en radians'}, arrondie{' '}
              {describeRounding(ctx.data.decimals)}.
            </>
          }
        >
          {' '}
          la valeur exacte de l'angle {tex`\widehat{${ctx.data.angle}}`},{' '}
          {ctx.data.unit === 'degrees' ? 'en degrés' : 'en radians'}.
        </Show>
      </p>
      <RightTriangleFigure
        a={ctx.data.a}
        b={ctx.data.b}
        c={ctx.data.c}
        ask={ctx.data.at}
        sides={ctx.data.sides}
        vertices={ctx.data.vertices}
        rotation={ctx.data.rotation}
      />
      <Attempt>
        {tex`\widehat{${ctx.data.angle}} =`} {ctx.inputs.angle}
        {ctx.data.unit === 'degrees' ? tex`^\circ` : tex`\,\text{rad}`}
      </Attempt>
    </>
  ),
  grade: (ctx) => {
    const angle = ctx.data.answer
    if (ctx.data.exact) return [ctx.inputs.angle.isExact(), ctx.inputs.angle.isEqual(angle)]
    return ctx.inputs.angle.isExact()
      ? ctx.inputs.angle.isEqual(angle)
      : ctx.inputs.angle.isRoundingOf(angle, ctx.data.decimals)
  },
  feedback: (ctx) => {
    // Within the tolerance, `diagnose` finds no mistake: the angle is right, but badly rounded or not exact.
    const issue = createMemo(
      () =>
        ctx.correct
          ? undefined
          : ctx.inputs.angle.diagnose(ctx.data.answer, {
              tolerance: 10 ** -ctx.data.decimals,
              // The calculator in the other unit, the other acute angle, and the ratio rather than the angle.
              suspects: {
                unit: ctx.data.unit === 'degrees' ? ctx.data.radians : ctx.data.radians.toDegrees(),
                complement: expr(ctx.data.unit === 'degrees' ? '90' : '\\frac{\\pi}{2}').subtract(
                  ctx.data.answer,
                ),
                ratio: ctx.data.ratio.value,
              },
            }),
      { name: 'right-triangle-angle-diagnosis' },
    )
    const mistake = () => {
      const found = issue()
      if (found === undefined) return ctx.data.exact ? 'approximate' : 'rounding'
      if (found.code === 'suspect') return found.name
      if (found.code === 'angle-unit') return 'unit'
      return found.code
    }
    const given = () => ctx.data.ratio
    const hat = () => `\\widehat{${ctx.data.angle}}`
    const answerRatio = () =>
      expr(`${given().fn}(x)`)
        .subs({ x: ctx.data.unit === 'degrees' ? ctx.inputs.angle.toRadians() : ctx.inputs.angle })
        .N(2)
    return (
      <Show when={!ctx.correct}>
        <Coach>
          <Switch
            fallback={
              <p>
                Avec ta réponse, {tex`${given().fn} ${hat()} \approx ${answerRatio()}`}, alors que{' '}
                {tex`\frac{${ctx.data.sides[given().num]}}{${ctx.data.sides[given().den]}} = ${given().value} \approx ${given().value.N(2)}`}
                .
              </p>
            }
          >
            <Match when={mistake() === 'approximate'}>
              <p>
                Ta réponse est une valeur approchée de {tex`${hat()}`}, mais il faut sa valeur
                exacte.
              </p>
            </Match>
            <Match when={mistake() === 'rounding'}>
              <p>
                Ta réponse est proche, mais il faut l'arrondir {describeRounding(ctx.data.decimals)}
                .
              </p>
            </Match>
            <Match when={mistake() === 'unit'}>
              <p>
                Ta réponse est la mesure de {tex`${hat()}`}{' '}
                {ctx.data.unit === 'degrees' ? 'en radians' : 'en degrés'}, et il la faut{' '}
                {ctx.data.unit === 'degrees' ? 'en degrés' : 'en radians'}
                {'\u00a0'}: dans quel mode est ta calculatrice{'\u202f'}?
              </p>
            </Match>
            <Match when={mistake() === 'complement'}>
              <p>
                Ta réponse est la mesure de l'angle {tex`\widehat{${ctx.data.other}}`}. Quel côté
                est opposé à {tex`${hat()}`}
                {'\u202f'}?
              </p>
            </Match>
            <Match when={mistake() === 'ratio'}>
              <p>
                Ta réponse est {tex`${given().fn} ${hat()}`}, et non {tex`${hat()}`}. Quelle
                fonction donne un angle à partir de {given().its}
                {'\u202f'}?
              </p>
            </Match>
          </Switch>
        </Coach>
        <ctx.Self />
      </Show>
    )
  },
})
