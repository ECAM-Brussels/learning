// Generated from Expand.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
// helpers: copied from the .step file

/** What a page gives this exercise: the expression to expand, `<Expand expr="(x + 2)^2" />`. */
export const ExpandData = {
  /** The expression to expand, such as `(x + 2)^2`. */
  expr: 'expr',
} as const
// end of helpers
/**
 * Asks to expand an expression completely.
 * The answer must equal the expression and be expanded, however its terms are ordered.
 * After an answer that isn't equal to the expression, the coach says so;
 * after one left factored, that it must be expanded completely. Then the question is asked again.
 *
 * @example
 * <Expand id="developpement" expr="(x + 2)^2" />
 * // With a hint of your own after a wrong answer:
 * <Expand
 *   id="identite"
 *   expr="(x + 2)^2"
 *   feedback={(ctx) => (
 *     <Show when={!ctx.correct}>
 *       <p>Rappelez-vous que {tex`(a + b)^2 = a^2 + 2ab + b^2`}.</p>
 *       <ctx.Self />
 *     </Show>
 *   )}
 * />
 */
export const Expand = $createStep({
schema: { data: ExpandData, inputs: { attempt: 'expr' } },
name: "math/algebra/Expand",
skill: "algebra/expanding",
compute: (v) => v.answered('equal', (scope) => {
const equal = scope.attempt.isEqual(scope.expr)
return equal
}).answered('expanded', (scope) => {
const expanded = scope.attempt.isExpanded()
return expanded
}),
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Développe <strong>complètement</strong> l'expression suivante{'\u00a0'}:</p>
<$Attempt>{$tex`${scope.expr} =`} {scope.fields.attempt}</$Attempt>
</>)
},
feedback: $feedback({
guides: [
{ name: 'not-equal', when: (scope) => (!scope.equal), steps: (g) => g.say((scope) => <>Ta réponse n'est pas égale à {$tex`${scope.expr}`}{'\u00a0'}: vérifie chaque produit.</>), examples: [{ expr: '(x + 2)^2', attempt: 'x^2 + 4', }, ] }, 
{ name: 'not-expanded', steps: (g) => g.say((scope) => <>Ta réponse est bien égale à {$tex`${scope.expr}`}, mais il reste des parenthèses{'\u00a0'}: développe-la complètement.</>), examples: [{ expr: '(x + 2)^2', attempt: '(x+2)(x+2)', }, ] }, 
],
}),
grade: (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
return (scope.equal && scope.expanded
)
},
})
