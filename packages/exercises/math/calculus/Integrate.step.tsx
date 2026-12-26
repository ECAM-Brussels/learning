// Generated from Integrate.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
// helpers: copied from the .step file

export type Json = AntiderivativeMistake['at']

export type Data = { expr: Expression<'output'>; variable: string }

export type Inputs = { attempt: Expression<'output'> }

/** The function to integrate, its variable and the student's antiderivative: what `linearInsideOrCheck` reads. */
export type AntiderivativeAnswer = Data & Inputs

/** The terms of the function to integrate, and its variable: what `eachTerm` reads. */
export type FunctionTerms = { terms: Json[]; variable: string }

/** A part of the function as an expression, to give to an exercise of the guide. */
export const formula = (json: Json) => parse({ json })

/** A part of the function written as the student sees it in the question, for what the coach says: `$#written(part)$`. */
export const written = (part: Json) => parse({ json: part }).asWritten()

/**
 * The number by which the student's antiderivative is off, when that is the mistake:
 * for `\cos(3x)`, the answer `\sin(3x)` differentiates to `3\cos(3x)`, 3 times the function; none for another mistake.
 */
export const findWrongFactor = (
  f: Expression<'output'>,
  attempt: Expression<'output'>,
  variable: string,
) => diagnose(f, attempt, variable).find((m) => m.code === 'coefficient')?.factor ?? ''

/** Whether the student's antiderivative has a constant of integration, such as the `+ C` of `x^2 + C`. */
export const hasConstant = (f: Expression<'output'>, attempt: Expression<'output'>, x: string) =>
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

/**
 * The part of the function where the student made the mistake `code`:
 * where the answer shows it, otherwise the first part where it can happen, otherwise the whole function.
 */
function locateMistake(
  { expr: f, variable, attempt }: Data & Inputs,
  code: AntiderivativeMistakeCode,
) {
  const found = diagnose(f, attempt, variable).find((m) => m.code === code)
  return (
    (found ?? listAntiderivativeMistakes(f, variable).find((m) => m.code === code))?.at ?? f.json
  )
}

/**
 * Recognises the frequent mistake that a `mistake … from diagnosis` names in the student's antiderivative.
 * The mistake is only considered when the function allows it: dividing by the slope of the inside needs an inside `ax + b`.
 * Its texts and its guide read `part`, the part of the function where it was made.
 */
export const diagnosis = (code: AntiderivativeMistakeCode) => ({
  name: code,
  possible: ({ expr: f, variable }: Data) =>
    code === 'coefficient' || listAntiderivativeMistakes(f, variable).some((m) => m.code === code),
  when: ({ expr: f, variable, attempt }: Data & Inputs) =>
    diagnose(f, attempt, variable).some((m) => m.code === code),
  /** Where the mistake is, `part`, which its texts and its scaffold read. */
  values: (scope: Data & Inputs) => ({ part: locateMistake(scope, code) }),
})

/** The inside `ax + b`, such as the `3x` of `\cos(3x)`, of the part the student integrated wrong at such an inside; none otherwise. */
export function findWrongInside(
  f: Expression<'output'>,
  attempt: Expression<'output'>,
  variable: string,
) {
  const found = diagnose(f, attempt, variable).find(
    (m) => m.code === 'inner-not-divided' || m.code === 'inner-multiplied',
  )
  return found && findLinearInside({ json: found.at }, variable) ? found.at : null
}

/** The terms of the function when it is a sum of functions of the table: `x^2` and `\cos x` for `x^2 + \cos x`; none otherwise. */
export function listTerms(f: Expression<'output'>, variable: string) {
  const found = findDerivativeRule(f, variable)
  return found.rule === 'sum' &&
    found.parts.length > 1 &&
    integrateByTable(f, variable) !== undefined
    ? found.parts
    : null
}

/**
 * What a page gives this exercise: the function to integrate, `<Antiderivative expr="x^2 + \cos x" />`,
 * and its variable when it has several letters (`variable="t"`; otherwise its only letter).
 */
export const AntiderivativeData = withVariable(
  {
    /** The function to integrate, such as `x^2 + \cos x`. */
    expr: 'expr',
  },
  'expr',
)

/**
 * What a page gives this exercise: a function of the table at an inside `ax + b`, `<LinearInside f="\cos(3x)" />`,
 * and its variable when it has several letters. A function without such an inside is refused, with a message for the teacher.
 */
export const LinearInsideData = v.pipe(
  withVariable(
    {
      /** The function to integrate, such as `\cos(3x)` or `e^{2x+1}`. */
      f: 'expr',
    },
    'f',
  ),
  v.check(
    ({ f, variable }) => findLinearInside(f, variable) !== undefined,
    'LinearInside needs a function of the table at an inside ax + b, such as \\cos(3x)',
  ),
)

/** The inside `ax + b` of the function: `3x` for `\cos(3x)`, `2x + 1` for `e^{2x+1}`. */
export const findInside = (f: Expression<'output'>, x: string) =>
  parse({ json: findLinearInside(f, x)!.inside })

