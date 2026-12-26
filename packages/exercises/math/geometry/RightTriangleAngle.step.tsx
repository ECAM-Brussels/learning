// Generated from RightTriangleAngle.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
// helpers: copied from the .step file

/**
 * What a page gives this exercise: a right triangle by two of its sides and its vertices, and the acute angle asked,
 * `<RightTriangleAngle a="3" b="4" vertices="ABC" angle="A" />`, which asks for `\widehat{A} \approx 36,9°`;
 * then the unit (`unit`, degrees by default), the decimals (`decimals`, 1 by default), or an exact answer (`exact`).
 * The exercise finds the ratio the two known sides give, here the tangent.
 * Data that give no such angle are refused, with a message for the teacher.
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

export type Data = v.InferOutput<typeof RightTriangleAngleData>

/** The question, with the angle asked in radians (`radians`) and as expected, in the unit asked (`expected`). */
export type Question = Data & { radians: Expression<'output'>; expected: Expression<'output'> }

/** The angle in the unit asked, from its measure in radians. */
const inUnit = (data: Data, radians: Expression<'output'>) =>
  data.unit === 'degrees' ? radians.toDegrees() : radians

/** The angle asked, in radians, from the two known sides: `\arctan(\frac{3}{4})` at `A` for the legs `BC = 3` and `AC = 4`. */
export const computeRadians = (data: Data) =>
  expr(`${data.ratio.inverse}\\left(\\frac{${data.ratio.num}}{${data.ratio.den}}\\right)`).subs(
    known(data),
  )

/** A right angle in the unit asked: `90` in degrees, `\frac{\pi}{2}` in radians. */
export const rightAngle = (unit: Data['unit']) =>
  expr(unit === 'degrees' ? '90' : '\\frac{\\pi}{2}')

/** The wrong angles of a student who swaps the opposite and adjacent sides, the ratio upside down: `\arctan(\frac{4}{3})` rather than `\arctan(\frac{3}{4})`. */
export const findSwappedSidesAngles = (data: Data) =>
  angleFrom(data, data.ratio.inverse, data.ratio.den, data.ratio.num)

/** A number rounded to so many decimals: `36,87` to 1 decimal is `36,9`. */
export const roundTo = (value: Expression<'output'>, decimals: number) => expr(value.N(decimals))

/** The angle a ratio of two sides gives, in the unit asked: `\arcsin(\frac{3}{5})`; none when a sine or a cosine would be above 1. */
export const angleFrom = (data: Data, inverse: string, num: string, den: string) => {
  const ratio = expr(`\\frac{${num}}{${den}}`).subs(known(data))
  return inverse !== '\\arctan' && !(Math.abs(ratio.N()) <= 1)
    ? []
    : [inUnit(data, expr(`${inverse}\\left(x\\right)`).subs({ x: ratio }))]
}

/** How close an answer must be to count, from the decimals asked. */
const errorFor = (data: Data) => 10 ** -data.decimals

/** To how many decimals, fewer than asked, the student rounded the angle: 0 for `37` when `36,9` is asked; `53` counts as `53,0`. */
export async function findRounding({
  attempt,
  ...data
}: Question & { attempt: Expression<'output'> }) {
  for (let k = 0; k < (data.exact ? 0 : data.decimals); k++)
    if (
      Math.abs(attempt.N() - data.expected.N(k)) < 1e-9 ||
      (await attempt.isRoundingOf(data.expected, k))
    )
      return k
  return null
}

/** Whether the student rounded the angle to fewer decimals than asked: `37` when `36,9` is asked. */
export const isRoundedToFewer = async (data: Question & { attempt: Expression<'output'> }) =>
  (await findRounding(data)) !== null

/** Whether the student rounded the ratio before finding the angle: `\arctan(0,8) = 38,7°` rather than `\arctan(\frac{3}{4}) = 36,9°`. */
export const isFromRoundedRatio = async (data: Question & { attempt: Expression<'output'> }) =>
  (await findRatioRounding(data, data.attempt)) !== undefined

/** To how many decimals the student rounded the ratio before finding the angle, 0, 1 or 2; none when the angle doesn't come from a rounded ratio. */
export async function findRatioRounding(data: Question, answer: Expression<'output'>) {
  const error = errorFor(data)
  const value = data.ratio.value.N()
  for (const k of [0, 1, 2]) {
    const ratio = Math.round(value * 10 ** k) / 10 ** k
    if (ratio === value || (data.ratio.fn !== '\\tan' && Math.abs(ratio) > 1)) continue
    const radians = expr(`${data.ratio.inverse}\\left(x\\right)`).subs({ x: expr(ratio) })
    const angle = data.unit === 'degrees' ? radians.toDegrees() : radians
    if (!(await angle.isEqual(data.expected, error)) && (await answer.isEqual(angle, error)))
      return k
  }
}

