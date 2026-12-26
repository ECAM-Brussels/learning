// Generated from Root.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
// helpers: copied from the .step file

/**
 * What a page gives this exercise: the expression, `<Root expr="x^2 - 5x + 6" />`,
 * and its variable when it has several letters, `<Root expr="x^2 - (a + 1)x + a" variable="x" />`.
 * Without `variable`, it is the expression's only letter.
 */
export const RootData = withVariable(
  {
    /** The expression whose root is asked, such as `x^2 - 5x + 6`. */
    expr: 'expr',
  },
  'expr',
)

/**
 * Where to look for a root, by the rational root theorem, for a polynomial whose coefficients are integers.
 * Its `hint` is
 * `'zero'` when the constant term is 0, as in `x^2 - 3x`: 0 is then a root;
 * `'divisors'` when the leading coefficient is 1 or -1, as in `x^2 - 5x + 6`: an integer root divides the constant term;
 * `'fractions'` otherwise, as in `2x^2 - 3x + 1`: a rational root is `\frac{p}{q}`, `p` dividing the constant term and `q` the leading coefficient;
 * and none when a coefficient isn't an integer, or the expression isn't a polynomial: the coach then gives no lead.
 * It also gives the constant term (`constant`) and the leading coefficient (`leading`).
 */
export async function findRootFacts(polynomial: Expression<'output'>, variable: string) {
  let coefficients: Expression<'output'>[]
  try {
    coefficients = await polynomial.coefficients(variable)
  } catch {
    return { hint: null }
  }
  const constant = coefficients[0]!
  const leading = coefficients.at(-1)!
  const [integers, constantIsZero, monic] = await Promise.all([
    Promise.all(coefficients.map((c) => c.in('\\mathbb{Z}'))).then((all) => all.every(Boolean)),
    constant.isEqual(0),
    leading.abs().isEqual(1),
  ])
  const hint = !integers ? null : constantIsZero ? 'zero' : monic ? 'divisors' : 'fractions'
  return { hint, constant, leading }
}
// end of helpers
import { tex, withVariable, type Expression } from '@learning/core'
/**
 * Asks for a root of an expression in one variable: any value that makes it 0 is right.
 * The variable is the one given, or the expression's only unknown.
 * After a wrong answer, the expression's value there is calculated step by step (`steps`),
 * with where to look for a root of a polynomial with integer coefficients (`findRootFacts`),
 * and the question is asked again.
 * `Factor` uses it in its remediation, and passes the root found to the next step.
 *
 * @example
 * <Root id="racine" expr="x^2 - 5x + 6" />
 * <Root id="racine-parametre" expr="x^2 - (a + 1)x + a" variable="x" />
 */
export const Root = $createStep({
schema: { data: RootData, inputs: { attempt: 'expr' } },
name: "math/algebra/Root",
skill: "algebra/polynomial-roots",
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Détermine une racine de {$tex`${scope.expr}`}.</p>
<$Attempt>{$tex`${scope.variable} =`} {scope.fields.attempt}</$Attempt>
</>)
},
feedback: $feedback({
compute: (v) => v.answered('facts', (scope) => {
const facts = findRootFacts(scope.expr, scope.variable)
return facts
}),
guides: [
{ name: 'value', steps: (g) => g.say((scope) => <>
        <p>En remplaçant {$tex`${scope.variable}`} par {$tex`${scope.attempt}`} dans {$tex`${scope.expr}`}, on obtient</p>
        {(tex.steps(scope.expr.subs({ [scope.variable]: scope.attempt }).steps(), '\\neq 0'))}</>).choose([{ when: (scope) => (scope.facts.hint === 'zero'), steps: (b) => b.say((scope) => <>Son terme constant est nul{'\u00a0'}: que vaut-elle en {$tex`${scope.variable} = 0`}{'\u202f'}?</>) }, { when: (scope) => (scope.facts.hint === 'divisors'), steps: (b) => b.say((scope) => <>Ses racines entières divisent son terme constant, {$tex`${scope.facts.constant}`}{'\u00a0'}: essaie ses diviseurs, positifs et négatifs.</>) }, { when: (scope) => (scope.facts.hint === 'fractions'), steps: (b) => b.say((scope) => <>Ses racines rationnelles s'écrivent {$tex`\frac{p}{q}`}, où {$tex`p`} divise {$tex`${scope.facts.constant}`} et {$tex`q`} divise {$tex`${scope.facts.leading}`}.</>) }, ]), examples: [{ expr: 'x^2 - 5x + 6', attempt: '1' }, { expr: 'x^2 - 3x', attempt: '1' }, { expr: '2x^2 - 3x + 1', attempt: '2' }, ] }, 
],
}),
migrations: [({ data, state: { root, ...state } }) => ({ data, state: { ...state, attempt: root } }), ],
grade: (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkModuleName<typeof scope>()('findRootFacts')
$checkModuleName<typeof scope>()('tex')
return (scope.expr.checkRoot(scope.attempt, scope.variable)
)
},
})
