// Generated from Quotient.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
// helpers: copied from the .step file

/**
 * What a page gives this exercise: a polynomial and one of its factors,
 * `<Quotient expr="x^2 - 5x + 6" factor="x - 2" />`, which asks for `x - 3`.
 */
export const QuotientData = {
  /** The polynomial, such as `x^2 - 5x + 6`. */
  expr: 'expr',
  /** A factor of the polynomial, such as `x - 2`. */
  factor: 'expr',
} as const
// end of helpers
import { tex } from '@learning/core'
/**
 * Asks to complete the factoring of a polynomial by one of its factors: the other factor, the quotient.
 * Any polynomial `Q` in the symbols of the expression such that `factor · Q` equals it is right,
 * factored or not.
 * A fraction that only simplifies to a polynomial can't be submitted: the CAS checks it as it is typed.
 * After a wrong answer, the product is expanded step by step (`steps`), to compare with the polynomial.
 * `Factor` uses it in its remediation, after a common factor or the factor of a root.
 *
 * @example
 * <Quotient id="quotient" expr="x^2 - 5x + 6" factor="x - 2" />
 */
export const Quotient = $createStep({
schema: { data: QuotientData, inputs: { attempt: 'polynomial' } },
name: "math/algebra/Quotient",
skill: "algebra/polynomial-division",
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Complète la factorisation{'\u00a0'}:</p>
<$Attempt>{$tex`${scope.expr} = ${scope.factor.asFactor()} \cdot \Big(`} {scope.fields.attempt} {$tex`\Big)`}</$Attempt>
</>)
},
feedback: $feedback({
guides: [
{ name: 'expanded', steps: (g) => g.say((scope) => <>
        <p>En développant ce produit, on obtient</p>
        {(tex.steps(scope.factor.multiply(scope.attempt).expand().steps()))}
        <p>et non {$tex`${scope.expr}`}.</p></>), examples: [{ expr: 'x^2 - 5x + 6', factor: 'x - 2', attempt: 'x + 3' }, ] }, 
],
}),
migrations: [({ data, state: { quotient, ...state } }) => ({ data, state: { ...state, attempt: quotient } }), ],
grade: (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkModuleName<typeof scope>()('tex')
return (scope.attempt.multiply(scope.factor).isEqual(scope.expr)
)
},
})
