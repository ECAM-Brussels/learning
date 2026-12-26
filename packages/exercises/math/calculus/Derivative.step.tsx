// Generated from Derivative.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
// helpers: copied from the .step file

/** A subexpression of the function, as written, in MathJSON. */
export type Json = DerivativeMistake['at']

export type Data = { f: Expression<'output'>; notation: Notation; variable: string }

export type Inputs = { attempt: Expression<'output'> }

/** A part of the function as an expression, to give to an exercise of the guide: `formula(part)` for the `f` of `ChainRule`. */
export const formula = (json: Json) => expr({ json })

/** A part of the function written as the student sees it in the question, for what the coach says: `$#written(part)$`. */
export const written = (part: Json) => expr({ json: part }).asWritten()

/** The whole function, as a part of it, for a guide that starts at the top of the function. */
export const whole = (f: Expression<'output'>) => f.json

/** The mistakes an answer `attempt` for the derivative of `f` comes from, diagnosed once per answer. */
const diagnoses = new WeakMap<Expression<'output'>, DerivativeMistake[]>()

const diagnose = (f: Expression<'output'>, attempt: Expression<'output'>, x: string) => {
  if (!diagnoses.has(attempt)) diagnoses.set(attempt, diagnoseDerivative(f, attempt, x))
  return diagnoses.get(attempt)!
}

/**
 * The part of the function where the student made the mistake `code`, such as the `\sin(3x)` whose inside was forgotten:
 * where the answer shows it, otherwise the first part where it can happen, otherwise the whole function.
 */
function locateMistake({ f, variable, attempt }: Data & Inputs, code: DerivativeMistakeCode) {
  const found = diagnose(f, attempt, variable).find((m) => m.code === code)
  return (found ?? listDerivativeMistakes(f, variable).find((m) => m.code === code))?.at ?? f.json
}

/**
 * Recognises the frequent mistake that a `mistake … from diagnosis` names, such as `chain-inner-forgotten`, in the student's answer.
 * The mistake is only considered when the function allows it: forgetting the inside needs a composition.
 * Its texts and its guide read `part`, the part of the function where it was made, such as `\sin(3x)`.
 */
export const diagnosis = (code: DerivativeMistakeCode) => ({
  name: code,
  possible: ({ f, variable }: Data) =>
    listDerivativeMistakes(f, variable).some((m) => m.code === code),
  when: ({ f, variable, attempt }: Data & Inputs) =>
    diagnose(f, attempt, variable).some((m) => m.code === code),
  /** Where the mistake is, `part`, which its texts and its scaffold read. */
  values: (scope: Data & Inputs) => ({ part: locateMistake(scope, code) }),
})

/** What `breakDown` reads: the part of the function to differentiate, `part`, with the function, its variable and the notation. */
export type BreakDownScope = Data & { part: Json }

/** The parts whose derivatives the rule of `part` needs: `x^2` and `\sin x` for `x^2 + \sin x`; never the variable alone. */
export const listParts = (part: Json, variable: string) =>
  findDerivativeRule({ json: part }, variable).parts.filter((inner) => inner !== variable)

/** How many parts `listParts` gives: 2 for `x^2 + \sin x`, 0 for `x^3`, a derivative of the table. */
export const countParts = (part: Json, variable: string) => listParts(part, variable).length

/**
 * The rule to differentiate `part` with, the last operation of its formula:
 * `'sum'` for `x^2 + \sin x`, `'product'` for `x \sin x`, `'chain'` for `\sin(3x)`, `'table'` for `x^3`…
 */
export const findRule = (part: Json, variable: string) =>
  findDerivativeRule({ json: part }, variable).rule

/** Whether `part` is only a part of the function, not the whole: its derivative is then asked on its own. */
export const isOnlyAPart = (part: Json, f: Expression<'output'>) =>
  JSON.stringify(part) !== JSON.stringify(f.json)

/**
 * Whether `part` is a composition (`'chain'`), a product or a quotient whose derivative is asked in one step,
 * the rule written out with a box for each derivative it needs, as `ChainRule` does for `\sin(3x)`.
 */
