import { Attempt, Coach } from '@learning/components'
import { createStep, describeRounding, expr, schemas, tex, type Expression } from '@learning/core'
import { createMemo, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import {
  AfterHint,
  findMistakes,
  Reflect,
  Scaffold,
  useHinted,
  type Mistake,
} from '../../WhichMistake'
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

/** Each ratio as a sentence names it after « J'ai donné ». */
const theRatio = { '\\tan': 'la tangente', '\\sin': 'le sinus', '\\cos': 'le cosinus' } as const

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
  const angle = (inverse: string, num: string, den: string) => {
    const ratio = expr(`\\frac{${num}}{${den}}`).subs(known(data))
    // A sine or cosine above 1 is no angle's.
    return inverse !== '\\arctan' && !(Math.abs(ratio.N()) <= 1)
      ? []
      : [inUnit(expr(`${inverse}\\left(x\\right)`).subs({ x: ratio }))]
  }
  const { fn, inverse, num, den } = data.ratio
  const others = Object.values(ratios).filter((ratio) => ratio.fn !== fn)
  const right = expr(data.unit === 'degrees' ? '90' : '\\frac{\\pi}{2}')
  const other = data.unit === 'degrees' ? 'radians' : 'degrés'
  return {
    swapped: {
      said: "J'ai confondu le côté opposé et le côté adjacent",
      doing: 'en confondant le côté opposé et le côté adjacent',
      gives: [right.subtract(data.answer), ...angle(inverse, den, num)].map(rounded),
      tip: "Conseil\u00a0: avant de choisir le rapport, marque sur la figure le côté opposé à l'angle, celui qui ne le touche pas.",
    },
    wrongRatio: {
      said: "J'ai pris le mauvais rapport\u00a0: sin, cos ou tan",
      doing: 'en prenant le mauvais rapport',
      gives: others
        .flatMap((ratio) => [...angle(ratio.inverse, num, den), ...angle(ratio.inverse, den, num)])
        .map(rounded),
      tip: "Conseil\u00a0: nomme sur la figure les deux côtés connus vus de l'angle, opposé, adjacent ou hypoténuse\u00a0: ce sont eux qui choisissent sin, cos ou tan.",
    },
    ratio: {
      said: `J'ai donné ${theRatio[fn]} au lieu de l'angle`,
      doing: `en donnant ${theRatio[fn]} au lieu de l'angle`,
      gives: [rounded(data.ratio.value)],
      tip: "Conseil\u00a0: sin, cos et tan donnent un rapport de côtés\u00a0; arcsin, arccos et arctan donnent l'angle.",
    },
    unit: {
      said: `Ma calculatrice était en ${other}`,
      doing: `avec ta calculatrice en ${other}`,
      gives: [rounded(data.unit === 'degrees' ? data.radians : data.radians.toDegrees())],
      tip: 'Conseil\u00a0: avant de calculer un angle, vérifie le mode de ta calculatrice.',
    },
  }
}

/**
 * Whether the angle comes from its ratio rounded first, to 0, 1 or 2 decimals, then its inverse taken:
 * the number of decimals the ratio was rounded to, if so.
 */
async function roundedRatio(data: Data, answer: Expression<'output'>, error: number) {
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
 * After the ratio rather than the angle, a near miss, « Presque ! » with a hint, and the question again.
 * After any other answer, the student picks the sides seen from the angle (`SidesOfAngle`),
 * then the equality they give (`AngleRelation`), then the question again.
 * Once right, the student says which mistake the first answer came from (`Reflect`), when one gives it,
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
        const none = {
          form: undefined as 'near' | 'far' | 'early' | 'unit' | undefined,
          decimals: 0,
          found: [] as string[],
          offered: {} as Record<string, Mistake>,
        }
        // Read before the first await, after which the step's props are no longer tracked.
        const { correct, data } = ctx
        const input = ctx.inputs.angle
        if (correct) return none
        const { answer, decimals, exact } = data
        const error = 10 ** -decimals
        // Within the rounding, the angle is right, but rounded badly or not exact.
        if (await input.isEqual(answer, error)) return { ...none, form: 'near' }
        if (!exact)
          for (let k = 0; k < decimals; k++)
            if (await input.isRoundingOf(answer, k)) return { ...none, form: 'far', decimals: k }
        if ((await roundedRatio(data, input, error)) !== undefined)
          return { ...none, form: 'early' }
        const mistakes = await findMistakes(input, answer, mistakesOf(data), {
          error,
        })
        return { ...none, ...mistakes, form: mistakes.found.includes('unit') ? 'unit' : undefined }
      },
      { name: 'right-triangle-angle-mistakes' },
    )
    const hinted = useHinted('RightTriangleAngle')
    const found = () => diagnosis().found
    return (
      <Show when={!ctx.correct}>
        <Switch
          fallback={
            <Scaffold>
              <Coach>Pas tout à fait. Repérons les côtés vus de l'angle {tex`${hat()}`}.</Coach>
              <SidesOfAngle triangle={ctx.data}>
                <Coach>Avec ces côtés, choisis l'égalité qui donne {tex`${hat()}`}.</Coach>
                <AngleRelation {...sameAngle(ctx.data)}>
                  <Coach>Avec cette égalité, calcule à nouveau {tex`${hat()}`}.</Coach>
                  <ctx.Self>
                    <Reflect name={hat()} answer={ctx.inputs.angle} mistakes={diagnosis()}>
                      {ctx.next}
                    </Reflect>
                  </ctx.Self>
                </AngleRelation>
              </SidesOfAngle>
            </Scaffold>
          }
        >
          <Match when={diagnosis().form === 'near'}>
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
          <Match when={diagnosis().form === 'far'}>
            <Coach>
              Presque{'\u202f'}! Tu as arrondi {describeRounding(diagnosis().decimals)}, mais il
              faut arrondir {describeRounding(ctx.data.decimals)}.
            </Coach>
            <ctx.Self />
          </Match>
          <Match when={diagnosis().form === 'early'}>
            <Coach>
              Presque{'\u202f'}! Tu as arrondi {ctx.data.ratio.its} avant de calculer l'angle
              {'\u00a0'}: garde sa valeur exacte, et n'arrondis que l'angle.
            </Coach>
            <ctx.Self />
          </Match>
          <Match when={diagnosis().form === 'unit'}>
            <Coach>
              Presque{'\u202f'}! Ta réponse est en{' '}
              {ctx.data.unit === 'degrees' ? 'radians' : 'degrés'}
              {'\u00a0'}: vérifie le mode de ta calculatrice.
            </Coach>
            <ctx.Self />
          </Match>
          <Match when={!hinted && found().includes('ratio')}>
            <Coach>
              Presque{'\u202f'}! Ta réponse est-elle l'angle {tex`${hat()}`}, ou{' '}
              {ctx.data.ratio.its}
              {'\u202f'}?
            </Coach>
            <AfterHint step="RightTriangleAngle">
              <ctx.Self />
            </AfterHint>
          </Match>
        </Switch>
      </Show>
    )
  },
})