/** The slope `a` of the inside `ax + b`: 3 for `\cos(3x)`, 2 for `e^{2x+1}`. */
export const findSlope = (f: Expression<'output'>, x: string) =>
  parse({ json: findLinearInside(f, x)!.slope })

/** The factor of a primitive, `\frac{1}{a}`, the inverse of the slope of the inside: `\frac{1}{3}` for `\cos(3x)`. */
export const findFactor = (f: Expression<'output'>, x: string) => parse(1).divide(findSlope(f, x))

/** The outside function, written in the variable: `\cos x` for `\cos(3x)`, `e^x` for `e^{2x+1}`. */
export function findOuter(f: Expression<'output'>, x: string) {
  const { outer } = findDerivativeRule(f, x)
  return outer === undefined ? undefined : parse({ json: outer })
}

/** The value of an antiderivative of the function at a bound: `F(2)`, for `F` the simplest antiderivative, without constant. */
export const evaluatePrimitive = (f: Expression<'output'>, x: string, at: Expression<'output'>) =>
  parse({ json: ['Subs', ['Integrate', f.json, x], x, at.json] })

/**
 * What a page gives this exercise: the function and its bounds, `<Integrate expr="x^2" low="0" high="2" />`,
 * and its variable when it has several letters (`variable="t"`; otherwise its only letter).
 */
