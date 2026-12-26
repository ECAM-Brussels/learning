// Generated from Factor.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { tex } from '@learning/core'
import { CommonFactor } from './CommonFactor'
import { FactorFromRoot } from './FactorFromRoot'
import { Quotient } from './Quotient'
import { identityFor, RemarkableIdentity } from './RemarkableIdentity'
import { Root } from './Root'
import {
  FactorData,
  UseFactorAndQuotient,
  UseIdentity,
  differenceOfSquares,
  perfectSquare,
  findReducibleFactor,
  findTechnique,
} from './Factor.helpers'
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
 * Its skill is the technique the polynomial calls for (`findTechnique`).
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
export const Factor = $createStep({
schema: { data: FactorData, inputs: { attempt: 'polynomial' } },
name: "math/algebra/Factor",
skill: (scope) => (findTechnique(scope.expr, scope.variable)),
compute: (v) => v.answered('equal', (scope) => {
const equal = scope.attempt.isEqual(scope.expr)
return equal
}).answered('factored', (scope) => {
const factored = scope.attempt.isFactored()
return factored
}),
options: { video: 'https://youtube.com/embed/32u4Pr0-XDk' },
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Factorise <strong>complètement</strong> l'expression suivante{'\u00a0'}:</p>
<$Attempt>{$tex`${scope.expr} =`} {scope.fields.attempt}</$Attempt>
</>)
},
feedback: $feedback({
compute: (v) => v.answered('reducibleFactor', (scope) => {
const reducibleFactor = scope.equal ? findReducibleFactor(scope.attempt, scope.expr) : null
return reducibleFactor
}).answered('technique', (scope) => {
const technique = findTechnique(scope.expr, scope.variable)
return technique
}),
correctExamples: [{ expr: 'x^2 - 5x + 6', attempt: '(3 - x)(2 - x)' }, { expr: '2x^2 + 4x + 2', attempt: '2(x + 1)^2' }, ],
explain: [
{ name: 'not-equal', when: (scope) => (!scope.equal), say: (scope) => <>
        <p>Ta réponse n'est pas égale à {$tex`${scope.expr}`}{'\u00a0'}: en la développant, on obtient</p>
        {(tex.steps(scope.attempt.expand().steps()))}</>, examples: [{ expr: 'x^2 - 1', attempt: '(x - 1)^2' }, ] }, 
],
guides: [
{ name: 'reducible-factor', steps: (g) => g.on('reducibleFactor').say((scope) => <>Ta réponse est bien égale à {$tex`${scope.expr}`}, mais le facteur {$tex`${scope.reducibleFactor}`} peut encore être factorisé. Factorise-le d'abord.</>).again((scope) => ({ expr: scope.reducibleFactor, variable: scope.variable })), examples: [{ expr: 'x^3 - x', attempt: 'x(x^2 - 1)' }, ] }, 
{ name: 'common-factor', when: (scope) => (scope.technique === 'algebra/factoring/common-factor'), steps: (g) => g.say((scope) => <>Les termes de {$tex`${scope.expr}`} ont un facteur commun{'\u00a0'}: le mettre en évidence est la première étape.</>).ask(CommonFactor, (scope) => ({ expr: scope.expr }), 'common').ask(Quotient, (scope) => ({ expr: scope.expr, factor: scope.common.factor })).say((scope) => <><UseFactorAndQuotient expr={scope.expr} /></>), examples: [{ expr: '2x^2 + 4x', attempt: '2x(x + 4)' }, ] }, 
{ name: 'difference-of-squares', when: (scope) => (scope.technique === 'algebra/factoring/difference-of-squares'), steps: (g) => g.say((scope) => <>{$tex`${scope.expr}`} est une différence de deux carrés, et {$tex`${identityFor(differenceOfSquares.form, scope.expr)} = ${identityFor(differenceOfSquares.factored, scope.expr)}`}.</>).ask(RemarkableIdentity, (scope) => ({ expr: scope.expr, identity: 'a^2 - b^2' })).say((scope) => <><UseIdentity expr={scope.expr} /></>), examples: [{ expr: 'x^2 - 9', attempt: '(x - 3)^2' }, ] }, 
{ name: 'perfect-square', when: (scope) => (scope.technique === 'algebra/factoring/perfect-square'), steps: (g) => g.say((scope) => <>{$tex`${scope.expr}`} est un carré parfait, et {$tex`${identityFor(perfectSquare.form, scope.expr)} = ${identityFor(perfectSquare.factored, scope.expr)}`}.</>).ask(RemarkableIdentity, (scope) => ({ expr: scope.expr, identity: 'a^2 + 2ab + b^2' })).say((scope) => <><UseIdentity expr={scope.expr} /></>), examples: [{ expr: 'x^2 + 6x + 9', attempt: '(x + 3)(x - 3)' }, ] }, 
{ name: 'from-roots', when: (scope) => (scope.technique === 'algebra/factoring/from-roots'), steps: (g) => g.on('variable').say((scope) => <>Il y a un lien fort entre la factorisation de {$tex`${scope.expr}`} et ses racines{'\u00a0'}: cherchons-en une.</>).ask(Root, (scope) => ({ expr: scope.expr, variable: scope.variable }), 'rootAnswer').say((scope) => <>{$tex`${scope.rootAnswer.root}`} annule bien {$tex`${scope.expr}`}{'\u00a0'}: cette racine donne un premier facteur.</>).ask(FactorFromRoot, (scope) => ({ root: scope.rootAnswer.root, variable: scope.variable }), 'linear').say((scope) => <>Il reste l'autre facteur{'\u00a0'}: celui qui, multiplié par {$tex`${scope.linear.factor.asFactor()}`}, redonne {$tex`${scope.expr}`}.</>).ask(Quotient, (scope) => ({ expr: scope.expr, factor: scope.linear.factor })).say((scope) => <><UseFactorAndQuotient expr={scope.expr} /></>), examples: [{ expr: 'x^2 - 5x + 6', attempt: '(x + 2)(x + 3)' }, ] }, 
],
}),
grade: (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkModuleName<typeof scope>()('findTechnique')
$checkModuleName<typeof scope>()('findReducibleFactor')
$checkModuleName<typeof scope>()('tex')
$checkModuleName<typeof scope>()('identityFor')
$checkModuleName<typeof scope>()('differenceOfSquares')
$checkModuleName<typeof scope>()('perfectSquare')
return (scope.equal && scope.factored
)
},
})
