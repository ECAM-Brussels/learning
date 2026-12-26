// Generated from FactorFromRoot.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
// helpers: copied from the .step file

/**
 * What a page gives this exercise: a root and the variable,
 * `<FactorFromRoot root="2" variable="x" />`, which asks for `x - 2`.
 */
export const FactorFromRootData = {
  /** The root, such as `2` or `\frac{1}{2}`. */
  root: 'expr',
  /** The variable of the factor, such as `x`. */
  variable: v.string(),
} as const

/**
 * The degree of the student's factor in the variable: 1 for `2x - 1`, 2 for `x^2 - 4`.
 * 0 has no degree (`-Infinity`), and an answer that isn't a polynomial, such as `\frac{1}{x}`, has none either (`null`).
 */
export const findDegree = (factor: Expression<'output'>, variable: string) =>
  factor.degree(variable).then(
    (degree) => degree,
    () => null,
  )
// end of helpers
import * as v from 'valibot'
import { tex, type Expression } from '@learning/core'
/**
 * Asks for a factor of the first degree in a variable associated with a root:
 * `x - 2` for the root `2`, and `2x - 1` as well as `x - 1/2` for the root `1/2`.
 * After a factor of another degree, its degree is shown;
 * after one that isn't 0 at the root, the calculation of its value there, step by step.
 * `Factor` uses it in its remediation.
 *
 * @example
 * <FactorFromRoot id="facteur" root="2" variable="x" />
 */
export const FactorFromRoot = $createStep({
schema: { data: FactorFromRootData, inputs: { attempt: 'polynomial' } },
name: "math/algebra/FactorFromRoot",
skill: "algebra/factoring/factor-of-root",
compute: (v) => v.answered('degree', (scope) => {
const degree = findDegree(scope.attempt, scope.variable)
return degree
}).answered('vanishes', (scope) => {
const vanishes = scope.attempt.checkRoot(scope.root, scope.variable)
return vanishes
}),
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Quel facteur du premier degré en {$tex`${scope.variable}`} est associé à la racine <strong>{$tex`${scope.root}`}</strong>{'\u202f'}?</p>
<$Attempt>{scope.fields.attempt}</$Attempt>
</>)
},
feedback: $feedback({
guides: [
{ name: 'not-zero-at-root', when: (scope) => (scope.degree === 1), steps: (g) => g.say((scope) => <>
        <p>Le facteur associé à la racine {$tex`${scope.root}`} doit s'annuler en {$tex`${scope.variable} = ${scope.root}`}. Or, en remplaçant {$tex`${scope.variable}`} par {$tex`${scope.root}`} dans {$tex`${scope.attempt}`}, on obtient</p>
        {(tex.steps(scope.attempt.subs({ [scope.variable]: scope.root }).steps(), '\\neq 0'))}</>), examples: [{ root: '2', variable: 'x', attempt: '2x + 1', }, { root: '-1', variable: 'x', attempt: '2x - 1' }, ] }, 
{ name: 'other-degree', when: (scope) => (Number.isFinite(scope.degree)), steps: (g) => g.say((scope) => <>Ta réponse est de degré {scope.degree} en {$tex`${scope.variable}`}, or le facteur associé à une racine est du premier degré.</>), examples: [{ root: '2', variable: 'x', attempt: 'x^2 - 4', }, ] }, 
{ name: 'not-first-degree', steps: (g) => g.say((scope) => <>Le facteur associé à une racine est du premier degré en {$tex`${scope.variable}`}.</>), examples: [{ root: '2', variable: 'x', attempt: '0', }, ] }, 
],
}),
migrations: [({ data, state: { factor, ...state } }) => ({ data, state: { ...state, attempt: factor } }), ],
grade: (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkModuleName<typeof scope>()('findDegree')
$checkModuleName<typeof scope>()('tex')
return (scope.degree === 1 && scope.vanishes
)
},
})
