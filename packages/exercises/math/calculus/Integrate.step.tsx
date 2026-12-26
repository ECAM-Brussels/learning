// Generated from Integrate.step by @learning/step: edit that file, then run `bun run steps`.
import * as $step from '@learning/core'
import * as $components from '@learning/components'
import {
  type AntiderivativeMistake,
  type AntiderivativeMistakeCode,
  diagnoseAntiderivative,
  expr as parse,
  type Expression,
  findDerivativeRule,
  findLinearInside,
  integrateByTable,
  listAntiderivativeMistakes,
  tex,
  withVariable,
} from '@learning/core'
import { allKeyed } from 'es-toolkit'
import * as v from 'valibot'
import { Derivative } from './Derivative'
import { techniqueScaffold } from './IntegrationTechniques'
type Json = AntiderivativeMistake['at']
type Data = { expr: Expression<'output'>; variable: string }
type Inputs = { attempt: Expression<'output'> }
const Part = (props: { json: Json }) => <>{tex`${parse({ json: props.json }).asWritten()}`}</>
/** Whether `attempt` holds a constant of integration, such as `+ C`: a symbol left once the antiderivative in `x` is taken away. */
const hasConstant = (f: Expression<'output'>, attempt: Expression<'output'>, x: string) =>
  attempt
    .subtract(f.integrate(x))
    .simplify()
    .apply()
    .then((e) => e.hasSymbol())
/** The mistakes an antiderivative `attempt` of `f` comes from, diagnosed once per answer. */
const diagnoses = new WeakMap<Expression<'output'>, AntiderivativeMistake[]>()
const diagnose = (f: Expression<'output'>, attempt: Expression<'output'>, x: string) => {
  if (!diagnoses.has(attempt)) diagnoses.set(attempt, diagnoseAntiderivative(f, attempt, x))
  return diagnoses.get(attempt)!
}
/** The frequent mistake `code`: whether integrating the function allows it, and whether the answer comes from it. */
const comesFrom = (code: AntiderivativeMistakeCode) => ({
  name: code,
  possible: ({ expr: f, variable }: Data) =>
    code === 'coefficient' || listAntiderivativeMistakes(f, variable).some((m) => m.code === code),
  when: ({ expr: f, variable, attempt }: Data & Inputs) =>
    diagnose(f, attempt, variable).some((m) => m.code === code),
})
/**
 * Where each mistake is made: at its place in the answer when the answer comes from it,
 * else at the first place integrating the function allows it, else the whole function.
 */
function locateMistakes({ expr: f, variable, attempt }: Data & Inputs) {
  const found = diagnose(f, attempt, variable)
  const possible = listAntiderivativeMistakes(f, variable)
  return (code: AntiderivativeMistakeCode) =>
    (found.find((m) => m.code === code) ?? possible.find((m) => m.code === code))?.at ?? f.json
}
/** The inside `ax + b` of the place where the answer integrated a linear inside wrong, if any. */
function findWrongInside({ expr: f, variable, attempt }: Data & Inputs) {
  const found = diagnose(f, attempt, variable).find(
    (m) => m.code === 'inner-not-divided' || m.code === 'inner-multiplied',
  )
  return found && findLinearInside({ json: found.at }, variable) ? found.at : null
}
/** The terms of a sum that the table integrates, one by one; null for any other function. */
function listTerms({ expr: f, variable }: Data) {
  const found = findDerivativeRule(f, variable)
  return found.rule === 'sum' && found.parts.length > 1 && integrateByTable(f, variable) !== undefined
    ? found.parts
    : null
}
/**
 * The answer checked by differentiating it, then the question again;
 * for an integral that needs a technique, the student chooses it and applies it instead.
 */
