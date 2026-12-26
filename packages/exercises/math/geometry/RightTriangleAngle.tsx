import { Attempt } from '@learning/components'
import {
  createStep,
  describeRounding,
  expr,
  type Expression,
  feedback,
  gives,
  schemas,
  tex,
} from '@learning/core'
import { Show } from 'solid-js'
import * as v from 'valibot'
import { known, RightTriangleFigure } from './RightTriangle'
import {
  AngleRelation,
  angleTriangleEntries,
  completeAngle,
  ratios,
  sameAngle,
  sidesOfAngle,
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

/** The angle in the unit asked, from its measure in radians. */
const inUnit = (data: Data, radians: Expression<'output'>) =>
  data.unit === 'degrees' ? radians.toDegrees() : radians

/** The angle whose ratio `inverse` gives `num / den`, none when a sine or cosine is above 1. */
const angleFrom = (data: Data, inverse: string, num: string, den: string) => {
  const ratio = expr(`\\frac{${num}}{${den}}`).subs(known(data))
  return inverse !== '\\arctan' && !(Math.abs(ratio.N()) <= 1)
    ? []
    : [inUnit(data, expr(`${inverse}\\left(x\\right)`).subs({ x: ratio }))]
}

/** How close an answer must be to count, from the decimals asked. */
const errorFor = (data: Data) => 10 ** -data.decimals

/** Whether `measure` is one of `values` and not the right angle, within the rounding asked. */
const isOneOf = (data: Data, measure: Expression<'output'>, values: Expression<'output'>[]) =>
  gives(measure, values, { error: errorFor(data), except: data.answer })

/** To how many decimals, fewer than asked, the answer rounds the angle, written with zeros or not: 53,0 for 53. */
async function findRounding({ measure, ...data }: Data & { measure: Expression<'output'> }) {
  for (let k = 0; k < (data.exact ? 0 : data.decimals); k++)
    if (
      Math.abs(measure.N() - data.answer.N(k)) < 1e-9 ||
      (await measure.isRoundingOf(data.answer, k))
    )
      return k
  return null
}

/** The other unit than the one asked, in words. */
const otherUnit = (data: Data) => (data.unit === 'degrees' ? 'radians' : 'degrés')

/**
 * Whether the angle comes from its ratio rounded first, to 0, 1 or 2 decimals, then its inverse taken:
 * the number of decimals the ratio was rounded to, if so.
 */
async function roundedRatio(data: Data, answer: Expression<'output'>) {
  const error = errorFor(data)
  const value = data.ratio.value.N()
  for (const k of [0, 1, 2]) {
    const ratio = Math.round(value * 10 ** k) / 10 ** k
    if (ratio === value || (data.ratio.fn !== '\\tan' && Math.abs(ratio) > 1)) continue
    const radians = expr(`${data.ratio.inverse}\\left(x\\right)`).subs({ x: expr(ratio) })
    const angle = data.unit === 'degrees' ? radians.toDegrees() : radians
    if (!(await angle.isEqual(data.answer, error)) && (await answer.isEqual(angle, error))) return k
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
 * A mistake of form is named at once, then the question asked again:
 * an answer close to the angle, to round right, or to give exactly when the exact value is asked;
 * the angle rounded to fewer decimals than asked, or computed from its ratio rounded first;
 * the angle in the other unit, to check the calculator's mode,
 * even when another mistake gives it too, as `\arcsin(\frac{1}{2})` and the ratio `\frac{1}{2}` do in degrees.
 * After the ratio rather than the angle, a near miss, a hint, and the question again.
 * After any other answer, the student picks the sides seen from the angle (`sidesOfAngle`),
 * then the equality they give (`AngleRelation`), then the question again.
 * Once right, the student says which mistake the first answer came from, when one gives it,
 * named as they computed it (the opposite and adjacent sides mixed up, the wrong ratio), then reads a tip.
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
    inputs: { measure: schemas.expr },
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
        {tex`\widehat{${ctx.data.angle}} =`} {ctx.fields.measure}
        {ctx.data.unit === 'degrees' ? tex`^\circ` : tex`\,\text{rad}`}
      </Attempt>
    </>
  ),
  grade: (ctx) => {
    const angle = ctx.data.answer
    if (ctx.data.exact) return [ctx.inputs.measure.isExact(), ctx.inputs.measure.isEqual(angle)]
    return ctx.inputs.measure.isExact()
      ? ctx.inputs.measure.isEqual(angle)
      : ctx.inputs.measure.isRoundingOf(angle, ctx.data.decimals)
  },
  feedback: feedback({
    compute: (v) => v.answered('rounding', (scope) => findRounding(scope)),
    answer: ({ answer }) => ({ measure: answer }),
    correctExamples: [
      { b: '5', c: '13', angle: 'B', unit: 'radians', measure: '\\arcsin(\\frac{5}{13})' },
    ],
    mistakes: [
      // Within the rounding, the angle is right, but rounded badly or not exact.
      {
        name: 'not-rounded',
        when: ({ measure, ...data }) => measure.isEqual(data.answer, errorFor(data)),
        tell: (props) => (
          <Show
            when={props.exact}
            fallback={<>Il faut l'arrondir {describeRounding(props.decimals)}.</>}
          >
            Ta réponse est une valeur approchée de {tex`\widehat{${props.angle}}`}, mais il faut sa
            valeur exacte.
          </Show>
        ),
        tellAgain: (props) => (
          <Show
            when={!props.exact}
            fallback={
              <>
                Écris {tex`\widehat{${props.angle}}`} sans l'arrondir{'\u00a0'}: avec{' '}
                {tex`${props.ratio.inverse}`}, ou comme un angle remarquable.
              </>
            }
          >
            Arrondir {describeRounding(props.decimals)}, c'est{' '}
            {props.decimals === 0
              ? "prendre l'entier le plus proche"
              : `garder ${props.decimals === 1 ? 'un chiffre' : `${props.decimals} chiffres`} après la virgule, en regardant le suivant`}
            {'\u00a0'}: {tex`${expr(props.answer.N(props.decimals + 2))}\ldots`} devient{' '}
            {tex`${expr(props.answer.N(props.decimals))}`}.
          </Show>
        ),
        examples: [{ a: '4', b: '3', angle: 'A', measure: '53.13' }],
      },
      {
        name: 'rounded-to-fewer',
        when: async (scope) => (await findRounding(scope)) !== null,
        tell: (props) => (
          <>
            Tu as arrondi {describeRounding(props.rounding ?? 0)}, mais il faut arrondir{' '}
            {describeRounding(props.decimals)}.
          </>
        ),
        examples: [{ a: '4', b: '3', angle: 'A', measure: '53' }],
      },
      {
        name: 'ratio-rounded',
        when: async ({ measure, ...data }) => (await roundedRatio(data, measure)) !== undefined,
        tell: (props) => (
          <>
            Tu as arrondi {props.ratio.its} avant de calculer l'angle{'\u00a0'}: garde sa valeur
            exacte, et n'arrondis que l'angle.
          </>
        ),
        examples: [{ a: '4', b: '3', angle: 'A', measure: '52.4' }],
      },
      // Before the others: in degrees, \arcsin(\frac{1}{2}) is also the ratio \frac{1}{2}.
      {
        name: 'other-unit',
        when: ({ measure, ...data }) =>
          gives(measure, [data.unit === 'degrees' ? data.radians : data.radians.toDegrees()], {
            error: errorFor(data),
          }),
        tell: (data) => (
          <>
            Ta réponse est en {otherUnit(data)}
            {'\u00a0'}: vérifie le mode de ta calculatrice.
          </>
        ),
        tellAgain: (data) => (
          <>
            Ta calculatrice est toujours en {otherUnit(data)}
            {'\u00a0'}: passe-la en mode {data.unit === 'degrees' ? 'DEG' : 'RAD'}, puis calcule à
            nouveau.
          </>
        ),
        examples: [{ a: '4', b: '3', angle: 'A', measure: '0.93' }],
      },
      {
        name: 'opposite-adjacent',
        when: ({ measure, ...data }) => {
          const { inverse, num, den } = data.ratio
          const right = expr(data.unit === 'degrees' ? '90' : '\\frac{\\pi}{2}')
          return isOneOf(data, measure, [
            right.subtract(data.answer),
            ...angleFrom(data, inverse, den, num),
          ])
        },
        choice: "J'ai confondu le côté opposé et le côté adjacent",
        tip: "Avant de choisir le rapport, marque sur la figure le côté opposé à l'angle, celui qui ne le touche pas.",
        examples: [{ a: '4', b: '3', angle: 'A', measure: '36.9' }],
      },
      {
        name: 'wrong-ratio',
        when: ({ measure, ...data }) => {
          const { fn, num, den } = data.ratio
          return isOneOf(
            data,
            measure,
            Object.values(ratios)
              .filter((ratio) => ratio.fn !== fn)
              .flatMap((ratio) => [
                ...angleFrom(data, ratio.inverse, num, den),
                ...angleFrom(data, ratio.inverse, den, num),
              ]),
          )
        },
        choice: () => (
          <>
            J'ai pris le mauvais rapport{'\u00a0'}: {tex`\sin`}, {tex`\cos`} ou {tex`\tan`}
          </>
        ),
        tip: () => (
          <>
            Nomme sur la figure les deux côtés connus vus de l'angle, opposé, adjacent ou
            hypoténuse. Ce sont eux qui choisissent {tex`\sin`}, {tex`\cos`} ou {tex`\tan`}.
          </>
        ),
        examples: [{ a: '4', b: '3', angle: 'A', measure: '48.6' }],
      },
      {
        name: 'ratio',
        when: ({ measure, ...data }) => isOneOf(data, measure, [data.ratio.value]),
        hint: (props) => (
          <>
            Ta réponse est-elle l'angle {tex`\widehat{${props.angle}}`}, ou {props.ratio.its}
            {'\u202f'}?
          </>
        ),
        choice: ({ ratio }) => `J'ai donné ${ratio.the} au lieu de l'angle`,
        tip: (props) => (
          <>
            Vérifie que ta réponse peut être un angle aigu{'\u00a0'}: entre {tex`0`} et{' '}
            {props.unit === 'degrees' ? tex`90^\circ` : tex`\frac{\pi}{2}`}.
          </>
        ),
        examples: [{ a: '4', b: '3', angle: 'A', measure: '1.33' }],
      },
    ],
    ask: (props) => (
      <p>
        Tu avais d'abord trouvé {tex`\widehat{${props.angle}} = ${props.measure}`}. D'où venait
        cette réponse{'\u202f'}?
      </p>
    ),
    guides: [
      {
        name: 'sides-of-angle',
        steps: (g) =>
          g
            .say(({ angle }) => <>Repérons les côtés vus de l'angle {tex`\widehat{${angle}}`}.</>)
            .use(sidesOfAngle)
            .say(({ angle }) => (
              <>Avec ces côtés, choisis l'égalité qui donne {tex`\widehat{${angle}}`}.</>
            ))
            .ask(AngleRelation, ({ measure, rounding, ...triangle }) => sameAngle(triangle))
            .say(({ angle }) => (
              <>Avec cette égalité, calcule à nouveau {tex`\widehat{${angle}}`}.</>
            )),
        examples: [{ a: '4', b: '3', angle: 'A', measure: '40' }],
      },
    ],
  }),
  migrations: [
    // Version 2 renamed the input `angle` to `measure`: the data's `angle` is the vertex.
    ({ data, state: { angle, ...state } }) => ({ data, state: { ...state, measure: angle } }),
  ],
  name: 'math/geometry/RightTriangleAngle',
})
