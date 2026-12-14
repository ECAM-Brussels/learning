import { Attempt, Coach } from '@learning/components'
import { createStep, describeRounding, expr, schemas, tex, type Expression } from '@learning/core'
import { createMemo, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { findMistakes, WhichMistake, type Mistake } from '../../WhichMistake'
import { known, RightTriangleFigure } from './RightTriangle'
import {
  AngleRelation,
  angleTriangleEntries,
  completeAngle,
  ratios,
  sameAngle,
  SidesOfAngle,
} from './TrigonometricRatios'

/**
 * The data of `RightTriangleAngle`: two sides, the angle and the unit,
 * then, filled in once, the ratio the known sides give, the angle exact, in radians and in the unit asked,
 * and the vertex of the other acute angle.
 */
export const RightTriangleAngleData = v.pipe(
  v.object({
    ...angleTriangleEntries,
    /** The unit of the answer, degrees by default. */
    unit: v.optional(v.picklist(['degrees', 'radians']), 'degrees'),
    /** How many decimals a rounded answer has, 1 by default. */
    decimals: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0)), 1),
    /** Whether the answer must be exact, such as `30` or `\arctan(\frac{4}{3})`, rather than rounded. */
    exact: v.optional(v.boolean(), false),
  }),
  v.rawTransform(({ dataset: { value }, addIssue, NEVER }) => {
    const triangle = completeAngle(value)
    if (typeof triangle === 'string') {
      addIssue({ message: `${triangle} of RightTriangleAngle` })
      return NEVER
    }
    const { inverse, num, den } = triangle.ratio
    const radians = expr(`${inverse}\\left(\\frac{${num}}{${den}}\\right)`).subs(known(triangle))
    return {
      ...triangle,
      radians,
      answer: value.unit === 'degrees' ? radians.toDegrees() : radians,
    }
  }),
)

type Data = v.InferOutput<typeof RightTriangleAngleData>

/** The mistakes the student is told to fix at once, rather than taken back to the sides. */
const slips = ['ratio', 'unit']

/**
 * The frequent mistakes of `RightTriangleAngle`, from the most frequent, and the angles each gives,
 * rounded as the answer is, to be shown.
 */
function mistakesOf(data: Data): Record<string, Mistake> {
  const inUnit = (radians: Expression<'output'>) =>
    data.unit === 'degrees' ? radians.toDegrees() : radians
  const rounded = (value: Expression<'output'>) => {
    const n = value.N(data.decimals)
    return Number.isFinite(n) ? expr(n) : value
  }
  // Every ratio of the two known sides, either way up, but a sine or cosine above 1, which is no angle's.
  const knownSides = (['a', 'b', 'c'] as const).filter((side) => side !== data.missing)
  const otherSides = Object.values(ratios).flatMap(({ fn, inverse }) =>
    [knownSides, [...knownSides].reverse()].flatMap(([num, den]) => {
      const ratio = expr(`\\frac{${num}}{${den}}`).subs(known(data))
      return fn !== '\\tan' && !(Math.abs(ratio.N()) <= 1)
        ? []
        : [inUnit(expr(`${inverse}\\left(x\\right)`).subs({ x: ratio }))]
    }),
  )
  const right = expr(data.unit === 'degrees' ? '90' : '\\frac{\\pi}{2}')
  const other = data.unit === 'degrees' ? 'radians' : 'degrés'
  return {
    sides: {
      said: 'Je me suis trompé·e de côtés\u00a0: opposé, adjacent ou hypoténuse',
      doing: 'en te trompant de côtés',
      gives: [right.subtract(data.answer), ...otherSides].map(rounded),
    },
    ratio: {
      said: "Je me suis arrêté·e au rapport, sans en déduire l'angle",
      doing: "en t'arrêtant au rapport",
      gives: [rounded(data.ratio.value)],
    },
    unit: {
      said: `Ma calculatrice était en ${other}`,
      doing: `avec ta calculatrice en ${other}`,
      gives: [rounded(data.unit === 'degrees' ? data.radians : data.radians.toDegrees())],
    },
  }
}

