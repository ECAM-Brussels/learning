// Generated from Factor.step by @learning/step: edit that file, then run `bun run steps`.
import * as $step from '@learning/core'
import * as $components from '@learning/components'
import { expr as parse, schemas, tex, type Expression } from '@learning/core'
import type { SkillId } from '@learning/skills'
import * as v from 'valibot'
import { CommonFactor } from './CommonFactor'
import { FactorFromRoot } from './FactorFromRoot'
import { Quotient } from './Quotient'
import { identityFor, identityLetters, RemarkableIdentity } from './RemarkableIdentity'
import { Root } from './Root'
/**
 * The data of `Factor`, its variable filled in once:
 * the one given, or else the polynomial's only unknown, left out when it has several or none.
 */
export const FactorData = v.pipe(
  v.object({
    /** The polynomial to factor, in LaTeX, such as `'x^2 - 5x + 6'`. */
    expr: schemas.expr,
    /**
     * The variable in which to look for roots after a wrong answer, such as `'x'` in `x^2 - (a + 1)x + a`:
     * by default its only unknown.
     */
    variable: v.optional(v.string()),
  }),
  v.transform((value) => ({ ...value, variable: value.expr.variable(value.variable) })),
)
/**
 * The technique a polynomial calls for:
 * taking out a common factor comes first, then the remarkable identities, otherwise its roots,
 * which need a variable; without one, factoring in general.
 */
export async function techniqueFor(
  polynomial: Expression<'output'>,
  variable: string | undefined,
): Promise<SkillId> {
  const [terms, gcd, difference, square] = await Promise.all([
    polynomial.terms(),
    polynomial.termsGcd(),
    polynomial.match('a^2 - b^2'),
    polynomial.match('a^2 + 2ab + b^2'),
  ])
  if (terms.length > 1 && !(await gcd.isEqual(1))) return 'algebra/factoring/common-factor'
  if (difference) return 'algebra/factoring/difference-of-squares'
  if (square) return 'algebra/factoring/perfect-square'
  return variable ? 'algebra/factoring/from-roots' : 'algebra/factoring'
}
/**
 * The first factor of an answer, other than the polynomial itself, that can still be factored.
 * Constant factors don't count: `isFactored` already accepts an integer in front.
 * Every question is asked at once, before any `await`:
 * in a memo, the answer and the polynomial are only tracked when read before it.
 */
function reducibleFactor(attempt: Expression<'output'>, polynomial: Expression<'output'>) {
  const candidates = attempt
    .factors()
    .filter((factor) => factor.hasSymbol())
    .map((factor) => ({ factor, factored: factor.isFactored(), whole: factor.isEqual(polynomial) }))
  return (async () => {
    for (const { factor, factored, whole } of candidates) {
      if (!(await factored) && !(await whole)) return factor
    }
    return null
  })()
}
/** The remarkable identities a guide names, as written then factored. */
const differenceOfSquares = { form: parse('a^2 - b^2'), factored: parse('(a - b)(a + b)') }
const perfectSquare = { form: parse('a^2 + 2ab + b^2'), factored: parse('(a + b)^2') }
const UseFactorAndQuotient = (props: { expr: Expression<'output'> }) => (
  <>
    Tu as un facteur et le quotient{'\u00a0'}: utilise-les pour factoriser {tex`${props.expr}`}.
  </>
)
const UseIdentity = (props: { expr: Expression<'output'> }) => {
  const letters = () => identityLetters(props.expr.unknowns())
  return (
    <>
      Avec ces {tex`${letters()[0]}`} et {tex`${letters()[1]}`}, utilise l'identité pour factoriser{' '}
      {tex`${props.expr}`}.
    </>
  )
}
/**
 * Asks to factor a polynomial completely.
 * The answer must equal the polynomial and be factored, however it is written:
 * `(x - 2)(x - 3)` and `(3 - x)(2 - x)` are both right.
 * After a wrong answer, the student is guided according to the error and to the polynomial:
 *
 * - an answer that doesn't equal the polynomial is expanded, to show it;
 * - an answer with a factor that can still be factored, such as `2(x^2 - 4)`,
 *   leads to factoring that factor, with the same help, then the polynomial again;
 * - otherwise, the technique the polynomial calls for, as the CAS finds it (`factoringFacts`):
 *   its greatest common factor then the quotient,
 *   `a` and `b` of the remarkable identity it is (`match`),
 *   or a root in its variable, its factor, then the quotient.
 *
 * The polynomial may have other symbols than its variable, such as parameters:
 * the variable is `variable`, or else its only unknown;
 * without one, there is no root to ask for, and the question is only asked again.
 * A video on factoring is offered under it, until it is answered.
 * Its skill is the technique the polynomial calls for (`techniqueFor`).
 *
 * @example
 * <Factor id="factorisation" expr="x^2 - 5x + 6" />
 * // In a series:
 * <Sequence id="factorisations">
 *   <Factor expr="x^2 - 9" />
 *   <Factor expr="2x^2 + 4x + 2" />
 * </Sequence>
 * // With a parameter:
 * <Factor id="parametre" expr="x^2 - (a + 1)x + a" variable="x" />
 */