export const checkByDifferentiating: $step.Fragment<Data & Inputs> = (g) => g.choose([{ name: 'differentiate', when: (scope) => (integrateByTable(scope.expr, scope.variable) !== undefined), steps: (b) => b.say((scope) => <>Vérifions ta réponse en la dérivant.</>).ask(Derivative, (scope) => ({ f: scope.attempt, variable: scope.variable })).say((scope) => <>Compare avec {$step.tex`${scope.expr}`}, la fonction à intégrer.</>) }, { name: 'technique', steps: (b) => b.use(techniqueScaffold).say((scope) => <>Termine le calcul.</>) }, ])
$step.checkModuleName<Data & Inputs>()('integrateByTable')
/** A linear inside `ax + b` integrated wrong: the rule in one step (`LinearInside`), or else the check. */
export const linearInsideOrCheck: $step.Fragment<Data & Inputs> = (g) => g.choose([{ name: 'linear-inside', steps: (b) => b.on('inside', (scope) => (findWrongInside(scope))).ask(LinearInside, (scope) => ({ f: parse({ json: scope.inside }), variable: scope.variable })) }, { name: 'check', steps: (b) => b.use(checkByDifferentiating) }, ])
$step.checkModuleName<Data & Inputs>()('findWrongInside')
$step.checkModuleName<Data & Inputs>()('parse')
/**
 * The antiderivatives of a sum's terms, asked one after the other:
 * a fragment of its own, whose declared scope lets `Antiderivative` ask itself without TypeScript losing its type.
 */
export const eachTerm: $step.Fragment<{ terms: Json[]; variable: string }> = (g) => g.each('term', (scope) => (scope.terms), (b) => b.ask(Antiderivative, (scope) => ({ expr: parse({ json: scope.term }), variable: scope.variable })))
$step.checkModuleName<{ terms: Json[]; variable: string }>()('parse')
/** The data of `Antiderivative`: the function, and its variable filled in once. */
const AntiderivativeData = withVariable(
  {
    /** The function to integrate, in LaTeX. */
    expr: 'expr',
  },
  'expr',
)
/**
 * Asks for the antiderivatives of a function, in its variable: `variable`, or else its only unknown.
 * The answer must have the function as derivative and a constant, such as `+ C`:
 * without it, the coach asks whether it is the only one.
 * A wrong answer is diagnosed by differentiating it (`diagnoseAntiderivative`):
 * a frequent mistake gets a hint where it is made, then the question again;
 * if it comes back, the rule at that place in one step (`LinearInside` for an inside `ax + b`),
 * or the answer checked by differentiating it.
 * An answer no frequent mistake gives leads to each term of a sum, or to the check.
 * Once right, the student says which mistake the first answer came from.
 *
 * @example
 * <Antiderivative id="primitive" expr="3x^2 + 2x" />
 * <Antiderivative id="primitive-t" expr="g t" variable="t" />
 */