/**
 * Asks for an acute angle of a right triangle ABC, right-angled at C, given two of its sides,
 * named as for `Pythagoras`: `a = BC`, `b = AC`, `c = AB`,
 * its figure to scale, its vertices named otherwise with `vertices`, and turned with `rotation`.
 * The student chooses the ratio: the tangent, the sine or the cosine, from the sides given.
 * The answer is in degrees, or radians with `unit="radians"`,
 * rounded to `decimals` decimals (1 by default), an exact value also being right;
 * with `exact`, only an exact value is right, such as `30` or `\arctan(\frac{4}{3})`.
 * After an answer close to the angle, it says to round it, or to give the exact value, then asks again.
 * After one that a frequent mistake gives, the student says which one it was (`WhichMistake`):
 * the ratio rather than the angle, or the calculator in the other unit, then the question again;
 * the sides mistaken, such as the other acute angle or the wrong ratio,
 * then the sides seen from the angle (`SidesOfAngle`), the equality they give (`AngleRelation`) and the question again.
 * After any other answer, the equality, then the question again.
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
    const hat = () => `\\widehat{${ctx.data.angle}}`
    const diagnosis = createMemo(
      async () => {
        if (ctx.correct) return { near: false, found: [], offered: {} }
        const error = 10 ** -ctx.data.decimals
        // Within the rounding, the angle is right, but rounded badly or not exact.
        if (await ctx.inputs.angle.isEqual(ctx.data.answer, error))
          return { near: true, found: [], offered: {} }
        const mistakes = await findMistakes(
          ctx.inputs.angle,
          ctx.data.answer,
          mistakesOf(ctx.data),
          {
            error,
          },
        )
        return { near: false, ...mistakes }
      },
      { name: 'right-triangle-angle-mistakes' },
    )
    const found = () => diagnosis().found
    const slip = () => found().every((key) => slips.includes(key))
    return (
      <Show when={!ctx.correct}>
        <Switch
          fallback={
            <>
              <Coach>Pas tout à fait.</Coach>
              <AngleRelation {...sameAngle(ctx.data)}>
                <Coach>Avec cette égalité, calcule à nouveau {tex`${hat()}`}.</Coach>
                <ctx.Self />
              </AngleRelation>
            </>
          }
        >
          <Match when={diagnosis().near}>
            <Coach>
              Presque{'\u202f'}!{' '}
              <Show
                when={ctx.data.exact}
                fallback={<>Il faut l'arrondir {describeRounding(ctx.data.decimals)}.</>}
              >
                Ta réponse est une valeur approchée de {tex`${hat()}`}, mais il faut sa valeur
                exacte.
              </Show>
            </Coach>
            <ctx.Self />
          </Match>
          <Match when={found().length > 0}>
            <Coach>{slip() ? <>Presque{'\u202f'}!</> : 'Pas tout à fait.'}</Coach>
            <WhichMistake name={hat()} mistakes={diagnosis().offered} found={found()}>
              <Show
                when={slip()}
                fallback={
                  <>
                    <Coach>Repérons les côtés vus de l'angle {tex`${hat()}`}.</Coach>
                    <SidesOfAngle triangle={ctx.data}>
                      <Coach>Avec ces côtés, choisis l'égalité qui donne {tex`${hat()}`}.</Coach>
                      <AngleRelation {...sameAngle(ctx.data)}>
                        <Coach>Avec cette égalité, calcule à nouveau {tex`${hat()}`}.</Coach>
                        <ctx.Self />
                      </AngleRelation>
                    </SidesOfAngle>
                  </>
                }
              >
                <Coach>Corrige alors ta réponse.</Coach>
                <ctx.Self />
              </Show>
            </WhichMistake>
          </Match>
        </Switch>
      </Show>
    )
  },
})
