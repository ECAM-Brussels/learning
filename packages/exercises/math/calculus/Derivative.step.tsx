// Generated from Derivative.step by @learning/step: edit that file, then run `bun run steps`.
import * as $step from '@learning/core'
import * as $components from '@learning/components'
import {
  type DerivativeMistake,
  type DerivativeMistakeCode,
  diagnoseDerivative,
  expr,
  type Expression,
  findDerivativeRule,
  listDerivativeMistakes,
  tex,
  withVariable,
} from '@learning/core'
import {
  ChainRule,
  DerivativeOf,
  notation as notationSchema,
  type Notation,
  ProductRule,
  QuotientRule,
} from './DerivativeRules'
/** A subexpression of the function, as written, in MathJSON. */
type Json = DerivativeMistake['at']
type Data = { f: Expression<'output'>; notation: Notation; variable: string }
type Inputs = { attempt: Expression<'output'> }
/** A subexpression of the function, as written. */
const Part = (props: { json: Json }) => <>{tex`${expr({ json: props.json }).asWritten()}`}</>
/** The mistakes an answer `attempt` for the derivative of `f` comes from, diagnosed once per answer. */
const diagnoses = new WeakMap<Expression<'output'>, DerivativeMistake[]>()
const diagnose = (f: Expression<'output'>, attempt: Expression<'output'>, x: string) => {
  if (!diagnoses.has(attempt)) diagnoses.set(attempt, diagnoseDerivative(f, attempt, x))
  return diagnoses.get(attempt)!
}
/** The frequent mistake `code`: whether differentiating the function allows it, and whether the answer comes from it. */
const comesFrom = (code: DerivativeMistakeCode) => ({
  name: code,
  possible: ({ f, variable }: Data) => listDerivativeMistakes(f, variable).some((m) => m.code === code),
  when: ({ f, variable, attempt }: Data & Inputs) =>
    diagnose(f, attempt, variable).some((m) => m.code === code),
})
/**
 * Where each mistake is made: at its place in the answer when the answer comes from it,
 * else at the first place differentiating the function allows it, else the whole function.
 */
function locateMistakes({ f, variable, attempt }: Data & Inputs) {
  const found = diagnose(f, attempt, variable)
  const possible = listDerivativeMistakes(f, variable)
  return (code: DerivativeMistakeCode) =>
    (found.find((m) => m.code === code) ?? possible.find((m) => m.code === code))?.at ?? f.json
}
/** What `breakDown` reads: the part of the function to differentiate, `target`, and the step's data. */
type BreakDownScope = Data & { target: Json }
/** The parts of `target` its rule needs differentiated first, the variable itself left out. */
const listParts = ({ target, variable }: BreakDownScope) =>
  findDerivativeRule({ json: target }, variable).parts.filter((part) => part !== variable)
/** Whether a rule at the top of `target` is asked in one step, its rule written out with a box for each derivative. */
function isRule(scope: BreakDownScope, rule: 'chain' | 'product' | 'quotient') {
  const found = findDerivativeRule({ json: scope.target }, scope.variable)
  if (rule === 'chain') return found.rule === 'chain' && found.outer !== undefined
  if (rule === 'quotient') return found.rule === 'quotient' && found.parts.length === 2
  return found.rule === rule
}
/** The data of `Derivative`: the function, its variable filled in once, and how the derivative is written. */
const DerivativeData = withVariable(
  {
    /** The function to differentiate, in LaTeX, such as `'x^3 - 2x'`. */
    f: 'expr',
    notation: notationSchema,
  },
  'f',
)
/**
 * The student differentiates `target` with the rule at its top, then is asked the question again.
 * A composition, a product or a quotient is asked in one step, the rule written out with a box for each derivative it needs
 * (`ChainRule`, `ProductRule`, `QuotientRule`), so that the student practises the rule where the mistake is,
 * and goes down to a part only after getting its box wrong.
 * Otherwise (a sum, a constant factor, a function of the table), the parts the rule needs, one after the other,
 * each remediated in turn, then the rule, then `target` itself when it is only a part of the function.
 */
