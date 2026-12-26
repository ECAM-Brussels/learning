// Generated from RightTriangleAngle.step by @learning/step: edit that file, then run `bun run steps`.
import * as $step from '@learning/core'
import * as $components from '@learning/components'
import { describeRounding, expr, gives, schemas } from '@learning/core'
import { known, RightTriangleFigure } from './RightTriangle'
import { AngleRelation, sameAngle, sidesOfAngle } from './TrigonometricRatios'
import {
  RightTriangleAngleData,
  angleFrom,
  describeRoundingRule,
  findOtherRatioAngles,
  findRounding,
  findRatioRounding,
} from './RightTriangleAngle.helpers'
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
}).asked('otherUnit', (scope) => {
const otherUnit = scope.unit === 'degrees' ? 'radians' : 'degrés'
return otherUnit
}).asked('tolerance', (scope) => {
const tolerance = 10 ** -scope.decimals
return tolerance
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
{ name: 'not-rounded', when: (scope) => (scope.attempt.isEqual(scope.expected, scope.tolerance)), tell: (scope) => <>{(scope.exact) ? <>Ta réponse est une valeur approchée de {$step.tex`\widehat{${scope.angle}}`}, mais il faut sa valeur exacte.</> : <>Il faut l'arrondir {describeRounding(scope.decimals)}.</>}</>, tellAgain: (scope) => <>{(scope.exact) ? <>Écris {$step.tex`\widehat{${scope.angle}}`} sans l'arrondir{'\u00a0'}: avec {$step.tex`${scope.ratio.inverse}`}, ou comme un angle remarquable.</> : <>Arrondir {describeRounding(scope.decimals)}, c'est {describeRoundingRule(scope.decimals)}{'\u00a0'}: {$step.tex`${expr(scope.expected.N(scope.decimals + 2))}\ldots`} devient {$step.tex`${expr(scope.expected.N(scope.decimals))}`}.</>}</>, examples: [{ a: '4', b: '3', angle: 'A', attempt: '53.13', }, ] }, 
{ name: 'rounded-to-fewer', when: async (scope) => ((await findRounding(scope)) !== null), tell: (scope) => <>Tu as arrondi {describeRounding(scope.rounding ?? 0)}, mais il faut arrondir {describeRounding(scope.decimals)}.</>, examples: [{ a: '4', b: '3', angle: 'A', attempt: '53', }, ] }, 
{ name: 'ratio-rounded', when: async (scope) => ((await findRatioRounding(scope, scope.attempt)) !== undefined), tell: (scope) => <>Tu as arrondi {scope.ratio.its} avant de calculer l'angle{'\u00a0'}: garde sa valeur exacte, et n'arrondis que l'angle.</>, examples: [{ a: '4', b: '3', angle: 'A', attempt: '52.4', }, ] }, 
{ name: 'other-unit', when: (scope) => (gives(scope.attempt, [scope.unit === 'degrees' ? scope.radians : scope.radians.toDegrees()], { error: scope.tolerance })), tell: (scope) => <>Ta réponse est en {scope.otherUnit}{'\u00a0'}: vérifie le mode de ta calculatrice.</>, tellAgain: (scope) => <>Ta calculatrice est toujours en {scope.otherUnit}{'\u00a0'}: passe-la en mode {(scope.unit === 'degrees' ? 'DEG' : 'RAD')}, puis calcule à nouveau.</>, examples: [{ a: '4', b: '3', angle: 'A', attempt: '0.93', }, ] }, 
{ name: 'opposite-adjacent', when: (scope) => (gives(scope.attempt, [scope.complement, ...angleFrom(scope, scope.ratio.inverse, scope.ratio.den, scope.ratio.num)], { error: scope.tolerance, except: scope.expected })), choice: (scope) => <>J'ai confondu le côté opposé et le côté adjacent</>, tip: (scope) => <>Avant de choisir le rapport, marque sur la figure le côté opposé à l'angle, celui qui ne le touche pas.</>, examples: [{ a: '4', b: '3', angle: 'A', attempt: '36.9', }, ] }, 
{ name: 'wrong-ratio', when: (scope) => (gives(scope.attempt, findOtherRatioAngles(scope), { error: scope.tolerance, except: scope.expected })), choice: (scope) => <>J'ai pris le mauvais rapport{'\u00a0'}: {$step.tex`\sin`}, {$step.tex`\cos`} ou {$step.tex`\tan`}</>, tip: (scope) => <>Nomme sur la figure les deux côtés connus vus de l'angle, opposé, adjacent ou hypoténuse. Ce sont eux qui choisissent {$step.tex`\sin`}, {$step.tex`\cos`} ou {$step.tex`\tan`}.</>, examples: [{ a: '4', b: '3', angle: 'A', attempt: '48.6', }, ] }, 
{ name: 'ratio', when: (scope) => (gives(scope.attempt, [scope.ratio.value], { error: scope.tolerance, except: scope.expected })), hint: (scope) => <>Ta réponse est-elle l'angle {$step.tex`\widehat{${scope.angle}}`}, ou {scope.ratio.its}{'\u202f'}?</>, choice: (scope) => <>J'ai donné {scope.ratio.the} au lieu de l'angle</>, tip: (scope) => <>Vérifie que ta réponse peut être un angle aigu{'\u00a0'}: entre {$step.tex`0`} et {$step.tex`${(scope.unit === 'degrees' ? '90^\\circ' : '\\frac{\\pi}{2}')}`}.</>, examples: [{ a: '4', b: '3', angle: 'A', attempt: '1.33', }, ] }, 
],
guides: [
{ name: 'sides-of-angle', steps: (g) => g.say((scope) => <>Repérons les côtés vus de l'angle {$step.tex`\widehat{${scope.angle}}`}.</>).use(sidesOfAngle).say((scope) => <>Avec ces côtés, choisis l'égalité qui donne {$step.tex`\widehat{${scope.angle}}`}.</>).ask(AngleRelation, (scope) => (sameAngle(scope))).say((scope) => <>Avec cette égalité, calcule à nouveau {$step.tex`\widehat{${scope.angle}}`}.</>), examples: [{ a: '4', b: '3', angle: 'A', attempt: '40', }, ] }, 
],
}),
migrations: [({ data, state: { angle, ...state } }) => ({ data, state: { ...state, measure: angle } }), ({ data, state: { measure, ...state } }) => ({ data, state: { ...state, attempt: measure } }), ],
grade: async (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.inputs, ctx.computed)
$step.checkModuleName<typeof scope>()('expr')
$step.checkModuleName<typeof scope>()('known')
$step.checkModuleName<typeof scope>()('describeRounding')
$step.checkModuleName<typeof scope>()('findRounding')
$step.checkModuleName<typeof scope>()('describeRoundingRule')
$step.checkModuleName<typeof scope>()('findRatioRounding')
$step.checkModuleName<typeof scope>()('gives')
$step.checkModuleName<typeof scope>()('angleFrom')
$step.checkModuleName<typeof scope>()('findOtherRatioAngles')
$step.checkModuleName<typeof scope>()('sameAngle')
return (
    scope.exact
      ? [scope.attempt.isExact(), scope.attempt.isEqual(scope.expected)]
      : (await scope.attempt.isExact())
        ? scope.attempt.isEqual(scope.expected)
        : scope.attempt.isRoundingOf(scope.expected, scope.decimals)
)
},
})
