// Generated from Derivative.step by @learning/step: edit that file, then run `bun run steps`.
import { checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { ChainRule, DerivativeOf, ProductRule, QuotientRule } from './DerivativeRules'
import {
  type BreakDownScope,
  DerivativeData,
  countParts,
  diagnosis,
  findRule,
  formula,
  isOnlyAPart,
  isRule,
  listParts,
  locateMistakes,
  whole,
  written,
} from './Derivative.helpers'
/**
 * The student differentiates `part` with the rule at its top, then is asked the question again.
 * A composition, a product or a quotient is asked in one step, the rule written out with a box for each derivative it needs
 * (`ChainRule`, `ProductRule`, `QuotientRule`), so that the student practises the rule where the mistake is,
 * and goes down to a part only after getting its box wrong.
 * Otherwise (a sum, a constant factor, a function of the table), the parts the rule needs, one after the other,
 * each remediated in turn, then the rule, then `part` itself when it is only a part of the function.
 */
export const breakDown: $Fragment<BreakDownScope> = (g) => g.choose([{ name: 'chain', when: (scope) => (isRule(scope, 'chain')), steps: (b) => b.ask(ChainRule, (scope) => ({ f: formula(scope.part), variable: scope.variable, notation: scope.notation })) }, { name: 'product', when: (scope) => (isRule(scope, 'product')), steps: (b) => b.ask(ProductRule, (scope) => ({ f: formula(scope.part), variable: scope.variable, notation: scope.notation })) }, { name: 'quotient', when: (scope) => (isRule(scope, 'quotient')), steps: (b) => b.ask(QuotientRule, (scope) => ({ f: formula(scope.part), variable: scope.variable, notation: scope.notation })) }, { name: 'parts', steps: (b) => b.on('rule', (scope) => (findRule(scope.part, scope.variable))).choose([{ name: 'announce', when: async (scope) => ((await countParts(scope)) > 0), steps: (b) => b.say((scope) => <>Dérivons d'abord {(countParts(scope) > 1 ? 'les parties' : 'la partie')} de {$tex`${written(scope.part)}`}.</>) }, ]).each('inner', (scope) => (listParts(scope)), (b) => b.ask(Derivative, (scope) => ({ f: formula(scope.inner), variable: scope.variable, notation: scope.notation }))).say((scope) => <>{(scope.rule === 'sum') ? <>On additionne les dérivées des termes.</> : (scope.rule === 'constant-multiple') ? <>Une constante en facteur reste en facteur{'\u00a0'}: {$tex`(k\,u)' = k\,u'`}.</> : (scope.rule === 'quotient') ? <>{$tex`${written(scope.part)}`} est un quotient{'\u00a0'}: {$tex`\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}`}.</> : (scope.rule === 'chain') ? <>{$tex`${written(scope.part)}`} est une composée{'\u00a0'}: {$tex`\big(g(u)\big)' = g'(u) \cdot u'`}.</> : (scope.rule === 'table') ? <>Retrouve la dérivée de {$tex`${written(scope.part)}`} dans le tableau des dérivées usuelles.</> : null}</>).choose([{ name: 'part', when: (scope) => (isOnlyAPart(scope)), steps: (b) => b.ask(Derivative, (scope) => ({ f: formula(scope.part), variable: scope.variable, notation: scope.notation })) }, ]) }, ])
$checkModuleName<BreakDownScope>()('isRule')
$checkModuleName<BreakDownScope>()('formula')
$checkModuleName<BreakDownScope>()('findRule')
$checkModuleName<BreakDownScope>()('countParts')
$checkModuleName<BreakDownScope>()('written')
$checkModuleName<BreakDownScope>()('listParts')
$checkModuleName<BreakDownScope>()('isOnlyAPart')
/**
 * Asks for the derivative of a function, with respect to its variable: `variable`, or else its only unknown.
 * The answer must equal the derivative, however it is written.
 * After a wrong answer that a frequent mistake gives (the chain rule, the product or quotient rule,
 * a power, a sign, a constant kept…), a hint points at where it is made, and the question is asked again.
 * If the mistake comes back, the student applies the rule where it is made, in one step,
 * the rule written out with a box for each derivative it needs (see `breakDown`), then answers again;
 * if the answer comes from no frequent mistake, the same at the top of the function.
 * Once right, the student says which mistake the first answer came from.
 *
 * @example
 * <Derivative id="derivee" f="x^3 - 2x" />
 * <Derivative id="derivee-leibniz" f="x^3 - 2x" notation="leibniz" />
 * <Derivative id="derivee-t" f="a t^2" variable="t" />
 */
export const Derivative = $createStep({
schema: { data: DerivativeData, inputs: { attempt: 'expr' } },
name: "math/calculus/Derivative",
skill: "analysis/derivatives",
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Calcule la dérivée de {$tex`${scope.f}`}</p>
<$Attempt><DerivativeOf f={scope.f} variable={scope.variable} notation={scope.notation} /> {scope.fields.attempt}</$Attempt>
</>)
},
feedback: $feedback({
compute: (v) => v.answered('partWith', (scope) => {
const partWith = locateMistakes(scope)
return partWith
}),
answer: (scope) => ({ attempt: scope.f.diff(scope.variable) }),
correctExamples: [{ f: 'x^2\\sin(3x)', attempt: 'x(2\\sin(3x) + 3x\\cos(3x))' }, ],
ask: (scope) => <>Tu avais d'abord trouvé {$tex`${scope.attempt}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ ...diagnosis('chain-inner-forgotten'), hint: (scope) => ((scope) => ((scope) => <>{$tex`${written(scope.part)}`} est une fonction composée{'\u00a0'}: as-tu tenu compte de ce qu'elle contient{'\u202f'}?</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'chain-inner-forgotten' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai oublié de multiplier par la dérivée de l'intérieur de {$tex`${written(scope.part)}`}</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'chain-inner-forgotten' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>On dérive une composée de l'extérieur vers l'intérieur{'\u00a0'}: {$tex`\big(g(u)\big)' = g'(u) \cdot u'`}.</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'chain-inner-forgotten' as const }, scope)), steps: (g) => g.on('part', (scope) => ((scope) => (scope.partWith(scope.name)))($flatScope({ name: 'chain-inner-forgotten' as const }, scope))).use(breakDown), examples: [{ f: 'x^2\\sin(3x)', attempt: '2x\\sin(3x) + x^2\\cos(3x)' }, ] }, 
{ ...diagnosis('product-as-product'), hint: (scope) => ((scope) => ((scope) => <>Regarde le produit {$tex`${written(scope.part)}`}{'\u00a0'}: comment dérive-t-on un produit{'\u202f'}?</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'product-as-product' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai dérivé le produit {$tex`${written(scope.part)}`} facteur par facteur</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'product-as-product' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>La dérivée d'un produit n'est pas le produit des dérivées{'\u00a0'}: {$tex`(uv)' = u'v + uv'`}.</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'product-as-product' as const }, scope)), steps: (g) => g.on('part', (scope) => ((scope) => (scope.partWith(scope.name)))($flatScope({ name: 'product-as-product' as const }, scope))).use(breakDown), examples: [{ f: 'x^2\\sin(3x)', attempt: '2x \\cdot 3\\cos(3x)' }, ] }, 
{ ...diagnosis('product-one-term'), hint: (scope) => ((scope) => ((scope) => <>Regarde le produit {$tex`${written(scope.part)}`}{'\u00a0'}: combien de termes a la dérivée d'un produit{'\u202f'}?</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'product-one-term' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai oublié un des deux termes de la dérivée du produit {$tex`${written(scope.part)}`}</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'product-one-term' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Chaque facteur est dérivé à son tour{'\u00a0'}: {$tex`(uv)' = u'v + uv'`}.</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'product-one-term' as const }, scope)), steps: (g) => g.on('part', (scope) => ((scope) => (scope.partWith(scope.name)))($flatScope({ name: 'product-one-term' as const }, scope))).use(breakDown), examples: [{ f: 'x^2\\sin(3x)', attempt: '2x\\sin(3x)' }, ] }, 
{ ...diagnosis('quotient-sign'), hint: (scope) => ((scope) => ((scope) => <>Regarde le numérateur de la dérivée de {$tex`${written(scope.part)}`}{'\u00a0'}: dans quel ordre viennent ses termes{'\u202f'}?</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'quotient-sign' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai inversé les termes du numérateur de la dérivée de {$tex`${written(scope.part)}`}</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'quotient-sign' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Le terme où l'on dérive le numérateur vient en premier{'\u00a0'}: {$tex`\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}`}.</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'quotient-sign' as const }, scope)), steps: (g) => g.on('part', (scope) => ((scope) => (scope.partWith(scope.name)))($flatScope({ name: 'quotient-sign' as const }, scope))).use(breakDown), examples: [{ f: '\\frac{e^{2x}}{x+1}', attempt: '\\frac{e^{2x} - 2e^{2x}(x+1)}{(x+1)^2}' }, ] }, 
{ ...diagnosis('quotient-no-square'), hint: (scope) => ((scope) => ((scope) => <>Regarde le dénominateur de la dérivée de {$tex`${written(scope.part)}`}.</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'quotient-no-square' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai oublié le carré au dénominateur de la dérivée de {$tex`${written(scope.part)}`}</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'quotient-no-square' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Le dénominateur est élevé au carré{'\u00a0'}: {$tex`\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}`}.</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'quotient-no-square' as const }, scope)), steps: (g) => g.on('part', (scope) => ((scope) => (scope.partWith(scope.name)))($flatScope({ name: 'quotient-no-square' as const }, scope))).use(breakDown), examples: [{ f: '\\frac{x}{x+1}', attempt: '\\frac{1}{x+1}' }, ] }, 
{ ...diagnosis('quotient-as-quotient'), hint: (scope) => ((scope) => ((scope) => <>Regarde le quotient {$tex`${written(scope.part)}`}{'\u00a0'}: comment dérive-t-on un quotient{'\u202f'}?</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'quotient-as-quotient' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai divisé la dérivée du numérateur de {$tex`${written(scope.part)}`} par celle de son dénominateur</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'quotient-as-quotient' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>La dérivée d'un quotient n'est pas le quotient des dérivées{'\u00a0'}: {$tex`\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}`}.</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'quotient-as-quotient' as const }, scope)), steps: (g) => g.on('part', (scope) => ((scope) => (scope.partWith(scope.name)))($flatScope({ name: 'quotient-as-quotient' as const }, scope))).use(breakDown), examples: [{ f: '\\frac{x^2}{x+1}', attempt: '2x' }, ] }, 
{ ...diagnosis('power-exponent-kept'), hint: (scope) => ((scope) => ((scope) => <>Regarde l'exposant dans la dérivée de {$tex`${written(scope.part)}`}.</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'power-exponent-kept' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai gardé l'exposant de {$tex`${written(scope.part)}`} au lieu de le diminuer de 1</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'power-exponent-kept' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>L'exposant descend en coefficient et diminue de 1{'\u00a0'}: {$tex`(x^n)' = n x^{n-1}`}.</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'power-exponent-kept' as const }, scope)), steps: (g) => g.on('part', (scope) => ((scope) => (scope.partWith(scope.name)))($flatScope({ name: 'power-exponent-kept' as const }, scope))).use(breakDown), examples: [{ f: 'x^3 - 2x', attempt: '3x^3 - 2' }, ] }, 
{ ...diagnosis('power-no-coefficient'), hint: (scope) => ((scope) => ((scope) => <>Dans la dérivée de {$tex`${written(scope.part)}`}, où est passé l'exposant{'\u202f'}?</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'power-no-coefficient' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai oublié de multiplier par l'exposant dans la dérivée de {$tex`${written(scope.part)}`}</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'power-no-coefficient' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>L'exposant descend en coefficient{'\u00a0'}: {$tex`(x^n)' = n x^{n-1}`}.</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'power-no-coefficient' as const }, scope)), steps: (g) => g.on('part', (scope) => ((scope) => (scope.partWith(scope.name)))($flatScope({ name: 'power-no-coefficient' as const }, scope))).use(breakDown), examples: [{ f: 'x^3 - 2x', attempt: 'x^2 - 2' }, ] }, 
{ ...diagnosis('trig-sign'), hint: (scope) => ((scope) => ((scope) => <>Vérifie le signe de la dérivée de {$tex`${written(scope.part)}`}.</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'trig-sign' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>Je me suis trompé·e de signe en dérivant {$tex`${written(scope.part)}`}</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'trig-sign' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Seule la dérivée du cosinus a un signe moins{'\u00a0'}: {$tex`(\sin x)' = \cos x`} et {$tex`(\cos x)' = -\sin x`}.</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'trig-sign' as const }, scope)), steps: (g) => g.on('part', (scope) => ((scope) => (scope.partWith(scope.name)))($flatScope({ name: 'trig-sign' as const }, scope))).use(breakDown), examples: [{ f: '\\sqrt{x}\\cos(x)', attempt: '\\frac{\\cos x}{2\\sqrt{x}} + \\sqrt{x}\\sin x' }, ] }, 
{ ...diagnosis('constant-kept'), hint: (scope) => ((scope) => ((scope) => <>Que vaut la dérivée de {$tex`${written(scope.part)}`}{'\u202f'}?</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'constant-kept' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai gardé la constante {$tex`${written(scope.part)}`}</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'constant-kept' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Une constante ne varie pas{'\u00a0'}: sa dérivée est nulle.</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'constant-kept' as const }, scope)), steps: (g) => g.on('part', (scope) => ((scope) => (scope.partWith(scope.name)))($flatScope({ name: 'constant-kept' as const }, scope))).use(breakDown), examples: [{ f: 'x^2 + 3', attempt: '2x + 3' }, ] }, 
{ ...diagnosis('exponential-as-power'), hint: (scope) => ((scope) => ((scope) => <>Dans {$tex`${written(scope.part)}`}, la variable est dans l'exposant{'\u00a0'}: est-ce une puissance de {$tex`${formula(scope.variable)}`}{'\u202f'}?</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'exponential-as-power' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai dérivé l'exponentielle {$tex`${written(scope.part)}`} comme une puissance</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'exponential-as-power' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Une exponentielle n'est pas une puissance de {$tex`x`}{'\u00a0'}: {$tex`(e^x)' = e^x`} et {$tex`(a^x)' = a^x \ln a`}.</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'exponential-as-power' as const }, scope)), steps: (g) => g.on('part', (scope) => ((scope) => (scope.partWith(scope.name)))($flatScope({ name: 'exponential-as-power' as const }, scope))).use(breakDown), examples: [{ f: 'e^{x^2}', attempt: 'x^2 e^{x^2 - 1} \\cdot 2x' }, ] }, 
{ ...diagnosis('exponential-no-log'), hint: (scope) => ((scope) => ((scope) => <>Regarde la base de {$tex`${written(scope.part)}`}{'\u00a0'}: est-ce {$tex`e`}{'\u202f'}?</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'exponential-no-log' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai dérivé {$tex`${written(scope.part)}`} comme si sa base était {$tex`e`}</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'exponential-no-log' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Une autre base que {$tex`e`} donne un logarithme{'\u00a0'}: {$tex`(a^x)' = a^x \ln a`}.</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'exponential-no-log' as const }, scope)), steps: (g) => g.on('part', (scope) => ((scope) => (scope.partWith(scope.name)))($flatScope({ name: 'exponential-no-log' as const }, scope))).use(breakDown), examples: [{ f: '2^x', attempt: '2^x' }, ] }, 
{ ...diagnosis('log-base-forgotten'), hint: (scope) => ((scope) => ((scope) => <>Regarde la base du logarithme {$tex`${written(scope.part)}`}.</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'log-base-forgotten' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai dérivé {$tex`${written(scope.part)}`} comme le logarithme népérien</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'log-base-forgotten' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Une autre base que {$tex`e`} divise par son logarithme{'\u00a0'}: {$tex`(\log_a x)' = \frac{1}{x \ln a}`}.</>)($flatScope({ part: scope.partWith(scope.name) }, scope)))($flatScope({ name: 'log-base-forgotten' as const }, scope)), steps: (g) => g.on('part', (scope) => ((scope) => (scope.partWith(scope.name)))($flatScope({ name: 'log-base-forgotten' as const }, scope))).use(breakDown), examples: [{ f: '\\log(x)', attempt: '\\frac{1}{x}' }, ] }, 
],
guides: [
{ name: 'break-down', steps: (g) => g.on('part', (scope) => (whole(scope.f))).use(breakDown), examples: [{ f: 'x^3 - 2x', attempt: 'x^2' }, ] }, 
],
}),
grade: (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkModuleName<typeof scope>()('locateMistakes')
$checkModuleName<typeof scope>()('written')
$checkModuleName<typeof scope>()('formula')
$checkModuleName<typeof scope>()('whole')
return (scope.f.diff(scope.variable).isEqual(scope.attempt)
)
},
})
void (() => {
const read = $checkRead([diagnosis('chain-inner-forgotten'), breakDown, diagnosis('product-as-product'), diagnosis('product-one-term'), diagnosis('quotient-sign'), diagnosis('quotient-no-square'), diagnosis('quotient-as-quotient'), diagnosis('power-exponent-kept'), diagnosis('power-no-coefficient'), diagnosis('trig-sign'), diagnosis('constant-kept'), diagnosis('exponential-as-power'), diagnosis('exponential-no-log'), diagnosis('log-base-forgotten'), ])
read('part')
})