export function isRule(part: Json, variable: string, rule: 'chain' | 'product' | 'quotient') {
  const found = findDerivativeRule({ json: part }, variable)
  if (rule === 'chain') return found.rule === 'chain' && found.outer !== undefined
  if (rule === 'quotient') return found.rule === 'quotient' && found.parts.length === 2
  return found.rule === rule
}

/**
 * What a page gives this exercise: the function, `<Derivative f="x^3 - 2x" />`,
 * its variable when it has several letters (`variable="t"`; otherwise its only letter),
 * and how the derivative is written (`notation`): `f'(x)` or `\frac{df}{dx}`.
 */
export const DerivativeData = withVariable(
  {
    /** The function to differentiate, such as `x^3 - 2x`. */
    f: 'expr',
    notation: notationSchema,
  },
  'f',
)
// end of helpers
import { ChainRule, DerivativeOf, ProductRule, QuotientRule, type Notation, notation as notationSchema } from './DerivativeRules'
import { type DerivativeMistake, type DerivativeMistakeCode, diagnoseDerivative, expr, type Expression, findDerivativeRule, listDerivativeMistakes, withVariable } from '@learning/core'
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
compute: (v) => v.asked('expected', (scope) => {
const expected = scope.f.diff(scope.variable)
return expected
}),
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Calcule la dérivée de {$tex`${scope.f}`}</p>
<$Attempt><DerivativeOf f={scope.f} variable={scope.variable} notation={scope.notation} /> {scope.fields.attempt}</$Attempt>
</>)
},
feedback: $feedback({
answer: (scope) => ({ attempt: scope.expected }),
correctExamples: [{ f: 'x^2\\sin(3x)', attempt: 'x(2\\sin(3x) + 3x\\cos(3x))' }, ],
ask: (scope) => <>Tu avais d'abord trouvé {$tex`${scope.attempt}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ ...diagnosis('chain-inner-forgotten'), description: (scope) => ((scope) => ((scope) => <>J'ai oublié de multiplier par la dérivée de l'intérieur de {$tex`${written(scope.part)}`}</>)($flatScope($caseValues(diagnosis('chain-inner-forgotten'), scope), scope)))($flatScope({ name: 'chain-inner-forgotten' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>{$tex`${written(scope.part)}`} est une fonction composée{'\u00a0'}: as-tu tenu compte de ce qu'elle contient{'\u202f'}?</>)($flatScope($caseValues(diagnosis('chain-inner-forgotten'), scope), scope)))($flatScope({ name: 'chain-inner-forgotten' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>On dérive une composée de l'extérieur vers l'intérieur{'\u00a0'}: {$tex`\big(g(u)\big)' = g'(u) \cdot u'`}.</>)($flatScope($caseValues(diagnosis('chain-inner-forgotten'), scope), scope)))($flatScope({ name: 'chain-inner-forgotten' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('chain-inner-forgotten'), scope)).use(breakDown), examples: [{ f: 'x^2\\sin(3x)', attempt: '2x\\sin(3x) + x^2\\cos(3x)' }, ] }, 
{ ...diagnosis('product-as-product'), description: (scope) => ((scope) => ((scope) => <>J'ai dérivé le produit {$tex`${written(scope.part)}`} facteur par facteur</>)($flatScope($caseValues(diagnosis('product-as-product'), scope), scope)))($flatScope({ name: 'product-as-product' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Regarde le produit {$tex`${written(scope.part)}`}{'\u00a0'}: comment dérive-t-on un produit{'\u202f'}?</>)($flatScope($caseValues(diagnosis('product-as-product'), scope), scope)))($flatScope({ name: 'product-as-product' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>La dérivée d'un produit n'est pas le produit des dérivées{'\u00a0'}: {$tex`(uv)' = u'v + uv'`}.</>)($flatScope($caseValues(diagnosis('product-as-product'), scope), scope)))($flatScope({ name: 'product-as-product' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('product-as-product'), scope)).use(breakDown), examples: [{ f: 'x^2\\sin(3x)', attempt: '2x \\cdot 3\\cos(3x)' }, ] }, 
{ ...diagnosis('product-one-term'), description: (scope) => ((scope) => ((scope) => <>J'ai oublié un des deux termes de la dérivée du produit {$tex`${written(scope.part)}`}</>)($flatScope($caseValues(diagnosis('product-one-term'), scope), scope)))($flatScope({ name: 'product-one-term' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Regarde le produit {$tex`${written(scope.part)}`}{'\u00a0'}: combien de termes a la dérivée d'un produit{'\u202f'}?</>)($flatScope($caseValues(diagnosis('product-one-term'), scope), scope)))($flatScope({ name: 'product-one-term' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Chaque facteur est dérivé à son tour{'\u00a0'}: {$tex`(uv)' = u'v + uv'`}.</>)($flatScope($caseValues(diagnosis('product-one-term'), scope), scope)))($flatScope({ name: 'product-one-term' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('product-one-term'), scope)).use(breakDown), examples: [{ f: 'x^2\\sin(3x)', attempt: '2x\\sin(3x)' }, ] }, 
{ ...diagnosis('quotient-sign'), description: (scope) => ((scope) => ((scope) => <>J'ai inversé les termes du numérateur de la dérivée de {$tex`${written(scope.part)}`}</>)($flatScope($caseValues(diagnosis('quotient-sign'), scope), scope)))($flatScope({ name: 'quotient-sign' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Regarde le numérateur de la dérivée de {$tex`${written(scope.part)}`}{'\u00a0'}: dans quel ordre viennent ses termes{'\u202f'}?</>)($flatScope($caseValues(diagnosis('quotient-sign'), scope), scope)))($flatScope({ name: 'quotient-sign' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Le terme où l'on dérive le numérateur vient en premier{'\u00a0'}: {$tex`\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}`}.</>)($flatScope($caseValues(diagnosis('quotient-sign'), scope), scope)))($flatScope({ name: 'quotient-sign' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('quotient-sign'), scope)).use(breakDown), examples: [{ f: '\\frac{e^{2x}}{x+1}', attempt: '\\frac{e^{2x} - 2e^{2x}(x+1)}{(x+1)^2}' }, ] }, 
{ ...diagnosis('quotient-no-square'), description: (scope) => ((scope) => ((scope) => <>J'ai oublié le carré au dénominateur de la dérivée de {$tex`${written(scope.part)}`}</>)($flatScope($caseValues(diagnosis('quotient-no-square'), scope), scope)))($flatScope({ name: 'quotient-no-square' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Regarde le dénominateur de la dérivée de {$tex`${written(scope.part)}`}.</>)($flatScope($caseValues(diagnosis('quotient-no-square'), scope), scope)))($flatScope({ name: 'quotient-no-square' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Le dénominateur est élevé au carré{'\u00a0'}: {$tex`\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}`}.</>)($flatScope($caseValues(diagnosis('quotient-no-square'), scope), scope)))($flatScope({ name: 'quotient-no-square' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('quotient-no-square'), scope)).use(breakDown), examples: [{ f: '\\frac{x}{x+1}', attempt: '\\frac{1}{x+1}' }, ] }, 
{ ...diagnosis('quotient-as-quotient'), description: (scope) => ((scope) => ((scope) => <>J'ai divisé la dérivée du numérateur de {$tex`${written(scope.part)}`} par celle de son dénominateur</>)($flatScope($caseValues(diagnosis('quotient-as-quotient'), scope), scope)))($flatScope({ name: 'quotient-as-quotient' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Regarde le quotient {$tex`${written(scope.part)}`}{'\u00a0'}: comment dérive-t-on un quotient{'\u202f'}?</>)($flatScope($caseValues(diagnosis('quotient-as-quotient'), scope), scope)))($flatScope({ name: 'quotient-as-quotient' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>La dérivée d'un quotient n'est pas le quotient des dérivées{'\u00a0'}: {$tex`\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}`}.</>)($flatScope($caseValues(diagnosis('quotient-as-quotient'), scope), scope)))($flatScope({ name: 'quotient-as-quotient' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('quotient-as-quotient'), scope)).use(breakDown), examples: [{ f: '\\frac{x^2}{x+1}', attempt: '2x' }, ] }, 
{ ...diagnosis('power-exponent-kept'), description: (scope) => ((scope) => ((scope) => <>J'ai gardé l'exposant de {$tex`${written(scope.part)}`} au lieu de le diminuer de 1</>)($flatScope($caseValues(diagnosis('power-exponent-kept'), scope), scope)))($flatScope({ name: 'power-exponent-kept' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Regarde l'exposant dans la dérivée de {$tex`${written(scope.part)}`}.</>)($flatScope($caseValues(diagnosis('power-exponent-kept'), scope), scope)))($flatScope({ name: 'power-exponent-kept' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>L'exposant descend en coefficient et diminue de 1{'\u00a0'}: {$tex`(x^n)' = n x^{n-1}`}.</>)($flatScope($caseValues(diagnosis('power-exponent-kept'), scope), scope)))($flatScope({ name: 'power-exponent-kept' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('power-exponent-kept'), scope)).use(breakDown), examples: [{ f: 'x^3 - 2x', attempt: '3x^3 - 2' }, ] }, 
{ ...diagnosis('power-no-coefficient'), description: (scope) => ((scope) => ((scope) => <>J'ai oublié de multiplier par l'exposant dans la dérivée de {$tex`${written(scope.part)}`}</>)($flatScope($caseValues(diagnosis('power-no-coefficient'), scope), scope)))($flatScope({ name: 'power-no-coefficient' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Dans la dérivée de {$tex`${written(scope.part)}`}, où est passé l'exposant{'\u202f'}?</>)($flatScope($caseValues(diagnosis('power-no-coefficient'), scope), scope)))($flatScope({ name: 'power-no-coefficient' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>L'exposant descend en coefficient{'\u00a0'}: {$tex`(x^n)' = n x^{n-1}`}.</>)($flatScope($caseValues(diagnosis('power-no-coefficient'), scope), scope)))($flatScope({ name: 'power-no-coefficient' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('power-no-coefficient'), scope)).use(breakDown), examples: [{ f: 'x^3 - 2x', attempt: 'x^2 - 2' }, ] }, 
{ ...diagnosis('trig-sign'), description: (scope) => ((scope) => ((scope) => <>Je me suis trompé·e de signe en dérivant {$tex`${written(scope.part)}`}</>)($flatScope($caseValues(diagnosis('trig-sign'), scope), scope)))($flatScope({ name: 'trig-sign' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Vérifie le signe de la dérivée de {$tex`${written(scope.part)}`}.</>)($flatScope($caseValues(diagnosis('trig-sign'), scope), scope)))($flatScope({ name: 'trig-sign' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Seule la dérivée du cosinus a un signe moins{'\u00a0'}: {$tex`(\sin x)' = \cos x`} et {$tex`(\cos x)' = -\sin x`}.</>)($flatScope($caseValues(diagnosis('trig-sign'), scope), scope)))($flatScope({ name: 'trig-sign' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('trig-sign'), scope)).use(breakDown), examples: [{ f: '\\sqrt{x}\\cos(x)', attempt: '\\frac{\\cos x}{2\\sqrt{x}} + \\sqrt{x}\\sin x' }, ] }, 
{ ...diagnosis('constant-kept'), description: (scope) => ((scope) => ((scope) => <>J'ai gardé la constante {$tex`${written(scope.part)}`}</>)($flatScope($caseValues(diagnosis('constant-kept'), scope), scope)))($flatScope({ name: 'constant-kept' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Que vaut la dérivée de {$tex`${written(scope.part)}`}{'\u202f'}?</>)($flatScope($caseValues(diagnosis('constant-kept'), scope), scope)))($flatScope({ name: 'constant-kept' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Une constante ne varie pas{'\u00a0'}: sa dérivée est nulle.</>)($flatScope($caseValues(diagnosis('constant-kept'), scope), scope)))($flatScope({ name: 'constant-kept' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('constant-kept'), scope)).use(breakDown), examples: [{ f: 'x^2 + 3', attempt: '2x + 3' }, ] }, 
{ ...diagnosis('exponential-as-power'), description: (scope) => ((scope) => ((scope) => <>J'ai dérivé l'exponentielle {$tex`${written(scope.part)}`} comme une puissance</>)($flatScope($caseValues(diagnosis('exponential-as-power'), scope), scope)))($flatScope({ name: 'exponential-as-power' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Dans {$tex`${written(scope.part)}`}, la variable est dans l'exposant{'\u00a0'}: est-ce une puissance de {$tex`${formula(scope.variable)}`}{'\u202f'}?</>)($flatScope($caseValues(diagnosis('exponential-as-power'), scope), scope)))($flatScope({ name: 'exponential-as-power' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Une exponentielle n'est pas une puissance de {$tex`x`}{'\u00a0'}: {$tex`(e^x)' = e^x`} et {$tex`(a^x)' = a^x \ln a`}.</>)($flatScope($caseValues(diagnosis('exponential-as-power'), scope), scope)))($flatScope({ name: 'exponential-as-power' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('exponential-as-power'), scope)).use(breakDown), examples: [{ f: 'e^{x^2}', attempt: 'x^2 e^{x^2 - 1} \\cdot 2x' }, ] }, 
{ ...diagnosis('exponential-no-log'), description: (scope) => ((scope) => ((scope) => <>J'ai dérivé {$tex`${written(scope.part)}`} comme si sa base était {$tex`e`}</>)($flatScope($caseValues(diagnosis('exponential-no-log'), scope), scope)))($flatScope({ name: 'exponential-no-log' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Regarde la base de {$tex`${written(scope.part)}`}{'\u00a0'}: est-ce {$tex`e`}{'\u202f'}?</>)($flatScope($caseValues(diagnosis('exponential-no-log'), scope), scope)))($flatScope({ name: 'exponential-no-log' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Une autre base que {$tex`e`} donne un logarithme{'\u00a0'}: {$tex`(a^x)' = a^x \ln a`}.</>)($flatScope($caseValues(diagnosis('exponential-no-log'), scope), scope)))($flatScope({ name: 'exponential-no-log' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('exponential-no-log'), scope)).use(breakDown), examples: [{ f: '2^x', attempt: '2^x' }, ] }, 
{ ...diagnosis('log-base-forgotten'), description: (scope) => ((scope) => ((scope) => <>J'ai dérivé {$tex`${written(scope.part)}`} comme le logarithme népérien</>)($flatScope($caseValues(diagnosis('log-base-forgotten'), scope), scope)))($flatScope({ name: 'log-base-forgotten' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Regarde la base du logarithme {$tex`${written(scope.part)}`}.</>)($flatScope($caseValues(diagnosis('log-base-forgotten'), scope), scope)))($flatScope({ name: 'log-base-forgotten' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Une autre base que {$tex`e`} divise par son logarithme{'\u00a0'}: {$tex`(\log_a x)' = \frac{1}{x \ln a}`}.</>)($flatScope($caseValues(diagnosis('log-base-forgotten'), scope), scope)))($flatScope({ name: 'log-base-forgotten' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('log-base-forgotten'), scope)).use(breakDown), examples: [{ f: '\\log(x)', attempt: '\\frac{1}{x}' }, ] }, 
],
guides: [
{ name: 'break-down', steps: (g) => g.on('part', (scope) => (whole(scope.f))).use(breakDown), examples: [{ f: 'x^3 - 2x', attempt: 'x^2' }, ] }, 
],
}),
grade: (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkModuleName<typeof scope>()('written')
$checkModuleName<typeof scope>()('formula')
$checkModuleName<typeof scope>()('whole')
return (scope.attempt.isEqual(scope.expected)
)
},
})
void (() => {
const read = $checkRead([diagnosis('chain-inner-forgotten'), breakDown, diagnosis('product-as-product'), diagnosis('product-one-term'), diagnosis('quotient-sign'), diagnosis('quotient-no-square'), diagnosis('quotient-as-quotient'), diagnosis('power-exponent-kept'), diagnosis('power-no-coefficient'), diagnosis('trig-sign'), diagnosis('constant-kept'), diagnosis('exponential-as-power'), diagnosis('exponential-no-log'), diagnosis('log-base-forgotten'), ])
read('part')
})
/**
 * The student differentiates `part` with the rule at its top, then is asked the question again.
 * A composition, a product or a quotient is asked in one step, the rule written out with a box for each derivative it needs
 * (`ChainRule`, `ProductRule`, `QuotientRule`), so that the student practises the rule where the mistake is,
 * and goes down to a part only after getting its box wrong.
 * Otherwise (a sum, a constant factor, a function of the table), the parts the rule needs, one after the other,
 * each remediated in turn, then the rule, then `part` itself when it is only a part of the function.
 */
export const breakDown: $Fragment<$Expanded<BreakDownScope>> = (breakDown) => breakDown.choose([{ when: (scope) => (isRule(scope.part, scope.variable, 'chain')), steps: (b) => b.ask(ChainRule, (scope) => ({ f: formula(scope.part), variable: scope.variable, notation: scope.notation })) }, { when: (scope) => (isRule(scope.part, scope.variable, 'product')), steps: (b) => b.ask(ProductRule, (scope) => ({ f: formula(scope.part), variable: scope.variable, notation: scope.notation })) }, { when: (scope) => (isRule(scope.part, scope.variable, 'quotient')), steps: (b) => b.ask(QuotientRule, (scope) => ({ f: formula(scope.part), variable: scope.variable, notation: scope.notation })) }, { steps: (b) => b.on('rule', (scope) => (findRule(scope.part, scope.variable))).choose([{ when: async (scope) => ((await Promise.resolve(countParts(scope.part, scope.variable))) > 0), steps: (b) => b.say((scope) => <>Dérivons d'abord {(countParts(scope.part, scope.variable) > 1 ? 'les parties' : 'la partie')} de {$tex`${written(scope.part)}`}.</>) }, ]).each('inner', (scope) => (listParts(scope.part, scope.variable)), (b) => b.ask(Derivative, (scope) => ({ f: formula(scope.inner), variable: scope.variable, notation: scope.notation }))).say((scope) => <>{(scope.rule === 'sum') ? <>On additionne les dérivées des termes.</> : (scope.rule === 'constant-multiple') ? <>Une constante en facteur reste en facteur{'\u00a0'}: {$tex`(k\,u)' = k\,u'`}.</> : (scope.rule === 'quotient') ? <>{$tex`${written(scope.part)}`} est un quotient{'\u00a0'}: {$tex`\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}`}.</> : (scope.rule === 'chain') ? <>{$tex`${written(scope.part)}`} est une composée{'\u00a0'}: {$tex`\big(g(u)\big)' = g'(u) \cdot u'`}.</> : (scope.rule === 'table') ? <>Retrouve la dérivée de {$tex`${written(scope.part)}`} dans le tableau des dérivées usuelles.</> : null}</>).choose([{ when: (scope) => (isOnlyAPart(scope.part, scope.f)), steps: (b) => b.ask(Derivative, (scope) => ({ f: formula(scope.part), variable: scope.variable, notation: scope.notation })) }, ]) }, ])
$checkModuleName<BreakDownScope>()('isRule')
$checkModuleName<BreakDownScope>()('formula')
$checkModuleName<BreakDownScope>()('findRule')
$checkModuleName<BreakDownScope>()('countParts')
$checkModuleName<BreakDownScope>()('written')
$checkModuleName<BreakDownScope>()('listParts')
$checkModuleName<BreakDownScope>()('isOnlyAPart')