export const IntegrateData = withVariable(
  {
    /** The function to integrate, such as `x^2`. */
    expr: 'expr',
    /** The lower bound, such as `0`. */
    low: 'expr',
    /** The upper bound, such as `2`. */
    high: 'expr',
  },
  'expr',
)
// end of helpers
import * as v from 'valibot'
import { integrateByTable, type AntiderivativeMistake, type AntiderivativeMistakeCode, diagnoseAntiderivative, type Expression, findDerivativeRule, findLinearInside, listAntiderivativeMistakes, expr as parse, withVariable } from '@learning/core'
import { Derivative } from './Derivative.step.tsx'
import { techniqueScaffold } from './IntegrationTechniques'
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
export const Antiderivative = $createStep({
schema: { data: AntiderivativeData, inputs: { attempt: 'expr' } },
name: "math/calculus/Integrate/Antiderivative",
skill: (scope) => ((integrateByTable(scope.expr, scope.variable) === undefined ? 'analysis/integrals' : 'analysis/integrals/table')),
compute: (v) => v.answered('isAntiderivative', (scope) => {
const isAntiderivative = scope.attempt.diff(scope.variable).isEqual(scope.expr)
return isAntiderivative
}).answered('withConstant', (scope) => {
const withConstant = hasConstant(scope.expr, scope.attempt, scope.variable)
return withConstant
}),
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Détermine <strong>les primitives</strong>{'\u00a0'}:</p>
<$Attempt>{$tex.display`\int ${scope.expr} \, \mathrm{d}${formula(scope.variable)} =`} {scope.fields.attempt}</$Attempt>
</>)
},
feedback: $feedback({
compute: (v) => v.answered('wrongFactor', (scope) => {
const wrongFactor = findWrongFactor(scope.expr, scope.attempt, scope.variable)
return wrongFactor
}),
answer: (scope) => ({ attempt: scope.expr.integrate(scope.variable).add('C') }),
correctExamples: [{ expr: 'x^3', attempt: '\\frac{1}{4}x^4 + K' }, ],
ask: (scope) => <>Tu avais d'abord trouvé {$tex`${scope.attempt}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ name: 'constant', when: (scope) => (scope.isAntiderivative && !scope.withConstant), tell: (scope) => <>Est-ce l'unique primitive{'\u202f'}? Ajoute une constante d'intégration.</>, examples: [{ expr: '3x^2 + 2x', attempt: 'x^3 + x^2' }, ] }, 
{ ...diagnosis('inner-not-divided'), description: (scope) => ((scope) => ((scope) => <>J'ai oublié de diviser par la dérivée de l'intérieur de {$tex`${written(scope.part)}`}</>)($flatScope($caseValues(diagnosis('inner-not-divided'), scope), scope)))($flatScope({ name: 'inner-not-divided' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Dérive ta primitive de {$tex`${written(scope.part)}`}{'\u00a0'}: que donne l'intérieur{'\u202f'}?</>)($flatScope($caseValues(diagnosis('inner-not-divided'), scope), scope)))($flatScope({ name: 'inner-not-divided' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>On divise par la dérivée de l'intérieur{'\u00a0'}: {$tex`\displaystyle \int g(ax+b)\,\mathrm dx = \frac{1}{a}G(ax+b) + C`}.</>)($flatScope($caseValues(diagnosis('inner-not-divided'), scope), scope)))($flatScope({ name: 'inner-not-divided' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('inner-not-divided'), scope)).use(linearInsideOrCheck), examples: [{ expr: '\\cos(3x)', attempt: '\\sin(3x) + C' }, ] }, 
{ ...diagnosis('inner-multiplied'), description: (scope) => ((scope) => ((scope) => <>J'ai multiplié par la dérivée de l'intérieur de {$tex`${written(scope.part)}`} au lieu de diviser</>)($flatScope($caseValues(diagnosis('inner-multiplied'), scope), scope)))($flatScope({ name: 'inner-multiplied' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Dérive ta primitive de {$tex`${written(scope.part)}`}{'\u00a0'}: que donne l'intérieur{'\u202f'}?</>)($flatScope($caseValues(diagnosis('inner-multiplied'), scope), scope)))($flatScope({ name: 'inner-multiplied' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Dériver multiplie par la dérivée de l'intérieur, intégrer divise par elle{'\u00a0'}: {$tex`\displaystyle \int g(ax+b)\,\mathrm dx = \frac{1}{a}G(ax+b) + C`}.</>)($flatScope($caseValues(diagnosis('inner-multiplied'), scope), scope)))($flatScope({ name: 'inner-multiplied' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('inner-multiplied'), scope)).use(linearInsideOrCheck), examples: [{ expr: '\\cos(3x)', attempt: '3\\sin(3x) + C' }, ] }, 
{ ...diagnosis('power-not-divided'), description: (scope) => ((scope) => ((scope) => <>J'ai augmenté l'exposant de {$tex`${written(scope.part)}`} sans diviser par le nouvel exposant</>)($flatScope($caseValues(diagnosis('power-not-divided'), scope), scope)))($flatScope({ name: 'power-not-divided' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Dérive ta primitive de {$tex`${written(scope.part)}`}{'\u00a0'}: retrouves-tu {$tex`${written(scope.part)}`}{'\u202f'}?</>)($flatScope($caseValues(diagnosis('power-not-divided'), scope), scope)))($flatScope({ name: 'power-not-divided' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>On divise par le nouvel exposant{'\u00a0'}: {$tex`\displaystyle \int x^n\,\mathrm dx = \frac{x^{n+1}}{n+1} + C`}.</>)($flatScope($caseValues(diagnosis('power-not-divided'), scope), scope)))($flatScope({ name: 'power-not-divided' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('power-not-divided'), scope)).use((checkByDifferentiating) => checkByDifferentiating.choose([{ when: async (scope) => ((await Promise.resolve(integrateByTable(scope.expr, scope.variable))) !== undefined), steps: (b) => b.say((scope) => <>Vérifions ta réponse en la dérivant.</>).ask(Derivative, (scope) => ({ f: scope.attempt, variable: scope.variable })).say((scope) => <>Compare avec {$tex`${scope.expr}`}, la fonction à intégrer.</>) }, { steps: (b) => b.use(techniqueScaffold).say((scope) => <>Termine le calcul.</>) }, ])), examples: [{ expr: 'x^3', attempt: 'x^4 + C' }, ] }, 
{ ...diagnosis('differentiated'), description: (scope) => ((scope) => ((scope) => <>J'ai dérivé au lieu d'intégrer</>)($flatScope($caseValues(diagnosis('differentiated'), scope), scope)))($flatScope({ name: 'differentiated' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>On cherche une fonction dont la dérivée est {$tex`${written(scope.part)}`}{'\u00a0'}: dérive ta réponse pour le vérifier.</>)($flatScope($caseValues(diagnosis('differentiated'), scope), scope)))($flatScope({ name: 'differentiated' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Une primitive {$tex`F`} de {$tex`f`} vérifie {$tex`F' = f`}{'\u00a0'}: on remonte la dérivée.</>)($flatScope($caseValues(diagnosis('differentiated'), scope), scope)))($flatScope({ name: 'differentiated' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('differentiated'), scope)).use((checkByDifferentiating) => checkByDifferentiating.choose([{ when: async (scope) => ((await Promise.resolve(integrateByTable(scope.expr, scope.variable))) !== undefined), steps: (b) => b.say((scope) => <>Vérifions ta réponse en la dérivant.</>).ask(Derivative, (scope) => ({ f: scope.attempt, variable: scope.variable })).say((scope) => <>Compare avec {$tex`${scope.expr}`}, la fonction à intégrer.</>) }, { steps: (b) => b.use(techniqueScaffold).say((scope) => <>Termine le calcul.</>) }, ])), examples: [{ expr: 'x^3', attempt: '3x^2' }, ] }, 
{ ...diagnosis('trig-sign'), description: (scope) => ((scope) => ((scope) => <>Je me suis trompé·e de signe en intégrant {$tex`${written(scope.part)}`}</>)($flatScope($caseValues(diagnosis('trig-sign'), scope), scope)))($flatScope({ name: 'trig-sign' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Vérifie le signe de ta primitive de {$tex`${written(scope.part)}`} en la dérivant.</>)($flatScope($caseValues(diagnosis('trig-sign'), scope), scope)))($flatScope({ name: 'trig-sign' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Comme {$tex`(\cos x)' = -\sin x`}, {$tex`\displaystyle \int \sin x\,\mathrm dx = -\cos x + C`} et {$tex`\displaystyle \int \cos x\,\mathrm dx = \sin x + C`}.</>)($flatScope($caseValues(diagnosis('trig-sign'), scope), scope)))($flatScope({ name: 'trig-sign' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('trig-sign'), scope)).use((checkByDifferentiating) => checkByDifferentiating.choose([{ when: async (scope) => ((await Promise.resolve(integrateByTable(scope.expr, scope.variable))) !== undefined), steps: (b) => b.say((scope) => <>Vérifions ta réponse en la dérivant.</>).ask(Derivative, (scope) => ({ f: scope.attempt, variable: scope.variable })).say((scope) => <>Compare avec {$tex`${scope.expr}`}, la fonction à intégrer.</>) }, { steps: (b) => b.use(techniqueScaffold).say((scope) => <>Termine le calcul.</>) }, ])), examples: [{ expr: '\\sin(3x)', attempt: '\\frac{1}{3}\\cos(3x) + C' }, ] }, 
{ ...diagnosis('constant-kept'), description: (scope) => ((scope) => ((scope) => <>J'ai gardé la constante {$tex`${written(scope.part)}`} au lieu de l'intégrer</>)($flatScope($caseValues(diagnosis('constant-kept'), scope), scope)))($flatScope({ name: 'constant-kept' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Quelle fonction a pour dérivée {$tex`${written(scope.part)}`}{'\u202f'}?</>)($flatScope($caseValues(diagnosis('constant-kept'), scope), scope)))($flatScope({ name: 'constant-kept' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Une constante s'intègre en {$tex`\displaystyle \int k\,\mathrm dx = kx + C`}.</>)($flatScope($caseValues(diagnosis('constant-kept'), scope), scope)))($flatScope({ name: 'constant-kept' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('constant-kept'), scope)).use((checkByDifferentiating) => checkByDifferentiating.choose([{ when: async (scope) => ((await Promise.resolve(integrateByTable(scope.expr, scope.variable))) !== undefined), steps: (b) => b.say((scope) => <>Vérifions ta réponse en la dérivant.</>).ask(Derivative, (scope) => ({ f: scope.attempt, variable: scope.variable })).say((scope) => <>Compare avec {$tex`${scope.expr}`}, la fonction à intégrer.</>) }, { steps: (b) => b.use(techniqueScaffold).say((scope) => <>Termine le calcul.</>) }, ])), examples: [{ expr: 'x + 3', attempt: '\\frac{x^2}{2} + 3' }, ] }, 
{ ...diagnosis('reciprocal-power-as-log'), description: (scope) => ((scope) => ((scope) => <>J'ai intégré {$tex`${written(scope.part)}`} avec un logarithme</>)($flatScope($caseValues(diagnosis('reciprocal-power-as-log'), scope), scope)))($flatScope({ name: 'reciprocal-power-as-log' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Écris {$tex`${written(scope.part)}`} comme une puissance de {$tex`${formula(scope.variable)}`}.</>)($flatScope($caseValues(diagnosis('reciprocal-power-as-log'), scope), scope)))($flatScope({ name: 'reciprocal-power-as-log' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Seul {$tex`\frac{1}{x}`} donne un logarithme{'\u00a0'}: {$tex`\frac{1}{x^n} = x^{-n}`} s'intègre comme une puissance.</>)($flatScope($caseValues(diagnosis('reciprocal-power-as-log'), scope), scope)))($flatScope({ name: 'reciprocal-power-as-log' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('reciprocal-power-as-log'), scope)).use((checkByDifferentiating) => checkByDifferentiating.choose([{ when: async (scope) => ((await Promise.resolve(integrateByTable(scope.expr, scope.variable))) !== undefined), steps: (b) => b.say((scope) => <>Vérifions ta réponse en la dérivant.</>).ask(Derivative, (scope) => ({ f: scope.attempt, variable: scope.variable })).say((scope) => <>Compare avec {$tex`${scope.expr}`}, la fonction à intégrer.</>) }, { steps: (b) => b.use(techniqueScaffold).say((scope) => <>Termine le calcul.</>) }, ])), examples: [{ expr: '\\frac{1}{x^2}', attempt: '\\ln(x^2)' }, ] }, 
{ ...diagnosis('log-of-denominator'), description: (scope) => ((scope) => ((scope) => <>J'ai pris le logarithme du dénominateur de {$tex`${written(scope.part)}`}</>)($flatScope($caseValues(diagnosis('log-of-denominator'), scope), scope)))($flatScope({ name: 'log-of-denominator' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Dérive le logarithme que tu as écrit pour {$tex`${written(scope.part)}`}{'\u00a0'}: retrouves-tu {$tex`${written(scope.part)}`}{'\u202f'}?</>)($flatScope($caseValues(diagnosis('log-of-denominator'), scope), scope)))($flatScope({ name: 'log-of-denominator' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>{$tex`\displaystyle \int \frac{u'}{u}\,\mathrm dx = \ln|u| + C`} demande la dérivée du dénominateur au numérateur.</>)($flatScope($caseValues(diagnosis('log-of-denominator'), scope), scope)))($flatScope({ name: 'log-of-denominator' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('log-of-denominator'), scope)).use((checkByDifferentiating) => checkByDifferentiating.choose([{ when: async (scope) => ((await Promise.resolve(integrateByTable(scope.expr, scope.variable))) !== undefined), steps: (b) => b.say((scope) => <>Vérifions ta réponse en la dérivant.</>).ask(Derivative, (scope) => ({ f: scope.attempt, variable: scope.variable })).say((scope) => <>Compare avec {$tex`${scope.expr}`}, la fonction à intégrer.</>) }, { steps: (b) => b.use(techniqueScaffold).say((scope) => <>Termine le calcul.</>) }, ])), examples: [{ expr: '\\frac{1}{x^2+1}', attempt: '\\ln(x^2+1)' }, ] }, 
{ ...diagnosis('product-as-product'), description: (scope) => ((scope) => ((scope) => <>J'ai intégré le produit {$tex`${written(scope.part)}`} facteur par facteur</>)($flatScope($caseValues(diagnosis('product-as-product'), scope), scope)))($flatScope({ name: 'product-as-product' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>{$tex`${written(scope.part)}`} est un produit{'\u00a0'}: dérive ta réponse pour la vérifier.</>)($flatScope($caseValues(diagnosis('product-as-product'), scope), scope)))($flatScope({ name: 'product-as-product' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>La primitive d'un produit n'est pas le produit des primitives{'\u00a0'}: la dérivée d'un produit a deux termes.</>)($flatScope($caseValues(diagnosis('product-as-product'), scope), scope)))($flatScope({ name: 'product-as-product' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('product-as-product'), scope)).use((checkByDifferentiating) => checkByDifferentiating.choose([{ when: async (scope) => ((await Promise.resolve(integrateByTable(scope.expr, scope.variable))) !== undefined), steps: (b) => b.say((scope) => <>Vérifions ta réponse en la dérivant.</>).ask(Derivative, (scope) => ({ f: scope.attempt, variable: scope.variable })).say((scope) => <>Compare avec {$tex`${scope.expr}`}, la fonction à intégrer.</>) }, { steps: (b) => b.use(techniqueScaffold).say((scope) => <>Termine le calcul.</>) }, ])), examples: [{ expr: 'x e^x', attempt: '\\frac{x^2}{2} e^x' }, ] }, 
{ ...diagnosis('quotient-as-quotient'), description: (scope) => ((scope) => ((scope) => <>J'ai divisé les primitives du numérateur et du dénominateur de {$tex`${written(scope.part)}`}</>)($flatScope($caseValues(diagnosis('quotient-as-quotient'), scope), scope)))($flatScope({ name: 'quotient-as-quotient' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>{$tex`${written(scope.part)}`} est un quotient{'\u00a0'}: dérive ta réponse pour la vérifier.</>)($flatScope($caseValues(diagnosis('quotient-as-quotient'), scope), scope)))($flatScope({ name: 'quotient-as-quotient' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>La primitive d'un quotient n'est pas le quotient des primitives.</>)($flatScope($caseValues(diagnosis('quotient-as-quotient'), scope), scope)))($flatScope({ name: 'quotient-as-quotient' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('quotient-as-quotient'), scope)).use((checkByDifferentiating) => checkByDifferentiating.choose([{ when: async (scope) => ((await Promise.resolve(integrateByTable(scope.expr, scope.variable))) !== undefined), steps: (b) => b.say((scope) => <>Vérifions ta réponse en la dérivant.</>).ask(Derivative, (scope) => ({ f: scope.attempt, variable: scope.variable })).say((scope) => <>Compare avec {$tex`${scope.expr}`}, la fonction à intégrer.</>) }, { steps: (b) => b.use(techniqueScaffold).say((scope) => <>Termine le calcul.</>) }, ])), examples: [{ expr: '\\frac{x^2}{e^x}', attempt: '\\frac{x^3}{3e^x} + C' }, ] }, 
{ ...diagnosis('exponential-as-power'), description: (scope) => ((scope) => ((scope) => <>J'ai intégré l'exponentielle {$tex`${written(scope.part)}`} comme une puissance</>)($flatScope($caseValues(diagnosis('exponential-as-power'), scope), scope)))($flatScope({ name: 'exponential-as-power' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Dans {$tex`${written(scope.part)}`}, la variable est dans l'exposant{'\u00a0'}: est-ce une puissance de {$tex`${formula(scope.variable)}`}{'\u202f'}?</>)($flatScope($caseValues(diagnosis('exponential-as-power'), scope), scope)))($flatScope({ name: 'exponential-as-power' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>{$tex`\displaystyle \int e^x\,\mathrm dx = e^x + C`} et {$tex`\displaystyle \int a^x\,\mathrm dx = \frac{a^x}{\ln a} + C`}.</>)($flatScope($caseValues(diagnosis('exponential-as-power'), scope), scope)))($flatScope({ name: 'exponential-as-power' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('exponential-as-power'), scope)).use((checkByDifferentiating) => checkByDifferentiating.choose([{ when: async (scope) => ((await Promise.resolve(integrateByTable(scope.expr, scope.variable))) !== undefined), steps: (b) => b.say((scope) => <>Vérifions ta réponse en la dérivant.</>).ask(Derivative, (scope) => ({ f: scope.attempt, variable: scope.variable })).say((scope) => <>Compare avec {$tex`${scope.expr}`}, la fonction à intégrer.</>) }, { steps: (b) => b.use(techniqueScaffold).say((scope) => <>Termine le calcul.</>) }, ])), examples: [{ expr: 'e^x', attempt: '\\frac{e^{x+1}}{x+1}' }, ] }, 
{ ...diagnosis('exponential-no-log'), description: (scope) => ((scope) => ((scope) => <>J'ai intégré {$tex`${written(scope.part)}`} comme si sa base était {$tex`e`}</>)($flatScope($caseValues(diagnosis('exponential-no-log'), scope), scope)))($flatScope({ name: 'exponential-no-log' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Dérive ta primitive de {$tex`${written(scope.part)}`}{'\u00a0'}: que donne sa base{'\u202f'}?</>)($flatScope($caseValues(diagnosis('exponential-no-log'), scope), scope)))($flatScope({ name: 'exponential-no-log' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>{$tex`\displaystyle \int a^x\,\mathrm dx = \frac{a^x}{\ln a} + C`}.</>)($flatScope($caseValues(diagnosis('exponential-no-log'), scope), scope)))($flatScope({ name: 'exponential-no-log' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('exponential-no-log'), scope)).use((checkByDifferentiating) => checkByDifferentiating.choose([{ when: async (scope) => ((await Promise.resolve(integrateByTable(scope.expr, scope.variable))) !== undefined), steps: (b) => b.say((scope) => <>Vérifions ta réponse en la dérivant.</>).ask(Derivative, (scope) => ({ f: scope.attempt, variable: scope.variable })).say((scope) => <>Compare avec {$tex`${scope.expr}`}, la fonction à intégrer.</>) }, { steps: (b) => b.use(techniqueScaffold).say((scope) => <>Termine le calcul.</>) }, ])), examples: [{ expr: '2^x', attempt: '2^x + C' }, ] }, 
{ ...diagnosis('coefficient'), description: (scope) => ((scope) => ((scope) => <>Je me suis trompé·e d'un facteur constant</>)($flatScope($caseValues(diagnosis('coefficient'), scope), scope)))($flatScope({ name: 'coefficient' as const }, scope)), hint: (scope) => ((scope) => ((scope) => <>Dérive ta réponse{'\u00a0'}: tu obtiens {$tex`${scope.wrongFactor}`} fois la fonction à intégrer.</>)($flatScope($caseValues(diagnosis('coefficient'), scope), scope)))($flatScope({ name: 'coefficient' as const }, scope)), tip: (scope) => ((scope) => ((scope) => <>Vérifie une primitive en la dérivant{'\u00a0'}: on doit retrouver la fonction exactement.</>)($flatScope($caseValues(diagnosis('coefficient'), scope), scope)))($flatScope({ name: 'coefficient' as const }, scope)), steps: (g) => g.withValues((scope) => $caseValues(diagnosis('coefficient'), scope)).use((checkByDifferentiating) => checkByDifferentiating.choose([{ when: async (scope) => ((await Promise.resolve(integrateByTable(scope.expr, scope.variable))) !== undefined), steps: (b) => b.say((scope) => <>Vérifions ta réponse en la dérivant.</>).ask(Derivative, (scope) => ({ f: scope.attempt, variable: scope.variable })).say((scope) => <>Compare avec {$tex`${scope.expr}`}, la fonction à intégrer.</>) }, { steps: (b) => b.use(techniqueScaffold).say((scope) => <>Termine le calcul.</>) }, ])), examples: [{ expr: 'x\\cos(x^2)', attempt: '\\sin(x^2) + C' }, ] }, 
],
guides: [
{ name: 'each-term', steps: (g) => g.on('terms', (scope) => (listTerms(scope.expr, scope.variable))).say((scope) => <>Intégrons chaque terme.</>).use(eachTerm).say((scope) => <>On additionne leurs primitives, avec une seule constante.</>), examples: [{ expr: '3x^2 + 2x', attempt: 'x^2 + C' }, ] }, 
{ name: 'check', steps: (g) => g.use((checkByDifferentiating) => checkByDifferentiating.choose([{ when: async (scope) => ((await Promise.resolve(integrateByTable(scope.expr, scope.variable))) !== undefined), steps: (b) => b.say((scope) => <>Vérifions ta réponse en la dérivant.</>).ask(Derivative, (scope) => ({ f: scope.attempt, variable: scope.variable })).say((scope) => <>Compare avec {$tex`${scope.expr}`}, la fonction à intégrer.</>) }, { steps: (b) => b.use(techniqueScaffold).say((scope) => <>Termine le calcul.</>) }, ])), examples: [{ expr: 'x^3', attempt: 'x^2 + x + C' }, ] }, 
],
}),
grade: (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkModuleName<typeof scope>()('integrateByTable')
$checkModuleName<typeof scope>()('hasConstant')
$checkModuleName<typeof scope>()('formula')
$checkModuleName<typeof scope>()('findWrongFactor')
$checkModuleName<typeof scope>()('written')
$checkModuleName<typeof scope>()('listTerms')
return (scope.isAntiderivative && scope.withConstant
)
},
})
void (() => {
const read = $checkRead([diagnosis('inner-not-divided'), linearInsideOrCheck, diagnosis('inner-multiplied'), diagnosis('power-not-divided'), techniqueScaffold, diagnosis('differentiated'), diagnosis('trig-sign'), diagnosis('constant-kept'), diagnosis('reciprocal-power-as-log'), diagnosis('log-of-denominator'), diagnosis('product-as-product'), diagnosis('quotient-as-quotient'), diagnosis('exponential-as-power'), diagnosis('exponential-no-log'), diagnosis('coefficient'), eachTerm, ])
read('terms')
})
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
export const LinearInside = $createStep({
schema: { data: LinearInsideData, inputs: { attemptFactor: 'expr', attemptPrimitive: 'expr' } },
name: "math/calculus/Integrate/LinearInside",
skill: "analysis/integrals/table",
compute: (v) => v.asked('inside', (scope) => {
const inside = findInside(scope.f, scope.variable)
return inside
}).asked('slope', (scope) => {
const slope = findSlope(scope.f, scope.variable)
return slope
}).asked('factor', (scope) => {
const factor = findFactor(scope.f, scope.variable)
return factor
}).asked('outside', (scope) => {
const outside = findOuter(scope.f, scope.variable)
return outside
}).answered('factorFirst', async (scope) => {
const factorFirst = (await Promise.resolve(scope.attemptFactor.isEqual(scope.factor))) && (await Promise.resolve(scope.attemptPrimitive.diff(scope.variable).isEqual(scope.f.multiply(scope.slope))))
return factorFirst
}).answered('swapped', async (scope) => {
const swapped = (await Promise.resolve(scope.attemptPrimitive.isEqual(scope.factor))) && (await Promise.resolve(scope.attemptFactor.diff(scope.variable).isEqual(scope.f.multiply(scope.slope))))
return swapped
}),
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>L'intérieur de {$tex`${scope.f}`} est {$tex`${scope.inside}`}. Complète une primitive{'\u00a0'}: un facteur, puis une primitive de l'extérieur calculée en {$tex`${scope.inside}`}.</p>
<$Attempt>{$tex`\displaystyle \int ${scope.f} \, \mathrm{d}${formula(scope.variable)} =`} {scope.fields.attemptFactor} {$tex`\cdot`} {scope.fields.attemptPrimitive} {$tex`+ C`}</$Attempt>
</>)
},
feedback: $feedback({
guides: [
{ name: 'factor', when: async (scope) => (!(await Promise.resolve(scope.attemptFactor.isEqual(scope.factor))) && !(await Promise.resolve(scope.attemptPrimitive.isEqual(scope.factor)))), steps: (g) => g.say((scope) => <>Le facteur est l'inverse de la dérivée de l'intérieur, {$tex`${scope.inside}`}.</>), examples: [{ f: '\\cos(3x)', attemptFactor: '3', attemptPrimitive: '\\sin(3x)' }, ] }, 
{ name: 'outside', steps: (g) => g.on('outside').say((scope) => <>Intégrons l'extérieur seul.</>).ask(Antiderivative, (scope) => ({ expr: scope.outside, variable: scope.variable })).say((scope) => <>Remplace {$tex`${formula(scope.variable)}`} par {$tex`${scope.inside}`} dans cette primitive.</>), examples: [{ f: '\\cos(3x)', attemptFactor: '\\frac{1}{3}', attemptPrimitive: '-\\sin(3x)' }, ] }, 
{ name: 'differentiate', steps: (g) => g.say((scope) => <>Dérive ta primitive{'\u00a0'}: tu dois retrouver {$tex`${scope.f}`} fois {$tex`${scope.slope}`}.</>), examples: [{ f: '\\frac{1}{2x+1}', attemptFactor: '\\frac{1}{2}', attemptPrimitive: '\\ln(x)' }, ] }, 
],
}),
migrations: [({ data, state: { factor, primitive, ...state } }) => ({ data, state: { ...state, attemptFactor: factor, attemptPrimitive: primitive } }), ],
grade: (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkModuleName<typeof scope>()('findInside')
$checkModuleName<typeof scope>()('findSlope')
$checkModuleName<typeof scope>()('findFactor')
$checkModuleName<typeof scope>()('findOuter')
$checkModuleName<typeof scope>()('formula')
return (scope.factorFirst || scope.swapped
)
},
})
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
export const Integrate = $createStep({
schema: { data: IntegrateData, inputs: { attempt: 'expr' } },
name: "math/calculus/Integrate",
skill: "analysis/integrals/definite",
compute: (v) => v.asked('primitiveAtHigh', (scope) => {
const primitiveAtHigh = evaluatePrimitive(scope.expr, scope.variable, scope.high)
return primitiveAtHigh
}).asked('primitiveAtLow', (scope) => {
const primitiveAtLow = evaluatePrimitive(scope.expr, scope.variable, scope.low)
return primitiveAtLow
}).asked('expected', (scope) => {
const expected = scope.expr.integrate(scope.variable, scope.low, scope.high)
return expected
}),
prompt: (ctx) => {
const scope = $flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Calcule l'<strong>intégrale définie</strong> suivante{'\u00a0'}:</p>
<$Attempt>{$tex.display`\int_{${scope.low}}^{${scope.high}} ${scope.expr} \, \mathrm{d}${formula(scope.variable)} =`} {scope.fields.attempt}</$Attempt>
</>)
},
feedback: $feedback({
answer: (scope) => ({ attempt: scope.expected }),
correctExamples: [{ expr: 'x', low: '1', high: '2', attempt: '1.5' }, ],
mistakes: [
{ name: 'bounds-swapped', when: (scope) => (scope.attempt.isEqual(scope.primitiveAtLow.subtract(scope.primitiveAtHigh))), tell: (scope) => <>Les bornes sont inversées{'\u00a0'}: on calcule {$tex`F(b) - F(a)`}, {$tex`b`} étant la borne du haut.</>, examples: [{ expr: 'x', low: '0', high: '2', attempt: '-2' }, ] }, 
{ name: 'lower-forgotten', when: async (scope) => (!(await Promise.resolve(scope.primitiveAtLow.isEqual(0))) && (await Promise.resolve(scope.attempt.isEqual(scope.primitiveAtHigh)))), tell: (scope) => <>Tu as oublié de soustraire {$tex`F(a)`}, la primitive en la borne du bas.</>, examples: [{ expr: 'x', low: '1', high: '2', attempt: '2' }, ] }, 
{ name: 'lower-added', when: async (scope) => (!(await Promise.resolve(scope.primitiveAtLow.isEqual(0))) && (await Promise.resolve(scope.attempt.isEqual(scope.primitiveAtHigh.add(scope.primitiveAtLow))))), tell: (scope) => <>On soustrait {$tex`F(a)`}, on ne l'additionne pas{'\u00a0'}: {$tex`F(b) - F(a)`}.</>, examples: [{ expr: 'x', low: '1', high: '2', attempt: '\\frac{5}{2}' }, ] }, 
],
guides: [
{ name: 'antiderivative', steps: (g) => g.ask(Antiderivative, (scope) => ({ expr: scope.expr, variable: scope.variable })).say((scope) => <>Calcule maintenant {$tex`F(${scope.high}) - F(${scope.low})`} avec une de ces primitives.</>), examples: [{ expr: 'x', low: '0', high: '2', attempt: '1' }, ] }, 
],
}),
grade: (ctx) => {
const scope = $flatScope(ctx.data, ctx.inputs, ctx.computed)
$checkModuleName<typeof scope>()('evaluatePrimitive')
$checkModuleName<typeof scope>()('formula')
return (scope.attempt.isEqual(scope.expected)
)
},
})
/**
 * The answer checked by differentiating it, then the question again;
 * for an integral that needs a technique, the student chooses it and applies it instead.
 */
/** A linear inside `ax + b` integrated wrong: the rule in one step (`LinearInside`), or else the check. */
export const linearInsideOrCheck: $Fragment<$Expanded<AntiderivativeAnswer>> = (linearInsideOrCheck) => linearInsideOrCheck.choose([{ steps: (b) => b.on('inside', (scope) => (findWrongInside(scope.expr, scope.attempt, scope.variable))).ask(LinearInside, (scope) => ({ f: formula(scope.inside), variable: scope.variable })) }, { steps: (b) => b.use((checkByDifferentiating) => checkByDifferentiating.choose([{ when: async (scope) => ((await Promise.resolve(integrateByTable(scope.expr, scope.variable))) !== undefined), steps: (b) => b.say((scope) => <>Vérifions ta réponse en la dérivant.</>).ask(Derivative, (scope) => ({ f: scope.attempt, variable: scope.variable })).say((scope) => <>Compare avec {$tex`${scope.expr}`}, la fonction à intégrer.</>) }, { steps: (b) => b.use(techniqueScaffold).say((scope) => <>Termine le calcul.</>) }, ])) }, ])
$checkModuleName<AntiderivativeAnswer>()('findWrongInside')
$checkModuleName<AntiderivativeAnswer>()('formula')
$checkModuleName<AntiderivativeAnswer>()('integrateByTable')
/**
 * The antiderivatives of a sum's terms, asked one after the other:
 * a fragment of its own, whose declared scope lets `Antiderivative` ask itself without TypeScript losing its type.
 */
export const eachTerm: $Fragment<$Expanded<FunctionTerms>> = (eachTerm) => eachTerm.each('term', (scope) => (scope.terms), (b) => b.ask(Antiderivative, (scope) => ({ expr: formula(scope.term), variable: scope.variable })))
$checkModuleName<FunctionTerms>()('formula')