export const Factor = $step.createStep({
schema: { data: FactorData, inputs: { attempt: 'polynomial' } },
name: "math/algebra/Factor",
skill: (scope) => (techniqueFor(scope.expr, scope.variable)),
compute: (v) => v.answered('equal', (scope) => {
const equal = scope.attempt.isEqual(scope.expr)
return equal
}).answered('factored', (scope) => {
const factored = scope.attempt.isFactored()
return factored
}),
options: { video: 'https://youtube.com/embed/32u4Pr0-XDk' },
prompt: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Factorise <strong>complètement</strong> l'expression suivante{'\u00a0'}:</p>
<$components.Attempt>{$step.tex`${scope.expr} =`} {scope.fields.attempt}</$components.Attempt>
</>)
},
feedback: $step.feedback({
compute: (v) => v.answered('reducible', (scope) => {
const reducible = scope.equal ? reducibleFactor(scope.attempt, scope.expr) : null
return reducible
}).answered('technique', (scope) => {
const technique = techniqueFor(scope.expr, scope.variable)
return technique
}),
correctExamples: [{ expr: 'x^2 - 5x + 6', attempt: '(3 - x)(2 - x)' }, { expr: '2x^2 + 4x + 2', attempt: '2(x + 1)^2' }, ],
explain: [
{ name: 'not-equal', when: (scope) => (!scope.equal), say: (scope) => <>
        <p>Ta réponse n'est pas égale à {$step.tex`${scope.expr}`}{'\u00a0'}: en la développant, on obtient</p>
        {(tex.steps(scope.attempt.expand().steps()))}</>, examples: [{ expr: 'x^2 - 1', attempt: '(x - 1)^2' }, ] }, 
],
guides: [
{ name: 'reducible-factor', steps: (g) => g.on('reducible').say((scope) => <>Ta réponse est bien égale à {$step.tex`${scope.expr}`}, mais le facteur {$step.tex`${scope.reducible}`} peut encore être factorisé. Factorise-le d'abord.</>).again((scope) => ({ expr: scope.reducible, variable: scope.variable })), examples: [{ expr: 'x^3 - x', attempt: 'x(x^2 - 1)' }, ] }, 
{ name: 'common-factor', when: (scope) => (scope.technique === 'algebra/factoring/common-factor'), steps: (g) => g.say((scope) => <>Les termes de {$step.tex`${scope.expr}`} ont un facteur commun{'\u00a0'}: le mettre en évidence est la première étape.</>).ask(CommonFactor, (scope) => ({ expr: scope.expr }), 'common').ask(Quotient, (scope) => ({ expr: scope.expr, factor: scope.common.factor })).say((scope) => <><UseFactorAndQuotient expr={scope.expr} /></>), examples: [{ expr: '2x^2 + 4x', attempt: '2x(x + 4)' }, ] }, 
{ name: 'difference-of-squares', when: (scope) => (scope.technique === 'algebra/factoring/difference-of-squares'), steps: (g) => g.say((scope) => <>{$step.tex`${scope.expr}`} est une différence de deux carrés, et {$step.tex`${identityFor(differenceOfSquares.form, scope.expr)} = ${identityFor(differenceOfSquares.factored, scope.expr)}`}.</>).ask(RemarkableIdentity, (scope) => ({ expr: scope.expr, identity: 'a^2 - b^2' })).say((scope) => <><UseIdentity expr={scope.expr} /></>), examples: [{ expr: 'x^2 - 9', attempt: '(x - 3)^2' }, ] }, 
{ name: 'perfect-square', when: (scope) => (scope.technique === 'algebra/factoring/perfect-square'), steps: (g) => g.say((scope) => <>{$step.tex`${scope.expr}`} est un carré parfait, et {$step.tex`${identityFor(perfectSquare.form, scope.expr)} = ${identityFor(perfectSquare.factored, scope.expr)}`}.</>).ask(RemarkableIdentity, (scope) => ({ expr: scope.expr, identity: 'a^2 + 2ab + b^2' })).say((scope) => <><UseIdentity expr={scope.expr} /></>), examples: [{ expr: 'x^2 + 6x + 9', attempt: '(x + 3)(x - 3)' }, ] }, 
{ name: 'from-roots', when: (scope) => (scope.technique === 'algebra/factoring/from-roots'), steps: (g) => g.on('variable').say((scope) => <>Il y a un lien fort entre la factorisation de {$step.tex`${scope.expr}`} et ses racines{'\u00a0'}: cherchons-en une.</>).ask(Root, (scope) => ({ expr: scope.expr, variable: scope.variable }), 'root').say((scope) => <>{$step.tex`${scope.root.root}`} annule bien {$step.tex`${scope.expr}`}{'\u00a0'}: cette racine donne un premier facteur.</>).ask(FactorFromRoot, (scope) => ({ root: scope.root.root, variable: scope.variable }), 'linear').say((scope) => <>Il reste l'autre facteur{'\u00a0'}: celui qui, multiplié par {$step.tex`${scope.linear.factor.asFactor()}`}, redonne {$step.tex`${scope.expr}`}.</>).ask(Quotient, (scope) => ({ expr: scope.expr, factor: scope.linear.factor })).say((scope) => <><UseFactorAndQuotient expr={scope.expr} /></>), examples: [{ expr: 'x^2 - 5x + 6', attempt: '(x + 2)(x + 3)' }, ] }, 
],
}),
grade: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.inputs, ctx.computed)
$step.checkModuleName<typeof scope>()('techniqueFor')
$step.checkModuleName<typeof scope>()('reducibleFactor')
$step.checkModuleName<typeof scope>()('tex')
$step.checkModuleName<typeof scope>()('identityFor')
$step.checkModuleName<typeof scope>()('differenceOfSquares')
$step.checkModuleName<typeof scope>()('perfectSquare')
return (scope.equal && scope.factored
)
},
})
