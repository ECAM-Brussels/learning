// Generated from CommonFactor.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
// helpers: copied from the .step file

/** What a page gives this exercise: the polynomial, `<CommonFactor expr="6x^2 + 4x" />`. */
export const CommonFactorData = {
  /** The polynomial whose terms share a factor, such as `6x^2 + 4x`. */
  expr: 'expr',
} as const

/**
 * The student's factor: a polynomial, such as `2x`.
 * 0 is refused before grading, with « 0 n'est un facteur d'aucun terme. », and doesn't count as a mistake.
 */
export const factorInput = v.pipeAsync(
  ...schemas.polynomial.pipe,
  v.checkAsync(async (factor) => !(await factor.isEqual(0)), "0 n'est un facteur d'aucun terme."),
)

/**
 * Whether the bracket left once the polynomial is divided by the student's factor still has a common factor:
 * the student's factor was then a common factor, but not the greatest.
 * For `6x^2 + 4x` divided by `2`, the bracket `3x^2 + 2x` still has `x`: true.
 * Divided by `3x`, a factor of one term only, the bracket `2x + \frac{4}{3}` isn't a polynomial: false.
 */
export async function keepsCommonFactor(bracket: Expression<'output'>) {
  const [polynomial, gcd] = await Promise.all([bracket.isPolynomial(), bracket.termsGcd()])
  return polynomial && !(await gcd.isEqual(1))
}
// end of helpers
import * as v from 'valibot'
import { schemas, type Expression } from '@learning/core'
/**
 * Asks for the greatest common factor of a polynomial's terms, or its opposite,
 * symbols included: `2x` for `6x^2 + 4x`, `ax` for `ax^2 + ax`.
 * The CAS computes it (`termsGcd`).
 * After a wrong answer, it shows the factoring that the answer gives, the bracket underlined,
 * and asks whether the bracket's terms still have a common factor (`2` for `6x^2 + 4x`)
 * or whether the answer is a factor of every term (`2x^2`, `3x`).
 * `Factor` uses it in its remediation.
 *
 * @example
 * <CommonFactor id="facteur-commun" expr="6x^2 + 4x" />
 */
export const CommonFactor = $createStep({
schema: { data: CommonFactorData, inputs: { attempt: factorInput } },
name: "math/algebra/CommonFactor",
skill: "algebra/factoring/common-factor",
compute: (v) => v.asked('greatest', (scope) => {
const greatest = scope.expr.termsGcd()
return greatest
}),
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Quel est le plus grand facteur commun à tous les termes de {$tex`${scope.expr}`}{'\u202f'}?</p>
<$Attempt>{scope.fields.attempt}</$Attempt>
</>)
},
feedback: $feedback({
compute: (v) => v.answered('bracket', (scope) => {
const bracket = scope.expr.divide(scope.attempt).expand()
return bracket
}),
guides: [
{ name: 'too-small', when: (scope) => (keepsCommonFactor(scope.bracket)), steps: (g) => g.say((scope) => <>
        {$tex.display`${scope.expr} = ${scope.attempt.asFactor()} \cdot \underbrace{\left(${scope.bracket}\right)}`} Les termes entre parenthèses ont-ils encore un facteur commun{'\u202f'}?</>), examples: [{ expr: '6x^2 + 4x', attempt: '2', }, ] }, 
{ name: 'not-a-factor', steps: (g) => g.say((scope) => <>
        {$tex.display`${scope.expr} = ${scope.attempt.asFactor()} \cdot \underbrace{\left(${scope.bracket}\right)}`} {$tex`${scope.attempt}`} est-il un facteur de chacun des termes{'\u202f'}?</>), examples: [{ expr: '6x^2 + 4x', attempt: '2x^2', }, { expr: '6x^2 + 4x', attempt: 'x + 1', }, ] }, 
],
}),
migrations: [({ data, state: { factor, ...state } }) => ({ data, state: { ...state, attempt: factor } }), ],
grade: async (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkModuleName<typeof scope>()('keepsCommonFactor')
return ((await Promise.resolve(scope.attempt.isEqual(scope.greatest))) || (await Promise.resolve(scope.attempt.isEqual(scope.greatest.negate())))
)
},
})