export const Antiderivative = $step.createStep({
schema: { data: AntiderivativeData, inputs: { attempt: 'expr' } },
name: "math/calculus/Integrate/Antiderivative",
skill: (scope) => ((integrateByTable(scope.expr, scope.variable) === undefined ? 'analysis/integrals' : 'analysis/integrals/table')),
compute: (v) => v.answered('isAntiderivative', (scope) => {
const isAntiderivative = scope.attempt.diff(scope.variable).isEqual(scope.expr)
return isAntiderivative
}).answered('constant', (scope) => {
const constant = hasConstant(scope.expr, scope.attempt, scope.variable)
return constant
}),
prompt: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Détermine <strong>les primitives</strong>{'\u00a0'}:</p>
<$components.Attempt>{$step.tex.display`\int ${scope.expr} \, \mathrm{d}${parse({ json: scope.variable })} =`} {scope.fields.attempt}</$components.Attempt>
</>)
},
feedback: $step.feedback({
compute: (v) => v.answered('at', (scope) => {
const at = locateMistakes(scope)
return at
}).answered('factor', (scope) => {
const factor = diagnose(scope.expr, scope.attempt, scope.variable).find((m) => m.code === 'coefficient')?.factor
return factor
}),
answer: (scope) => ({ attempt: scope.expr.integrate(scope.variable).add('C') }),
correctExamples: [{ expr: 'x^3', attempt: '\\frac{1}{4}x^4 + K' }, ],
ask: (scope) => <>Tu avais d'abord trouvé {$step.tex`${scope.attempt}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ name: 'constant', when: async (scope) => ((await scope.attempt.diff(scope.variable).isEqual(scope.expr)) && !(await hasConstant(scope.expr, scope.attempt, scope.variable))), tell: (scope) => <>Est-ce l'unique primitive{'\u202f'}? Ajoute une constante d'intégration.</>, examples: [{ expr: '3x^2 + 2x', attempt: 'x^3 + x^2' }, ] }, 
{ ...comesFrom('inner-not-divided'), hint: (scope) => ((scope) => ((scope) => <>Dérive ta primitive de <Part json={scope.target} />{'\u00a0'}: que donne l'intérieur{'\u202f'}?</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'inner-not-divided' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai oublié de diviser par la dérivée de l'intérieur de <Part json={scope.target} /></>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'inner-not-divided' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>On divise par la dérivée de l'intérieur{'\u00a0'}: {$step.tex`\displaystyle \int g(ax+b)\,\mathrm dx = \frac{1}{a}G(ax+b) + C`}.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'inner-not-divided' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'inner-not-divided' as const }, scope))).use(linearInsideOrCheck), examples: [{ expr: '\\cos(3x)', attempt: '\\sin(3x) + C' }, ] }, 
{ ...comesFrom('inner-multiplied'), hint: (scope) => ((scope) => ((scope) => <>Dérive ta primitive de <Part json={scope.target} />{'\u00a0'}: que donne l'intérieur{'\u202f'}?</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'inner-multiplied' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai multiplié par la dérivée de l'intérieur de <Part json={scope.target} /> au lieu de diviser</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'inner-multiplied' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Dériver multiplie par la dérivée de l'intérieur, intégrer divise par elle{'\u00a0'}: {$step.tex`\displaystyle \int g(ax+b)\,\mathrm dx = \frac{1}{a}G(ax+b) + C`}.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'inner-multiplied' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'inner-multiplied' as const }, scope))).use(linearInsideOrCheck), examples: [{ expr: '\\cos(3x)', attempt: '3\\sin(3x) + C' }, ] }, 
{ ...comesFrom('power-not-divided'), hint: (scope) => ((scope) => ((scope) => <>Dérive ta primitive de <Part json={scope.target} />{'\u00a0'}: retrouves-tu <Part json={scope.target} />{'\u202f'}?</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'power-not-divided' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai augmenté l'exposant de <Part json={scope.target} /> sans diviser par le nouvel exposant</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'power-not-divided' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>On divise par le nouvel exposant{'\u00a0'}: {$step.tex`\displaystyle \int x^n\,\mathrm dx = \frac{x^{n+1}}{n+1} + C`}.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'power-not-divided' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'power-not-divided' as const }, scope))).use(checkByDifferentiating), examples: [{ expr: 'x^3', attempt: 'x^4 + C' }, ] }, 
{ ...comesFrom('differentiated'), hint: (scope) => ((scope) => ((scope) => <>On cherche une fonction dont la dérivée est <Part json={scope.target} />{'\u00a0'}: dérive ta réponse pour le vérifier.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'differentiated' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai dérivé au lieu d'intégrer</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'differentiated' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Une primitive {$step.tex`F`} de {$step.tex`f`} vérifie {$step.tex`F' = f`}{'\u00a0'}: on remonte la dérivée.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'differentiated' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'differentiated' as const }, scope))).use(checkByDifferentiating), examples: [{ expr: 'x^3', attempt: '3x^2' }, ] }, 
{ ...comesFrom('trig-sign'), hint: (scope) => ((scope) => ((scope) => <>Vérifie le signe de ta primitive de <Part json={scope.target} /> en la dérivant.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'trig-sign' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>Je me suis trompé·e de signe en intégrant <Part json={scope.target} /></>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'trig-sign' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Comme {$step.tex`(\cos x)' = -\sin x`}, {$step.tex`\displaystyle \int \sin x\,\mathrm dx = -\cos x + C`} et {$step.tex`\displaystyle \int \cos x\,\mathrm dx = \sin x + C`}.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'trig-sign' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'trig-sign' as const }, scope))).use(checkByDifferentiating), examples: [{ expr: '\\sin(3x)', attempt: '\\frac{1}{3}\\cos(3x) + C' }, ] }, 
{ ...comesFrom('constant-kept'), hint: (scope) => ((scope) => ((scope) => <>Quelle fonction a pour dérivée <Part json={scope.target} />{'\u202f'}?</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'constant-kept' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai gardé la constante <Part json={scope.target} /> au lieu de l'intégrer</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'constant-kept' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Une constante s'intègre en {$step.tex`\displaystyle \int k\,\mathrm dx = kx + C`}.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'constant-kept' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'constant-kept' as const }, scope))).use(checkByDifferentiating), examples: [{ expr: 'x + 3', attempt: '\\frac{x^2}{2} + 3' }, ] }, 
{ ...comesFrom('reciprocal-power-as-log'), hint: (scope) => ((scope) => ((scope) => <>Écris <Part json={scope.target} /> comme une puissance de {$step.tex`${parse({ json: scope.variable })}`}.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'reciprocal-power-as-log' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai intégré <Part json={scope.target} /> avec un logarithme</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'reciprocal-power-as-log' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Seul {$step.tex`\frac{1}{x}`} donne un logarithme{'\u00a0'}: {$step.tex`\frac{1}{x^n} = x^{-n}`} s'intègre comme une puissance.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'reciprocal-power-as-log' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'reciprocal-power-as-log' as const }, scope))).use(checkByDifferentiating), examples: [{ expr: '\\frac{1}{x^2}', attempt: '\\ln(x^2)' }, ] }, 
{ ...comesFrom('log-of-denominator'), hint: (scope) => ((scope) => ((scope) => <>Dérive le logarithme que tu as écrit pour <Part json={scope.target} />{'\u00a0'}: retrouves-tu <Part json={scope.target} />{'\u202f'}?</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'log-of-denominator' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai pris le logarithme du dénominateur de <Part json={scope.target} /></>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'log-of-denominator' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>{$step.tex`\displaystyle \int \frac{u'}{u}\,\mathrm dx = \ln|u| + C`} demande la dérivée du dénominateur au numérateur.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'log-of-denominator' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'log-of-denominator' as const }, scope))).use(checkByDifferentiating), examples: [{ expr: '\\frac{1}{x^2+1}', attempt: '\\ln(x^2+1)' }, ] }, 
{ ...comesFrom('product-as-product'), hint: (scope) => ((scope) => ((scope) => <><Part json={scope.target} /> est un produit{'\u00a0'}: dérive ta réponse pour la vérifier.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'product-as-product' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai intégré le produit <Part json={scope.target} /> facteur par facteur</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'product-as-product' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>La primitive d'un produit n'est pas le produit des primitives{'\u00a0'}: la dérivée d'un produit a deux termes.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'product-as-product' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'product-as-product' as const }, scope))).use(checkByDifferentiating), examples: [{ expr: 'x e^x', attempt: '\\frac{x^2}{2} e^x' }, ] }, 
{ ...comesFrom('quotient-as-quotient'), hint: (scope) => ((scope) => ((scope) => <><Part json={scope.target} /> est un quotient{'\u00a0'}: dérive ta réponse pour la vérifier.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'quotient-as-quotient' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai divisé les primitives du numérateur et du dénominateur de <Part json={scope.target} /></>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'quotient-as-quotient' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>La primitive d'un quotient n'est pas le quotient des primitives.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'quotient-as-quotient' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'quotient-as-quotient' as const }, scope))).use(checkByDifferentiating), examples: [{ expr: '\\frac{x^2}{e^x}', attempt: '\\frac{x^3}{3e^x} + C' }, ] }, 
{ ...comesFrom('exponential-as-power'), hint: (scope) => ((scope) => ((scope) => <>Dans <Part json={scope.target} />, la variable est dans l'exposant{'\u00a0'}: est-ce une puissance de {$step.tex`${parse({ json: scope.variable })}`}{'\u202f'}?</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'exponential-as-power' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai intégré l'exponentielle <Part json={scope.target} /> comme une puissance</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'exponential-as-power' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>{$step.tex`\displaystyle \int e^x\,\mathrm dx = e^x + C`} et {$step.tex`\displaystyle \int a^x\,\mathrm dx = \frac{a^x}{\ln a} + C`}.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'exponential-as-power' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'exponential-as-power' as const }, scope))).use(checkByDifferentiating), examples: [{ expr: 'e^x', attempt: '\\frac{e^{x+1}}{x+1}' }, ] }, 
{ ...comesFrom('exponential-no-log'), hint: (scope) => ((scope) => ((scope) => <>Dérive ta primitive de <Part json={scope.target} />{'\u00a0'}: que donne sa base{'\u202f'}?</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'exponential-no-log' as const }, scope)), choice: (scope) => ((scope) => ((scope) => <>J'ai intégré <Part json={scope.target} /> comme si sa base était {$step.tex`e`}</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'exponential-no-log' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>{$step.tex`\displaystyle \int a^x\,\mathrm dx = \frac{a^x}{\ln a} + C`}.</>)($step.flatScope({ target: scope.at(scope.name) }, scope)))($step.flatScope({ name: 'exponential-no-log' as const }, scope)), steps: (g) => g.on('target', (scope) => ((scope) => (scope.at(scope.name)))($step.flatScope({ name: 'exponential-no-log' as const }, scope))).use(checkByDifferentiating), examples: [{ expr: '2^x', attempt: '2^x + C' }, ] }, 
{ ...comesFrom('coefficient'), hint: (scope) => ((scope) => <>Dérive ta réponse{'\u00a0'}: tu obtiens {$step.tex`${(scope.factor ?? '')}`} fois la fonction à intégrer.</>)($step.flatScope({ name: 'coefficient' as const }, scope)), choice: (scope) => ((scope) => <>Je me suis trompé·e d'un facteur constant</>)($step.flatScope({ name: 'coefficient' as const }, scope)), tip: (scope) => ((scope) => <>Vérifie une primitive en la dérivant{'\u00a0'}: on doit retrouver la fonction exactement.</>)($step.flatScope({ name: 'coefficient' as const }, scope)), steps: (g) => g.use(checkByDifferentiating), examples: [{ expr: 'x\\cos(x^2)', attempt: '\\sin(x^2) + C' }, ] }, 
],
guides: [
{ name: 'each-term', steps: (g) => g.on('terms', (scope) => (listTerms(scope))).say((scope) => <>Intégrons chaque terme.</>).use(eachTerm).say((scope) => <>On additionne leurs primitives, avec une seule constante.</>), examples: [{ expr: '3x^2 + 2x', attempt: 'x^2 + C' }, ] }, 
{ name: 'check', steps: (g) => g.use(checkByDifferentiating), examples: [{ expr: 'x^3', attempt: 'x^2 + x + C' }, ] }, 
],
}),
grade: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.inputs, ctx.computed)
$step.checkModuleName<typeof scope>()('integrateByTable')
$step.checkModuleName<typeof scope>()('hasConstant')
$step.checkModuleName<typeof scope>()('parse')
$step.checkModuleName<typeof scope>()('locateMistakes')
$step.checkModuleName<typeof scope>()('diagnose')
$step.checkModuleName<typeof scope>()('listTerms')
return (scope.isAntiderivative && scope.constant
)
},
})
/** The data of `LinearInside`: a function of the table at a linear inside, and its variable. */
export const LinearInsideData = v.pipe(
  withVariable(
    {
      /** The function to integrate, such as `'\\cos(3x)'` or `'e^{2x+1}'`. */
      f: 'expr',
    },
    'f',
  ),
  v.check(
    ({ f, variable }) => findLinearInside(f, variable) !== undefined,
    'LinearInside needs a function of the table at an inside ax + b, such as \\cos(3x)',
  ),
)
/** The outside of `f`, a function of `x`, when it is a composition: `\\cos x` for `\\cos(3x)`. */
function findOuter(f: Expression<'output'>, x: string) {
  const { outer } = findDerivativeRule(f, x)
  return outer === undefined ? undefined : parse({ json: outer })
}
/**
 * Asks for an antiderivative of `g(ax + b)` in one step, as two factors written apart,
 * `\frac{1}{a}` and `G(ax + b)`, so that dividing by the derivative of the inside becomes part of the rule.
 * The factors may come in either order.
 * After a wrong factor, the coach says what it is; after a wrong antiderivative,
 * the student integrates the outside alone, then puts the inside back.
 *
 * @example
 * <LinearInside id="interieur" f="\cos(3x)" />
 */
export const LinearInside = $step.createStep({
schema: { data: LinearInsideData, inputs: { attemptFactor: 'expr', attemptPrimitive: 'expr' } },
name: "math/calculus/Integrate/LinearInside",
skill: "analysis/integrals/table",
compute: (v) => v.asked('linear', (scope) => {
const linear = findLinearInside(scope.f, scope.variable)!
return linear
}).asked('inside', (scope) => {
const inside = parse({ json: scope.linear.inside })
return inside
}).asked('slope', (scope) => {
const slope = parse({ json: scope.linear.slope })
return slope
}).asked('outer', (scope) => {
const outer = findOuter(scope.f, scope.variable)
return outer
}).answered('box', (scope) => {
const box = findFactorBox(scope.slope, { attemptFactor: scope.attemptFactor, attemptPrimitive: scope.attemptPrimitive })
return box
}).answered('right', (scope) => {
const right = scope.box ? (scope.box === 'factor' ? scope.attemptPrimitive : scope.attemptFactor).diff(scope.variable).isEqual(scope.f.multiply(scope.slope)) : false
return right
}),
prompt: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>L'intérieur de {$step.tex`${scope.f}`} est {$step.tex`${scope.inside}`}. Complète une primitive{'\u00a0'}: un facteur, puis une primitive de l'extérieur calculée en {$step.tex`${scope.inside}`}.</p>
<$components.Attempt>{$step.tex`\displaystyle \int ${scope.f} \, \mathrm{d}${parse({ json: scope.variable })} =`} {scope.fields.attemptFactor} {$step.tex`\cdot`} {scope.fields.attemptPrimitive} {$step.tex`+ C`}</$components.Attempt>
</>)
},
feedback: $step.feedback({
guides: [
{ name: 'factor', when: (scope) => (!scope.box), steps: (g) => g.say((scope) => <>Le facteur est l'inverse de la dérivée de l'intérieur, {$step.tex`${scope.inside}`}.</>), examples: [{ f: '\\cos(3x)', attemptFactor: '3', attemptPrimitive: '\\sin(3x)' }, ] }, 
{ name: 'outside', steps: (g) => g.on('outer').say((scope) => <>Intégrons l'extérieur seul.</>).ask(Antiderivative, (scope) => ({ expr: scope.outer, variable: scope.variable })).say((scope) => <>Remplace {$step.tex`${parse({ json: scope.variable })}`} par {$step.tex`${scope.inside}`} dans cette primitive.</>), examples: [{ f: '\\cos(3x)', attemptFactor: '\\frac{1}{3}', attemptPrimitive: '-\\sin(3x)' }, ] }, 
{ name: 'differentiate', steps: (g) => g.say((scope) => <>Dérive ta primitive{'\u00a0'}: tu dois retrouver {$step.tex`${scope.f}`} fois {$step.tex`${scope.slope}`}.</>), examples: [{ f: '\\frac{1}{2x+1}', attemptFactor: '\\frac{1}{2}', attemptPrimitive: '\\ln(x)' }, ] }, 
],
}),
migrations: [({ data, state: { factor, primitive, ...state } }) => ({ data, state: { ...state, attemptFactor: factor, attemptPrimitive: primitive } }), ],
grade: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.inputs, ctx.computed)
$step.checkModuleName<typeof scope>()('findLinearInside')
$step.checkModuleName<typeof scope>()('parse')
$step.checkModuleName<typeof scope>()('findOuter')
$step.checkModuleName<typeof scope>()('findFactorBox')
return (scope.right
)
},
})
/** Which box holds the factor `1/a`: `factor`, as asked, `primitive`, the two swapped, or neither. */
async function findFactorBox(
  slope: Expression<'output'>,
  inputs: { attemptFactor: Expression<'output'>; attemptPrimitive: Expression<'output'> },
) {
  const inverse = parse(1).divide(slope)
  const { factor, primitive } = await allKeyed({
    factor: inputs.attemptFactor.isEqual(inverse),
    primitive: inputs.attemptPrimitive.isEqual(inverse),
  })
  if (factor) return 'factor'
  return primitive ? 'primitive' : undefined
}
/** The value of an antiderivative of `f` at `at`, with the constant sympy chooses. */
const primitiveAt = (f: Expression<'output'>, x: string, at: Expression<'output'>) =>
  parse({ json: ['Subs', ['Integrate', f.json, x], x, at.json] })
/** The data of `Integrate`: the function, its bounds, and its variable filled in once. */
const IntegrateData = withVariable(
  {
    /** The function to integrate, in LaTeX. */
    expr: 'expr',
    /** The lower bound, in LaTeX. */
    low: 'expr',
    /** The upper bound, in LaTeX. */
    high: 'expr',
  },
  'expr',
)
/**
 * Asks for a definite integral.
 * Its evaluation slips are recognised from the number, and the coach says so at once:
 * the bounds swapped, `F(a)` forgotten, or added rather than subtracted.
 * After any other wrong answer, the student finds the antiderivatives (`Antiderivative`, with its own help),
 * then is asked again.
 *
 * @example
 * <Integrate id="integrale" expr="3x^2 + 2x" low="0" high="2" />
 * <Integrate id="travail" expr="F(s)" low="0" high="L" variable="s" />
 */
export const Integrate = $step.createStep({
schema: { data: IntegrateData, inputs: { attempt: 'expr' } },
name: "math/calculus/Integrate",
skill: "analysis/integrals/definite",
compute: (v) => v.asked('atHigh', (scope) => {
const atHigh = primitiveAt(scope.expr, scope.variable, scope.high)
return atHigh
}).asked('atLow', (scope) => {
const atLow = primitiveAt(scope.expr, scope.variable, scope.low)
return atLow
}),
prompt: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Calcule l'<strong>intégrale définie</strong> suivante{'\u00a0'}:</p>
<$components.Attempt>{$step.tex.display`\int_{${scope.low}}^{${scope.high}} ${scope.expr} \, \mathrm{d}${parse({ json: scope.variable })} =`} {scope.fields.attempt}</$components.Attempt>
</>)
},
feedback: $step.feedback({
answer: (scope) => ({ attempt: scope.expr.integrate(scope.variable, scope.low, scope.high) }),
correctExamples: [{ expr: 'x', low: '1', high: '2', attempt: '1.5' }, ],
mistakes: [
{ name: 'bounds-swapped', when: (scope) => (scope.attempt.isEqual(scope.atLow.subtract(scope.atHigh))), tell: (scope) => <>Les bornes sont inversées{'\u00a0'}: on calcule {$step.tex`F(b) - F(a)`}, {$step.tex`b`} étant la borne du haut.</>, examples: [{ expr: 'x', low: '0', high: '2', attempt: '-2' }, ] }, 
{ name: 'lower-forgotten', when: async (scope) => (!(await scope.atLow.isEqual(0)) && (await scope.attempt.isEqual(scope.atHigh))), tell: (scope) => <>Tu as oublié de soustraire {$step.tex`F(a)`}, la primitive en la borne du bas.</>, examples: [{ expr: 'x', low: '1', high: '2', attempt: '2' }, ] }, 
{ name: 'lower-added', when: async (scope) => (!(await scope.atLow.isEqual(0)) && (await scope.attempt.isEqual(scope.atHigh.add(scope.atLow)))), tell: (scope) => <>On soustrait {$step.tex`F(a)`}, on ne l'additionne pas{'\u00a0'}: {$step.tex`F(b) - F(a)`}.</>, examples: [{ expr: 'x', low: '1', high: '2', attempt: '\\frac{5}{2}' }, ] }, 
],
guides: [
{ name: 'antiderivative', steps: (g) => g.ask(Antiderivative, (scope) => ({ expr: scope.expr, variable: scope.variable })).say((scope) => <>Calcule maintenant {$step.tex`F(${scope.high}) - F(${scope.low})`} avec une de ces primitives.</>), examples: [{ expr: 'x', low: '0', high: '2', attempt: '1' }, ] }, 
],
}),
grade: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.inputs, ctx.computed)
$step.checkModuleName<typeof scope>()('primitiveAt')
$step.checkModuleName<typeof scope>()('parse')
return (scope.attempt.isEqual(scope.expr.integrate(scope.variable, scope.low, scope.high))
)
},
})
