import { Attempt, Coach } from '@learning/components'
import { createStep, describeRounding, expr, schemas, tex, type Expression } from '@learning/core'
import { createMemo, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import {
  completeTriangle,
  known,
  RightTriangleFigure,
  triangleEntries,
  type Side,
  type SideNames,
  type Sides,
} from './RightTriangle'

type Angle = 'A' | 'B'
type Data = Sides & {
  angle: Angle
  missing: Side
  vertices: string
  sides: SideNames
  unit: 'degrees' | 'radians'
  decimals: number
  exact: boolean
}

const opposite = { A: 'a', B: 'b' } as const
const adjacent = { A: 'b', B: 'a' } as const
const other = { A: 'B', B: 'A' } as const

/** The name of the vertex of an angle: `A` is the first of `vertices`, `B` the second. */
const vertexOf = (data: { vertices: string }, angle: Angle) =>
  data.vertices[angle === 'A' ? 0 : 1] ?? angle

/** Each ratio of an angle, with its inverse function and how a sentence names it. */
const ratios = {
  tan: { fn: '\\tan', inverse: '\\arctan', its: 'sa tangente' },
  sin: { fn: '\\sin', inverse: '\\arcsin', its: 'son sinus' },
  cos: { fn: '\\cos', inverse: '\\arccos', its: 'son cosinus' },
} as const

/**
 * The ratio the two known sides give for the angle:
 * the tangent without the hypotenuse, the sine without the adjacent side, the cosine without the opposite one.
 */
function ratioOf(data: Data) {
  if (data.missing === 'c')
    return { ...ratios.tan, num: opposite[data.angle], den: adjacent[data.angle] }
  if (data.missing === adjacent[data.angle])
    return { ...ratios.sin, num: opposite[data.angle], den: 'c' as const }
  return { ...ratios.cos, num: adjacent[data.angle], den: 'c' as const }
}

const ratio = (data: Data) => {
  const { num, den } = ratioOf(data)
  return expr(`\\frac{${num}}{${den}}`).subs(known(data))
}

/** The angle in radians, exact. */
const radians = (data: Data) => {
  const { inverse, num, den } = ratioOf(data)
  return expr(`${inverse}\\left(\\frac{${num}}{${den}}\\right)`).subs(known(data))
}

/** An angle in radians, in the unit of the question. */
const inUnit = (data: Data, angle: Expression<'output'>) =>
  data.unit === 'degrees' ? angle.toDegrees() : angle

/** An angle in the unit of the question, in radians. */
const inRadians = (data: Data, angle: Expression<'output'>) =>
  data.unit === 'degrees' ? angle.toRadians() : angle

/** The angle asked, exact, in the unit of the question. */
const angleOf = (data: Data) => inUnit(data, radians(data))

/**
 * The angles that frequent mistakes give, for `diagnose`:
 * the angle in the other unit (the calculator's mode), the other acute angle, and the ratio rather than the angle.
 */
const suspectsOf = (data: Data) => ({
  unit: data.unit === 'degrees' ? radians(data) : radians(data).toDegrees(),
  complement: inUnit(data, expr('\\frac{\\pi}{2}').subtract(radians(data))),
  ratio: ratio(data),
})

export const RightTriangleAngleData = v.pipe(
  v.object({
    ...triangleEntries,
    /** The acute angle to find, at the first vertex (`A`) or the second (`B`), whatever their names. */
    angle: v.picklist(['A', 'B']),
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
    return triangle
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
 * After a wrong answer, it says what the answer comes from when it is a frequent mistake (`expr.diagnose` with `suspectsOf`):
 * a decimal where the exact value is asked, a bad rounding, the calculator in the other unit,
 * the other angle, or the ratio rather than the angle;
 * otherwise, it compares the ratio of the student's angle with that of the sides.
 * Then the question is asked again.
 *
 * @example
 * <RightTriangleAngle id="angle" a="4" b="3" angle="A" />
 * <RightTriangleAngle id="angle-exact" a="1" c="2" angle="A" exact />
 * <RightTriangleAngle id="angle-radians" b="5" c="13" angle="B" unit="radians" decimals={2} />
 * <RightTriangleAngle id="angle-tourne" a="5" b="12" angle="B" vertices="KLM" rotation={200} />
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
              la mesure de l'angle {tex`\widehat{${vertexOf(ctx.data, ctx.data.angle)}}`},{' '}
              {ctx.data.unit === 'degrees' ? 'en degrés' : 'en radians'}, arrondie{' '}
              {describeRounding(ctx.data.decimals)}.
            </>
          }
        >
          {' '}
          la valeur exacte de l'angle {tex`\widehat{${vertexOf(ctx.data, ctx.data.angle)}}`},{' '}
          {ctx.data.unit === 'degrees' ? 'en degrés' : 'en radians'}.
        </Show>
      </p>
      <RightTriangleFigure
        a={ctx.data.a}
        b={ctx.data.b}
        c={ctx.data.c}
        ask={ctx.data.angle}
        vertices={ctx.data.vertices}
        rotation={ctx.data.rotation}
      />
      <Attempt>
        {tex`\widehat{${vertexOf(ctx.data, ctx.data.angle)}} =`} {ctx.inputs.angle}
        {ctx.data.unit === 'degrees' ? tex`^\circ` : tex`\,\text{rad}`}
      </Attempt>
    </>
  ),
  grade: (ctx) => {
    const angle = angleOf(ctx.data)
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
          : ctx.inputs.angle.diagnose(angleOf(ctx.data), {
              tolerance: 10 ** -ctx.data.decimals,
              suspects: suspectsOf(ctx.data),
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
    const given = () => ratioOf(ctx.data)
    const hat = () => `\\widehat{${vertexOf(ctx.data, ctx.data.angle)}}`
    const answerRatio = () =>
      expr(`${given().fn}(x)`)
        .subs({ x: inRadians(ctx.data, ctx.inputs.angle) })
        .N(2)
    return (
      <Show when={!ctx.correct}>
        <Coach>
          <Switch
            fallback={
              <p>
                Avec ta réponse, {tex`${given().fn} ${hat()} \approx ${answerRatio()}`}, alors que{' '}
                {tex`\frac{${ctx.data.sides[given().num]}}{${ctx.data.sides[given().den]}} = ${ratio(ctx.data)} \approx ${ratio(ctx.data).N(2)}`}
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
                Ta réponse est la mesure de l'angle{' '}
                {tex`\widehat{${vertexOf(ctx.data, other[ctx.data.angle])}}`}. Quel côté est opposé
                à {tex`${hat()}`}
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
