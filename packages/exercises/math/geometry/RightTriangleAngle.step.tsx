// Generated from RightTriangleAngle.step by @learning/step: edit that file, then run `bun run steps`.
import * as $step from '@learning/core'
import * as $components from '@learning/components'
import { describeRounding, expr, type Expression, gives, schemas } from '@learning/core'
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
 * then, filled in once, the third side, the ratio the known sides give and the vertex of the other acute angle,
 * as for the steps of `TrigonometricRatios`.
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
    if (typeof triangle !== 'string') return triangle
    addIssue({ message: `${triangle} of RightTriangleAngle` })
    return NEVER
  }),
)
type Data = v.InferOutput<typeof RightTriangleAngleData>
/** The data, with the angle asked: in radians, and as expected, in the unit asked. */
type Question = Data & { radians: Expression<'output'>; expected: Expression<'output'> }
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
const isOneOf = (data: Question, measure: Expression<'output'>, values: Expression<'output'>[]) =>
  gives(measure, values, { error: errorFor(data), except: data.expected })
/** To how many decimals, fewer than asked, the answer rounds the angle, written with zeros or not: 53,0 for 53. */
async function findRounding({ attempt, ...data }: Question & { attempt: Expression<'output'> }) {
  for (let k = 0; k < (data.exact ? 0 : data.decimals); k++)
    if (
      Math.abs(attempt.N() - data.expected.N(k)) < 1e-9 ||
      (await attempt.isRoundingOf(data.expected, k))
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
async function roundedRatio(data: Question, answer: Expression<'output'>) {
  const error = errorFor(data)
  const value = data.ratio.value.N()
  for (const k of [0, 1, 2]) {
    const ratio = Math.round(value * 10 ** k) / 10 ** k
    if (ratio === value || (data.ratio.fn !== '\\tan' && Math.abs(ratio) > 1)) continue
    const radians = expr(`${data.ratio.inverse}\\left(x\\right)`).subs({ x: expr(ratio) })
    const angle = data.unit === 'degrees' ? radians.toDegrees() : radians
    if (!(await angle.isEqual(data.expected, error)) && (await answer.isEqual(angle, error))) return k
  }
}
/** The angles that the other ratios than the right one give from the two sides known, either way up. */
const findOtherRatioAngles = (data: Data) =>
  Object.values(ratios)
    .filter((ratio) => ratio.fn !== data.ratio.fn)
    .flatMap((ratio) => [
      ...angleFrom(data, ratio.inverse, data.ratio.num, data.ratio.den),
      ...angleFrom(data, ratio.inverse, data.ratio.den, data.ratio.num),
    ])
/** How to round to `decimals` decimals, in words. */
const describeRoundingRule = (decimals: number) =>
  decimals === 0
    ? "prendre l'entier le plus proche"
    : `garder ${decimals === 1 ? 'un chiffre' : `${decimals} chiffres`} après la virgule, en regardant le suivant`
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
export const RightTriangleAngle = $step.createStep({
schema: { data: RightTriangleAngleData, inputs: { attempt: schemas.expr } },
name: "math/geometry/RightTriangleAngle",
skill: "geometry/trigonometry/angle",
compute: (v) => v.asked('radians', (scope) => {
const radians = expr(`${scope.ratio.inverse}\\left(\\frac{${scope.ratio.num}}{${scope.ratio.den}}\\right)`).subs(known(scope))
return radians
}).asked('expected', (scope) => {
const expected = scope.unit === 'degrees' ? scope.radians.toDegrees() : scope.radians
return expected
}).asked('complement', (scope) => {
const complement = expr(scope.unit === 'degrees' ? '90' : '\\frac{\\pi}{2}').subtract(scope.expected)
return complement
}).asked('unitWords', (scope) => {
const unitWords = scope.unit === 'degrees' ? 'en degrés' : 'en radians'
return unitWords
}).asked('unitMark', (scope) => {
const unitMark = scope.unit === 'degrees' ? '^\\circ' : '\\,\\text{rad}'
return unitMark
}),
prompt: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
{(scope.exact) ? <><p>Le triangle {$step.tex`${scope.vertices}`} est rectangle en {$step.tex`${scope.vertices[2]}`}.
      Calcule la valeur exacte de l'angle {$step.tex`\widehat{${scope.angle}}`}, {scope.unitWords}.</p>
</> : <><p>Le triangle {$step.tex`${scope.vertices}`} est rectangle en {$step.tex`${scope.vertices[2]}`}.
      Calcule la mesure de l'angle {$step.tex`\widehat{${scope.angle}}`}, {scope.unitWords}, arrondie {describeRounding(scope.decimals)}.</p>
</>}
<RightTriangleFigure
      a={scope.a}
      b={scope.b}
      c={scope.c}
      ask={scope.at}
      sides={scope.sides}
      vertices={scope.vertices}
      rotation={scope.rotation}
    />
<$components.Attempt>{$step.tex`\widehat{${scope.angle}} =`} {scope.fields.attempt}{$step.tex`${scope.unitMark}`}</$components.Attempt>
</>)
},
feedback: $step.feedback({
compute: (v) => v.answered('rounding', (scope) => {
const rounding = findRounding(scope)
return rounding
}),
answer: (scope) => ({ attempt: scope.expected }),
correctExamples: [{ b: '5', c: '13', angle: 'B', unit: 'radians', attempt: '\\arcsin(\\frac{5}{13})' }, ],
ask: (scope) => <>Tu avais d'abord trouvé {$step.tex`\widehat{${scope.angle}} = ${scope.attempt}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ name: 'not-rounded', when: (scope) => (scope.attempt.isEqual(scope.expected, errorFor(scope))), tell: (scope) => <>{(scope.exact) ? <>Ta réponse est une valeur approchée de {$step.tex`\widehat{${scope.angle}}`}, mais il faut sa valeur exacte.</> : <>Il faut l'arrondir {describeRounding(scope.decimals)}.</>}</>, tellAgain: (scope) => <>{(scope.exact) ? <>Écris {$step.tex`\widehat{${scope.angle}}`} sans l'arrondir{'\u00a0'}: avec {$step.tex`${scope.ratio.inverse}`}, ou comme un angle remarquable.</> : <>Arrondir {describeRounding(scope.decimals)}, c'est {describeRoundingRule(scope.decimals)}{'\u00a0'}: {$step.tex`${expr(scope.expected.N(scope.decimals + 2))}\ldots`} devient {$step.tex`${expr(scope.expected.N(scope.decimals))}`}.</>}</>, examples: [{ a: '4', b: '3', angle: 'A', attempt: '53.13', }, ] }, 
{ name: 'rounded-to-fewer', when: async (scope) => ((await findRounding(scope)) !== null), tell: (scope) => <>Tu as arrondi {describeRounding(scope.rounding ?? 0)}, mais il faut arrondir {describeRounding(scope.decimals)}.</>, examples: [{ a: '4', b: '3', angle: 'A', attempt: '53', }, ] }, 
{ name: 'ratio-rounded', when: async (scope) => ((await roundedRatio(scope, scope.attempt)) !== undefined), tell: (scope) => <>Tu as arrondi {scope.ratio.its} avant de calculer l'angle{'\u00a0'}: garde sa valeur exacte, et n'arrondis que l'angle.</>, examples: [{ a: '4', b: '3', angle: 'A', attempt: '52.4', }, ] }, 
{ name: 'other-unit', when: (scope) => (gives(scope.attempt, [scope.unit === 'degrees' ? scope.radians : scope.radians.toDegrees()], { error: errorFor(scope) })), tell: (scope) => <>Ta réponse est en {otherUnit(scope)}{'\u00a0'}: vérifie le mode de ta calculatrice.</>, tellAgain: (scope) => <>Ta calculatrice est toujours en {otherUnit(scope)}{'\u00a0'}: passe-la en mode {(scope.unit === 'degrees' ? 'DEG' : 'RAD')}, puis calcule à nouveau.</>, examples: [{ a: '4', b: '3', angle: 'A', attempt: '0.93', }, ] }, 
{ name: 'opposite-adjacent', when: (scope) => (isOneOf(scope, scope.attempt, [scope.complement, ...angleFrom(scope, scope.ratio.inverse, scope.ratio.den, scope.ratio.num)])), choice: (scope) => <>J'ai confondu le côté opposé et le côté adjacent</>, tip: (scope) => <>Avant de choisir le rapport, marque sur la figure le côté opposé à l'angle, celui qui ne le touche pas.</>, examples: [{ a: '4', b: '3', angle: 'A', attempt: '36.9', }, ] }, 
{ name: 'wrong-ratio', when: (scope) => (isOneOf(scope, scope.attempt, findOtherRatioAngles(scope))), choice: (scope) => <>J'ai pris le mauvais rapport{'\u00a0'}: {$step.tex`\sin`}, {$step.tex`\cos`} ou {$step.tex`\tan`}</>, tip: (scope) => <>Nomme sur la figure les deux côtés connus vus de l'angle, opposé, adjacent ou hypoténuse. Ce sont eux qui choisissent {$step.tex`\sin`}, {$step.tex`\cos`} ou {$step.tex`\tan`}.</>, examples: [{ a: '4', b: '3', angle: 'A', attempt: '48.6', }, ] }, 
{ name: 'ratio', when: (scope) => (isOneOf(scope, scope.attempt, [scope.ratio.value])), hint: (scope) => <>Ta réponse est-elle l'angle {$step.tex`\widehat{${scope.angle}}`}, ou {scope.ratio.its}{'\u202f'}?</>, choice: (scope) => <>J'ai donné {scope.ratio.the} au lieu de l'angle</>, tip: (scope) => <>Vérifie que ta réponse peut être un angle aigu{'\u00a0'}: entre {$step.tex`0`} et {$step.tex`${(scope.unit === 'degrees' ? '90^\\circ' : '\\frac{\\pi}{2}')}`}.</>, examples: [{ a: '4', b: '3', angle: 'A', attempt: '1.33', }, ] }, 
],
guides: [
{ name: 'sides-of-angle', steps: (g) => g.say((scope) => <>Repérons les côtés vus de l'angle {$step.tex`\widehat{${scope.angle}}`}.</>).use(sidesOfAngle).say((scope) => <>Avec ces côtés, choisis l'égalité qui donne {$step.tex`\widehat{${scope.angle}}`}.</>).ask(AngleRelation, (scope) => (sameAngle(scope))).say((scope) => <>Avec cette égalité, calcule à nouveau {$step.tex`\widehat{${scope.angle}}`}.</>), examples: [{ a: '4', b: '3', angle: 'A', attempt: '40', }, ] }, 
],
}),
migrations: [({ data, state: { angle, ...state } }) => ({ data, state: { ...state, measure: angle } }), ({ data, state: { measure, ...state } }) => ({ data, state: { ...state, attempt: measure } }), ],
grade: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.inputs, ctx.computed)
$step.checkModuleName<typeof scope>()('expr')
$step.checkModuleName<typeof scope>()('known')
$step.checkModuleName<typeof scope>()('describeRounding')
$step.checkModuleName<typeof scope>()('findRounding')
$step.checkModuleName<typeof scope>()('errorFor')
$step.checkModuleName<typeof scope>()('describeRoundingRule')
$step.checkModuleName<typeof scope>()('roundedRatio')
$step.checkModuleName<typeof scope>()('gives')
$step.checkModuleName<typeof scope>()('otherUnit')
$step.checkModuleName<typeof scope>()('isOneOf')
$step.checkModuleName<typeof scope>()('angleFrom')
$step.checkModuleName<typeof scope>()('findOtherRatioAngles')
$step.checkModuleName<typeof scope>()('sameAngle')
return (
    scope.exact
      ? [scope.attempt.isExact(), scope.attempt.isEqual(scope.expected)]
      : scope.attempt.isExact()
        ? scope.attempt.isEqual(scope.expected)
        : scope.attempt.isRoundingOf(scope.expected, scope.decimals)
)
},
})