/** The wrong angles of a student who uses another ratio than the right one with the two known sides: `\arcsin(\frac{3}{4})` for the legs 3 and 4. */
export const findOtherRatioAngles = (data: Data) =>
  Object.values(ratios)
    .filter((ratio) => ratio.fn !== data.ratio.fn)
    .flatMap((ratio) => [
      ...angleFrom(data, ratio.inverse, data.ratio.num, data.ratio.den),
      ...angleFrom(data, ratio.inverse, data.ratio.den, data.ratio.num),
    ])

/** How to round to so many decimals, in words, for what the coach says: « garder un chiffre après la virgule, en regardant le suivant » for 1. */
export const describeRoundingRule = (decimals: number) =>
  decimals === 0
    ? "prendre l'entier le plus proche"
    : `garder ${decimals === 1 ? 'un chiffre' : `${decimals} chiffres`} après la virgule, en regardant le suivant`
// end of helpers
import * as v from 'valibot'
import { describeRounding, gives, schemas, expr, type Expression } from '@learning/core'
import { RightTriangleFigure, known } from './RightTriangle'
import { sameAngle, AngleRelation, sidesOfAngle, angleTriangleEntries, completeAngle, ratios } from './TrigonometricRatios.step.tsx'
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
export const RightTriangleAngle = $createStep({
schema: { data: RightTriangleAngleData, inputs: { attempt: schemas.expr } },
name: "math/geometry/RightTriangleAngle",
skill: "geometry/trigonometry/angle",
compute: (v) => v.asked('radians', (scope) => {
const radians = computeRadians(scope)
return radians
}).asked('expected', (scope) => {
const expected = scope.unit === 'degrees' ? scope.radians.toDegrees() : scope.radians
return expected
}).asked('otherAngle', (scope) => {
const otherAngle = rightAngle(scope.unit).subtract(scope.expected)
return otherAngle
}).asked('unitWords', (scope) => {
const unitWords = scope.unit === 'degrees' ? 'en degrés' : 'en radians'
return unitWords
}).asked('unitMark', (scope) => {
const unitMark = scope.unit === 'degrees' ? '^\\circ' : '\\,\\text{rad}'
return unitMark
}).asked('otherUnit', (scope) => {
const otherUnit = scope.unit === 'degrees' ? 'radians' : 'degrés'
return otherUnit
}).asked('inOtherUnit', (scope) => {
const inOtherUnit = scope.unit === 'degrees' ? scope.radians : scope.radians.toDegrees()
return inOtherUnit
}).asked('calculatorMode', (scope) => {
const calculatorMode = scope.unit === 'degrees' ? 'DEG' : 'RAD'
return calculatorMode
}).asked('tolerance', (scope) => {
const tolerance = 10 ** -scope.decimals
return tolerance
}),
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Le triangle {$tex`${scope.vertices}`} est rectangle en {$tex`${scope.vertices[2]}`}.</p>
{(scope.exact) ? <><p>Calcule la valeur exacte de l'angle {$tex`\widehat{${scope.angle}}`}, {scope.unitWords}.</p>
</> : <><p>Calcule la mesure de l'angle {$tex`\widehat{${scope.angle}}`}, {scope.unitWords}, arrondie {describeRounding(scope.decimals)}.</p>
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
<$Attempt>{$tex`\widehat{${scope.angle}} =`} {scope.fields.attempt}{$tex`${scope.unitMark}`}</$Attempt>
</>)
},
feedback: $feedback({
compute: (v) => v.answered('roundedTo', (scope) => {
const roundedTo = findRounding(scope)
return roundedTo
}),
answer: (scope) => ({ attempt: scope.expected }),
correctExamples: [{ b: '5', c: '13', angle: 'B', unit: 'radians', attempt: '\\arcsin(\\frac{5}{13})' }, ],
ask: (scope) => <>Tu avais d'abord trouvé {$tex`\widehat{${scope.angle}} = ${scope.attempt}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ name: 'not-rounded', when: (scope) => (scope.attempt.isEqual(scope.expected, scope.tolerance)), tell: (scope) => <>{(scope.exact) ? <>Ta réponse est une valeur approchée de {$tex`\widehat{${scope.angle}}`}, mais il faut sa valeur exacte.</> : <>Il faut l'arrondir {describeRounding(scope.decimals)}.</>}</>, tellAgain: (scope) => <>{(scope.exact) ? <>Écris {$tex`\widehat{${scope.angle}}`} sans l'arrondir{'\u00a0'}: avec {$tex`${scope.ratio.inverse}`}, ou comme un angle remarquable.</> : <>Arrondir {describeRounding(scope.decimals)}, c'est {describeRoundingRule(scope.decimals)}{'\u00a0'}: {$tex`${roundTo(scope.expected, scope.decimals + 2)}\ldots`} devient {$tex`${roundTo(scope.expected, scope.decimals)}`}.</>}</>, examples: [{ a: '4', b: '3', angle: 'A', attempt: '53.13', }, ] }, 
{ name: 'rounded-to-fewer', when: (scope) => (isRoundedToFewer(scope)), tell: (scope) => <>Tu as arrondi {describeRounding(scope.roundedTo ?? 0)}, mais il faut arrondir {describeRounding(scope.decimals)}.</>, examples: [{ a: '4', b: '3', angle: 'A', attempt: '53', }, ] }, 
{ name: 'ratio-rounded', when: (scope) => (isFromRoundedRatio(scope)), tell: (scope) => <>Tu as arrondi {scope.ratio.its} avant de calculer l'angle{'\u00a0'}: garde sa valeur exacte, et n'arrondis que l'angle.</>, examples: [{ a: '4', b: '3', angle: 'A', attempt: '52.4', }, ] }, 
{ name: 'other-unit', when: (scope) => (gives(scope.attempt, [scope.inOtherUnit], { error: scope.tolerance })), tell: (scope) => <>Ta réponse est en {scope.otherUnit}{'\u00a0'}: vérifie le mode de ta calculatrice.</>, tellAgain: (scope) => <>Ta calculatrice est toujours en {scope.otherUnit}{'\u00a0'}: passe-la en mode {scope.calculatorMode}, puis calcule à nouveau.</>, examples: [{ a: '4', b: '3', angle: 'A', attempt: '0.93', }, ] }, 
{ name: 'opposite-adjacent', when: (scope) => (gives(scope.attempt, [scope.otherAngle, ...findSwappedSidesAngles(scope)], { error: scope.tolerance, except: scope.expected })), description: (scope) => <>J'ai confondu le côté opposé et le côté adjacent</>, tip: (scope) => <>Avant de choisir le rapport, marque sur la figure le côté opposé à l'angle, celui qui ne le touche pas.</>, examples: [{ a: '4', b: '3', angle: 'A', attempt: '36.9', }, ] }, 
{ name: 'wrong-ratio', when: (scope) => (gives(scope.attempt, findOtherRatioAngles(scope), { error: scope.tolerance, except: scope.expected })), description: (scope) => <>J'ai pris le mauvais rapport{'\u00a0'}: {$tex`\sin`}, {$tex`\cos`} ou {$tex`\tan`}</>, tip: (scope) => <>Nomme sur la figure les deux côtés connus vus de l'angle, opposé, adjacent ou hypoténuse. Ce sont eux qui choisissent {$tex`\sin`}, {$tex`\cos`} ou {$tex`\tan`}.</>, examples: [{ a: '4', b: '3', angle: 'A', attempt: '48.6', }, ] }, 
{ name: 'ratio', when: (scope) => (gives(scope.attempt, [scope.ratio.value], { error: scope.tolerance, except: scope.expected })), description: (scope) => <>J'ai donné {scope.ratio.the} au lieu de l'angle</>, hint: (scope) => <>Ta réponse est-elle l'angle {$tex`\widehat{${scope.angle}}`}, ou {scope.ratio.its}{'\u202f'}?</>, tip: (scope) => <>Vérifie que ta réponse peut être un angle aigu{'\u00a0'}: entre {$tex`0`} et {$tex`${rightAngle(scope.unit)}${scope.unitMark}`}.</>, examples: [{ a: '4', b: '3', angle: 'A', attempt: '1.33', }, ] }, 
],
guides: [
{ name: 'sides-of-angle', steps: (g) => g.say((scope) => <>Repérons les côtés vus de l'angle {$tex`\widehat{${scope.angle}}`}.</>).use(sidesOfAngle).say((scope) => <>Avec ces côtés, choisis l'égalité qui donne {$tex`\widehat{${scope.angle}}`}.</>).ask(AngleRelation, (scope) => (sameAngle(scope))).say((scope) => <>Avec cette égalité, calcule à nouveau {$tex`\widehat{${scope.angle}}`}.</>), examples: [{ a: '4', b: '3', angle: 'A', attempt: '40', }, ] }, 
],
}),
migrations: [({ data, state: { angle, ...state } }) => ({ data, state: { ...state, measure: angle } }), ({ data, state: { measure, ...state } }) => ({ data, state: { ...state, attempt: measure } }), ],
grade: async (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkAlias<typeof scope>()('triangle')
$checkModuleName<typeof scope>()('computeRadians')
$checkModuleName<typeof scope>()('rightAngle')
$checkModuleName<typeof scope>()('describeRounding')
$checkModuleName<typeof scope>()('findRounding')
$checkModuleName<typeof scope>()('describeRoundingRule')
$checkModuleName<typeof scope>()('roundTo')
$checkModuleName<typeof scope>()('isRoundedToFewer')
$checkModuleName<typeof scope>()('isFromRoundedRatio')
$checkModuleName<typeof scope>()('gives')
$checkModuleName<typeof scope>()('findSwappedSidesAngles')
$checkModuleName<typeof scope>()('findOtherRatioAngles')
$checkModuleName<typeof scope>()('sameAngle')
return (
    scope.exact
      ? (await Promise.resolve(scope.attempt.isExact())) && (await Promise.resolve(scope.attempt.isEqual(scope.expected)))
      : (await Promise.resolve(scope.attempt.isExact()))
        ? scope.attempt.isEqual(scope.expected)
        : scope.attempt.isRoundingOf(scope.expected, scope.decimals)
)
},
})