export const breakDown: $step.Fragment<BreakDownScope> = (g) => g.choose([{ name: 'chain', when: (scope) => (isRule(scope, 'chain')), steps: (b) => b.ask(ChainRule, (scope) => ({ f: expr({ json: scope.target }), variable: scope.variable, notation: scope.notation })) }, { name: 'product', when: (scope) => (isRule(scope, 'product')), steps: (b) => b.ask(ProductRule, (scope) => ({ f: expr({ json: scope.target }), variable: scope.variable, notation: scope.notation })) }, { name: 'quotient', when: (scope) => (isRule(scope, 'quotient')), steps: (b) => b.ask(QuotientRule, (scope) => ({ f: expr({ json: scope.target }), variable: scope.variable, notation: scope.notation })) }, { name: 'parts', steps: (b) => b.on('rule', (scope) => (findDerivativeRule({ json: scope.target }, scope.variable).rule)).choose([{ name: 'announce', when: (scope) => (listParts(scope).length > 0), steps: (b) => b.say((scope) => <>Dérivons d'abord {(listParts(scope).length > 1 ? 'les parties' : 'la partie')} de <Part json={scope.target} />.</>) }, ]).each('part', (scope) => (listParts(scope)), (b) => b.ask(Derivative, (scope) => ({ f: expr({ json: scope.part }), variable: scope.variable, notation: scope.notation }))).say((scope) => <>{(scope.rule === 'sum') ? <>On additionne les dérivées des termes.</> : (scope.rule === 'constant-multiple') ? <>Une constante en facteur reste en facteur{'\u00a0'}: {$step.tex`(k\,u)' = k\,u'`}.</> : (scope.rule === 'quotient') ? <><Part json={scope.target} /> est un quotient{'\u00a0'}: {$step.tex`\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}`}.</> : (scope.rule === 'chain') ? <><Part json={scope.target} /> est une composée{'\u00a0'}: {$step.tex`\big(g(u)\big)' = g'(u) \cdot u'`}.</> : (scope.rule === 'table') ? <>Retrouve la dérivée de <Part json={scope.target} /> dans le tableau des dérivées usuelles.</> : null}</>).choose([{ name: 'part', when: (scope) => (JSON.stringify(scope.target) !== JSON.stringify(scope.f.json)), steps: (b) => b.ask(Derivative, (scope) => ({ f: expr({ json: scope.target }), variable: scope.variable, notation: scope.notation })) }, ]) }, ])
$step.checkModuleName<BreakDownScope>()('isRule')
$step.checkModuleName<BreakDownScope>()('expr')
$step.checkModuleName<BreakDownScope>()('findDerivativeRule')
$step.checkModuleName<BreakDownScope>()('listParts')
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
export const Derivative = $step.createStep({
schema: { data: DerivativeData, inputs: { attempt: 'expr' } },
name: "math/calculus/Derivative",
skill: "analysis/derivatives",
prompt: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Calcule la dérivée de {$step.tex`${scope.f}`}</p>
<$components.Attempt><DerivativeOf f={scope.f} variable={scope.variable} notation={scope.notation} /> {scope.fields.attempt}</$components.Attempt>
</>)
},
feedback: $step.feedback({
compute: (v) => v.answered('at', (scope) => {
const at = locateMistakes(scope)
return at
}),
answer: (scope) => ({ attempt: scope.f.diff(scope.variable) }),
correctExamples: [{ f: 'x^2\\sin(3x)', attempt: 'x(2\\sin(3x) + 3x\\cos(3x))' }, ],
ask: (scope) => <>Tu avais d'abord trouvé {$step.tex`${scope.attempt}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ ...comesFrom('chain-inner-forgotten'), hint: (scope) => ((scope) => ((scope) => <><Part json={scope.target} /> est une fonction composée{'\u00a0'}: as-tu tenu compte de ce qu'elle contient{'\u202f'}?</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'chain-inner-forgotten' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai oublié de multiplier par la dérivée de l'intérieur de <Part json={scope.target} /></>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'chain-inner-forgotten' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>On dérive une composée de l'extérieur vers l'intérieur{'\u00a0'}: {$step.tex`\big(g(u)\big)' = g'(u) \cdot u'`}.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'chain-inner-forgotten' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'chain-inner-forgotten' as const }, scope))).use(breakDown), examples: [{ f: 'x^2\\sin(3x)', attempt: '2x\\sin(3x) + x^2\\cos(3x)' }, ] }, 
{ ...comesFrom('product-as-product'), hint: (scope) => ((scope) => ((scope) => <>Regarde le produit <Part json={scope.target} />{'\u00a0'}: comment dérive-t-on un produit{'\u202f'}?</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'product-as-product' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai dérivé le produit <Part json={scope.target} /> facteur par facteur</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'product-as-product' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>La dérivée d'un produit n'est pas le produit des dérivées{'\u00a0'}: {$step.tex`(uv)' = u'v + uv'`}.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'product-as-product' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'product-as-product' as const }, scope))).use(breakDown), examples: [{ f: 'x^2\\sin(3x)', attempt: '2x \\cdot 3\\cos(3x)' }, ] }, 
{ ...comesFrom('product-one-term'), hint: (scope) => ((scope) => ((scope) => <>Regarde le produit <Part json={scope.target} />{'\u00a0'}: combien de termes a la dérivée d'un produit{'\u202f'}?</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'product-one-term' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai oublié un des deux termes de la dérivée du produit <Part json={scope.target} /></>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'product-one-term' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Chaque facteur est dérivé à son tour{'\u00a0'}: {$step.tex`(uv)' = u'v + uv'`}.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'product-one-term' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'product-one-term' as const }, scope))).use(breakDown), examples: [{ f: 'x^2\\sin(3x)', attempt: '2x\\sin(3x)' }, ] }, 
{ ...comesFrom('quotient-sign'), hint: (scope) => ((scope) => ((scope) => <>Regarde le numérateur de la dérivée de <Part json={scope.target} />{'\u00a0'}: dans quel ordre viennent ses termes{'\u202f'}?</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'quotient-sign' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai inversé les termes du numérateur de la dérivée de <Part json={scope.target} /></>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'quotient-sign' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Le terme où l'on dérive le numérateur vient en premier{'\u00a0'}: {$step.tex`\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}`}.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'quotient-sign' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'quotient-sign' as const }, scope))).use(breakDown), examples: [{ f: '\\frac{e^{2x}}{x+1}', attempt: '\\frac{e^{2x} - 2e^{2x}(x+1)}{(x+1)^2}' }, ] }, 
{ ...comesFrom('quotient-no-square'), hint: (scope) => ((scope) => ((scope) => <>Regarde le dénominateur de la dérivée de <Part json={scope.target} />.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'quotient-no-square' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai oublié le carré au dénominateur de la dérivée de <Part json={scope.target} /></>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'quotient-no-square' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Le dénominateur est élevé au carré{'\u00a0'}: {$step.tex`\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}`}.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'quotient-no-square' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'quotient-no-square' as const }, scope))).use(breakDown), examples: [{ f: '\\frac{x}{x+1}', attempt: '\\frac{1}{x+1}' }, ] }, 
{ ...comesFrom('quotient-as-quotient'), hint: (scope) => ((scope) => ((scope) => <>Regarde le quotient <Part json={scope.target} />{'\u00a0'}: comment dérive-t-on un quotient{'\u202f'}?</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'quotient-as-quotient' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai divisé la dérivée du numérateur de <Part json={scope.target} /> par celle de son dénominateur</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'quotient-as-quotient' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>La dérivée d'un quotient n'est pas le quotient des dérivées{'\u00a0'}: {$step.tex`\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}`}.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'quotient-as-quotient' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'quotient-as-quotient' as const }, scope))).use(breakDown), examples: [{ f: '\\frac{x^2}{x+1}', attempt: '2x' }, ] }, 
{ ...comesFrom('power-exponent-kept'), hint: (scope) => ((scope) => ((scope) => <>Regarde l'exposant dans la dérivée de <Part json={scope.target} />.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'power-exponent-kept' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai gardé l'exposant de <Part json={scope.target} /> au lieu de le diminuer de 1</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'power-exponent-kept' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>L'exposant descend en coefficient et diminue de 1{'\u00a0'}: {$step.tex`(x^n)' = n x^{n-1}`}.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'power-exponent-kept' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'power-exponent-kept' as const }, scope))).use(breakDown), examples: [{ f: 'x^3 - 2x', attempt: '3x^3 - 2' }, ] }, 
{ ...comesFrom('power-no-coefficient'), hint: (scope) => ((scope) => ((scope) => <>Dans la dérivée de <Part json={scope.target} />, où est passé l'exposant{'\u202f'}?</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'power-no-coefficient' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai oublié de multiplier par l'exposant dans la dérivée de <Part json={scope.target} /></>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'power-no-coefficient' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>L'exposant descend en coefficient{'\u00a0'}: {$step.tex`(x^n)' = n x^{n-1}`}.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'power-no-coefficient' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'power-no-coefficient' as const }, scope))).use(breakDown), examples: [{ f: 'x^3 - 2x', attempt: 'x^2 - 2' }, ] }, 
{ ...comesFrom('trig-sign'), hint: (scope) => ((scope) => ((scope) => <>Vérifie le signe de la dérivée de <Part json={scope.target} />.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'trig-sign' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>Je me suis trompé·e de signe en dérivant <Part json={scope.target} /></>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'trig-sign' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Seule la dérivée du cosinus a un signe moins{'\u00a0'}: {$step.tex`(\sin x)' = \cos x`} et {$step.tex`(\cos x)' = -\sin x`}.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'trig-sign' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'trig-sign' as const }, scope))).use(breakDown), examples: [{ f: '\\sqrt{x}\\cos(x)', attempt: '\\frac{\\cos x}{2\\sqrt{x}} + \\sqrt{x}\\sin x' }, ] }, 
{ ...comesFrom('constant-kept'), hint: (scope) => ((scope) => ((scope) => <>Que vaut la dérivée de <Part json={scope.target} />{'\u202f'}?</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'constant-kept' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai gardé la constante <Part json={scope.target} /></>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'constant-kept' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Une constante ne varie pas{'\u00a0'}: sa dérivée est nulle.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'constant-kept' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'constant-kept' as const }, scope))).use(breakDown), examples: [{ f: 'x^2 + 3', attempt: '2x + 3' }, ] }, 
{ ...comesFrom('exponential-as-power'), hint: (scope) => ((scope) => ((scope) => <>Dans <Part json={scope.target} />, la variable est dans l'exposant{'\u00a0'}: est-ce une puissance de {$step.tex`${expr({ json: scope.variable })}`}{'\u202f'}?</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'exponential-as-power' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai dérivé l'exponentielle <Part json={scope.target} /> comme une puissance</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'exponential-as-power' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Une exponentielle n'est pas une puissance de {$step.tex`x`}{'\u00a0'}: {$step.tex`(e^x)' = e^x`} et {$step.tex`(a^x)' = a^x \ln a`}.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'exponential-as-power' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'exponential-as-power' as const }, scope))).use(breakDown), examples: [{ f: 'e^{x^2}', attempt: 'x^2 e^{x^2 - 1} \\cdot 2x' }, ] }, 
{ ...comesFrom('exponential-no-log'), hint: (scope) => ((scope) => ((scope) => <>Regarde la base de <Part json={scope.target} />{'\u00a0'}: est-ce {$step.tex`e`}{'\u202f'}?</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'exponential-no-log' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai dérivé <Part json={scope.target} /> comme si sa base était {$step.tex`e`}</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'exponential-no-log' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Une autre base que {$step.tex`e`} donne un logarithme{'\u00a0'}: {$step.tex`(a^x)' = a^x \ln a`}.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'exponential-no-log' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'exponential-no-log' as const }, scope))).use(breakDown), examples: [{ f: '2^x', attempt: '2^x' }, ] }, 
{ ...comesFrom('log-base-forgotten'), hint: (scope) => ((scope) => ((scope) => <>Regarde la base du logarithme <Part json={scope.target} />.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'log-base-forgotten' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai dérivé <Part json={scope.target} /> comme le logarithme népérien</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'log-base-forgotten' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Une autre base que {$step.tex`e`} divise par son logarithme{'\u00a0'}: {$step.tex`(\log_a x)' = \frac{1}{x \ln a}`}.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'log-base-forgotten' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'log-base-forgotten' as const }, scope))).use(breakDown), examples: [{ f: '\\log(x)', attempt: '\\frac{1}{x}' }, ] }, 
],
guides: [
{ name: 'break-down', steps: (g) => g.on('target', (scope) => (scope.f.json)).use(breakDown), examples: [{ f: 'x^3 - 2x', attempt: 'x^2' }, ] }, 
],
}),
grade: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.inputs, ctx.computed)
$step.checkModuleName<typeof scope>()('locateMistakes')
$step.checkModuleName<typeof scope>()('expr')
return (scope.f.diff(scope.variable).isEqual(scope.attempt)
)
},
})
