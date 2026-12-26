// Generated from Integrate.step by @learning/step: edit that file, then run `bun run steps`.
import * as $step from '@learning/core'
import * as $components from '@learning/components'
import { Attempt, Coach } from '@learning/components'
import {
  type AntiderivativeMistake,
  type AntiderivativeMistakeCode,
  createStep,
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
import { Match, Switch } from 'solid-js'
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
  if: ({ expr: f, variable }: Data) =>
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
export const checkByDifferentiating: $step.Fragment<Data & Inputs> = (g) => g.choose([{ name: 'differentiate', when: (scope) => (integrateByTable(scope.expr, scope.variable) !== undefined), then: (b) => b.say((scope) => <>Vérifions ta réponse en la dérivant.</>).ask(Derivative, (scope) => ({ f: scope.attempt, variable: scope.variable })).say((scope) => <>Compare avec {$step.tex`${scope.expr}`}, la fonction à intégrer.</>) }, { name: 'technique', then: (b) => b.use(techniqueScaffold).say((scope) => <>Termine le calcul.</>) }, ])
$step.checkModuleName<Data & Inputs>()('integrateByTable')
/** A linear inside `ax + b` integrated wrong: the rule in one step (`LinearInside`), or else the check. */
export const linearInsideOrCheck: $step.Fragment<Data & Inputs> = (g) => g.choose([{ name: 'linear-inside', then: (b) => b.on('inside', (scope) => (findWrongInside(scope))).ask(LinearInside, (scope) => ({ f: parse({ json: scope.inside }), variable: scope.variable })) }, { name: 'check', then: (b) => b.use(checkByDifferentiating) }, ])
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
skill: (scope) => (integrateByTable(scope.expr, scope.variable) === undefined ? 'analysis/integrals' : 'analysis/integrals/table'),
compute: (v) => v.answered('isAntiderivative', (scope) => (scope.attempt.diff(scope.variable).isEqual(scope.expr))).answered('constant', (scope) => (hasConstant(scope.expr, scope.attempt, scope.variable))),
prompt: (ctx) => {
const scope = $step.flatScope(ctx.data, ctx.computed, { fields: ctx.fields, draft: ctx.draft })
return (<>
<p>Détermine <strong>les primitives</strong>{'\u00a0'}:</p>
<$components.Attempt>{$step.tex.display`\int ${scope.expr} \, \mathrm{d}${parse({ json: scope.variable })} =`} {scope.fields.attempt}</$components.Attempt>
</>)
},
feedback: $step.feedback({
compute: (v) => v.answered('at', (scope) => (locateMistakes(scope))).answered('factor', (scope) => (diagnose(scope.expr, scope.attempt, scope.variable).find((m) => m.code === 'coefficient')?.factor)),
answer: (scope) => ({ attempt: scope.expr.integrate(scope.variable).add('C') }),
correctExamples: [{ expr: 'x^3', attempt: '\\frac{1}{4}x^4 + K' }, ],
ask: (scope) => <>Tu avais d'abord trouvé {$step.tex`${scope.attempt}`}. D'où venait cette réponse{'\u202f'}?</>, mistakes: [
{ name: 'constant', when: async (scope) => ((await scope.attempt.diff(scope.variable).isEqual(scope.expr)) && !(await hasConstant(scope.expr, scope.attempt, scope.variable))), tell: (scope) => <>Est-ce l'unique primitive{'\u202f'}? Ajoute une constante d'intégration.</>, examples: [{ expr: '3x^2 + 2x', attempt: 'x^3 + x^2' }, ] }, 
{ ...comesFrom('inner-not-divided'), hint: (scope) => <>Dérive ta primitive de <Part json={scope.at('inner-not-divided')} />{'\u00a0'}: que donne l'intérieur{'\u202f'}?</>, choice: (scope) => <>J'ai oublié de diviser par la dérivée de l'intérieur de <Part json={scope.at('inner-not-divided')} /></>, tip: (scope) => <>On divise par la dérivée de l'intérieur{'\u00a0'}: {$step.tex`\displaystyle \int g(ax+b)\,\mathrm dx = \frac{1}{a}G(ax+b) + C`}.</>, then: (g) => g.use(linearInsideOrCheck), examples: [{ expr: '\\cos(3x)', attempt: '\\sin(3x) + C' }, ] }, 
{ ...comesFrom('inner-multiplied'), hint: (scope) => <>Dérive ta primitive de <Part json={scope.at('inner-multiplied')} />{'\u00a0'}: que donne l'intérieur{'\u202f'}?</>, choice: (scope) => <>J'ai multiplié par la dérivée de l'intérieur de <Part json={scope.at('inner-multiplied')} /> au lieu de diviser</>, tip: (scope) => <>Dériver multiplie par la dérivée de l'intérieur, intégrer divise par elle{'\u00a0'}: {$step.tex`\displaystyle \int g(ax+b)\,\mathrm dx = \frac{1}{a}G(ax+b) + C`}.</>, then: (g) => g.use(linearInsideOrCheck), examples: [{ expr: '\\cos(3x)', attempt: '3\\sin(3x) + C' }, ] }, 
{ ...comesFrom('power-not-divided'), hint: (scope) => <>Dérive ta primitive de <Part json={scope.at('power-not-divided')} />{'\u00a0'}: retrouves-tu <Part json={scope.at('power-not-divided')} />{'\u202f'}?</>, choice: (scope) => <>J'ai augmenté l'exposant de <Part json={scope.at('power-not-divided')} /> sans diviser par le nouvel exposant</>, tip: (scope) => <>On divise par le nouvel exposant{'\u00a0'}: {$step.tex`\displaystyle \int x^n\,\mathrm dx = \frac{x^{n+1}}{n+1} + C`}.</>, then: (g) => g.use(checkByDifferentiating), examples: [{ expr: 'x^3', attempt: 'x^4 + C' }, ] }, 
{ ...comesFrom('differentiated'), hint: (scope) => <>On cherche une fonction dont la dérivée est <Part json={scope.at('differentiated')} />{'\u00a0'}: dérive ta réponse pour le vérifier.</>, choice: (scope) => <>J'ai dérivé au lieu d'intégrer</>, tip: (scope) => <>Une primitive {$step.tex`F`} de {$step.tex`f`} vérifie {$step.tex`F' = f`}{'\u00a0'}: on remonte la dérivée.</>, then: (g) => g.use(checkByDifferentiating), examples: [{ expr: 'x^3', attempt: '3x^2' }, ] }, 
{ ...comesFrom('trig-sign'), hint: (scope) => <>Vérifie le signe de ta primitive de <Part json={scope.at('trig-sign')} /> en la dérivant.</>, choice: (scope) => <>Je me suis trompé·e de signe en intégrant <Part json={scope.at('trig-sign')} /></>, tip: (scope) => <>Comme {$step.tex`(\cos x)' = -\sin x`}, {$step.tex`\displaystyle \int \sin x\,\mathrm dx = -\cos x + C`} et {$step.tex`\displaystyle \int \cos x\,\mathrm dx = \sin x + C`}.</>, then: (g) => g.use(checkByDifferentiating), examples: [{ expr: '\\sin(3x)', attempt: '\\frac{1}{3}\\cos(3x) + C' }, ] }, 
{ ...comesFrom('constant-kept'), hint: (scope) => <>Quelle fonction a pour dérivée <Part json={scope.at('constant-kept')} />{'\u202f'}?</>, choice: (scope) => <>J'ai gardé la constante <Part json={scope.at('constant-kept')} /> au lieu de l'intégrer</>, tip: (scope) => <>Une constante s'intègre en {$step.tex`\displaystyle \int k\,\mathrm dx = kx + C`}.</>, then: (g) => g.use(checkByDifferentiating), examples: [{ expr: 'x + 3', attempt: '\\frac{x^2}{2} + 3' }, ] }, 
{ ...comesFrom('reciprocal-power-as-log'), hint: (scope) => <>Écris <Part json={scope.at('reciprocal-power-as-log')} /> comme une puissance de {$step.tex`${parse({ json: scope.variable })}`}.</>, choice: (scope) => <>J'ai intégré <Part json={scope.at('reciprocal-power-as-log')} /> avec un logarithme</>, tip: (scope) => <>Seul {$step.tex`\frac{1}{x}`} donne un logarithme{'\u00a0'}: {$step.tex`\frac{1}{x^n} = x^{-n}`} s'intègre comme une puissance.</>, then: (g) => g.use(checkByDifferentiating), examples: [{ expr: '\\frac{1}{x^2}', attempt: '\\ln(x^2)' }, ] }, 
{ ...comesFrom('log-of-denominator'), hint: (scope) => <>Dérive le logarithme que tu as écrit pour <Part json={scope.at('log-of-denominator')} />{'\u00a0'}: retrouves-tu <Part json={scope.at('log-of-denominator')} />{'\u202f'}?</>, choice: (scope) => <>J'ai pris le logarithme du dénominateur de <Part json={scope.at('log-of-denominator')} /></>, tip: (scope) => <>{$step.tex`\displaystyle \int \frac{u'}{u}\,\mathrm dx = \ln|u| + C`} demande la dérivée du dénominateur au numérateur.</>, then: (g) => g.use(checkByDifferentiating), examples: [{ expr: '\\frac{1}{x^2+1}', attempt: '\\ln(x^2+1)' }, ] }, 
{ ...comesFrom('product-as-product'), hint: (scope) => <><Part json={scope.at('product-as-product')} /> est un produit{'\u00a0'}: dérive ta réponse pour la vérifier.</>, choice: (scope) => <>J'ai intégré le produit <Part json={scope.at('product-as-product')} /> facteur par facteur</>, tip: (scope) => <>La primitive d'un produit n'est pas le produit des primitives{'\u00a0'}: la dérivée d'un produit a deux termes.</>, then: (g) => g.use(checkByDifferentiating), examples: [{ expr: 'x e^x', attempt: '\\frac{x^2}{2} e^x' }, ] }, 
{ ...comesFrom('quotient-as-quotient'), hint: (scope) => <><Part json={scope.at('quotient-as-quotient')} /> est un quotient{'\u00a0'}: dérive ta réponse pour la vérifier.</>, choice: (scope) => <>J'ai divisé les primitives du numérateur et du dénominateur de <Part json={scope.at('quotient-as-quotient')} /></>, tip: (scope) => <>La primitive d'un quotient n'est pas le quotient des primitives.</>, then: (g) => g.use(checkByDifferentiating), examples: [{ expr: '\\frac{x^2}{e^x}', attempt: '\\frac{x^3}{3e^x} + C' }, ] }, 
{ ...comesFrom('exponential-as-power'), hint: (scope) => <>Dans <Part json={scope.at('exponential-as-power')} />, la variable est dans l'exposant{'\u00a0'}: est-ce une puissance de {$step.tex`${parse({ json: scope.variable })}`}{'\u202f'}?</>, choice: (scope) => <>J'ai intégré l'exponentielle <Part json={scope.at('exponential-as-power')} /> comme une puissance</>, tip: (scope) => <>{$step.tex`\displaystyle \int e^x\,\mathrm dx = e^x + C`} et {$step.tex`\displaystyle \int a^x\,\mathrm dx = \frac{a^x}{\ln a} + C`}.</>, then: (g) => g.use(checkByDifferentiating), examples: [{ expr: 'e^x', attempt: '\\frac{e^{x+1}}{x+1}' }, ] }, 
{ ...comesFrom('exponential-no-log'), hint: (scope) => <>Dérive ta primitive de <Part json={scope.at('exponential-no-log')} />{'\u00a0'}: que donne sa base{'\u202f'}?</>, choice: (scope) => <>J'ai intégré <Part json={scope.at('exponential-no-log')} /> comme si sa base était {$step.tex`e`}</>, tip: (scope) => <>{$step.tex`\displaystyle \int a^x\,\mathrm dx = \frac{a^x}{\ln a} + C`}.</>, then: (g) => g.use(checkByDifferentiating), examples: [{ expr: '2^x', attempt: '2^x + C' }, ] }, 
{ ...comesFrom('coefficient'), hint: (scope) => <>Dérive ta réponse{'\u00a0'}: tu obtiens {$step.tex`${(scope.factor ?? '')}`} fois la fonction à intégrer.</>, choice: (scope) => <>Je me suis trompé·e d'un facteur constant</>, tip: (scope) => <>Vérifie une primitive en la dérivant{'\u00a0'}: on doit retrouver la fonction exactement.</>, then: (g) => g.use(checkByDifferentiating), examples: [{ expr: 'x\\cos(x^2)', attempt: '\\sin(x^2) + C' }, ] }, 
],
guides: [
{ name: 'each-term', then: (g) => g.on('terms', (scope) => (listTerms(scope))).say((scope) => <>Intégrons chaque terme.</>).use(eachTerm).say((scope) => <>On additionne leurs primitives, avec une seule constante.</>), examples: [{ expr: '3x^2 + 2x', attempt: 'x^2 + C' }, ] }, 
{ name: 'check', then: (g) => g.use(checkByDifferentiating), examples: [{ expr: 'x^3', attempt: 'x^2 + x + C' }, ] }, 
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
/** The data of `LinearInside`: a function of the table at a linear inside, and its variable, then, filled in once, its inside and slope, and its outside as a function of the variable. */
export const LinearInsideData = v.pipe(
  withVariable(
    {
      /** The function to integrate, such as `'\\cos(3x)'` or `'e^{2x+1}'`. */
      f: 'expr',
    },
    'f',
  ),
  v.rawTransform(({ dataset: { value }, addIssue, NEVER }) => {
    const found = findLinearInside(value.f, value.variable)
    if (!found) {
      addIssue({
        message:
          'LinearInside needs a function of the table at an inside ax + b, such as \\cos(3x)',
      })
      return NEVER
    }
    const outer = findDerivativeRule(value.f, value.variable).outer
    return {
      ...value,
      inside: parse({ json: found.inside }),
      slope: parse({ json: found.slope }),
      outer: outer === undefined ? undefined : parse({ json: outer }),
    }
  }),
)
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
export const LinearInside = createStep({
  skill: 'analysis/integrals/table',
  schema: {
    data: LinearInsideData,
    inputs: { attemptFactor: 'expr', attemptPrimitive: 'expr' },
  },
  compute: (v) =>
    v
      .answered('box', ({ slope, attemptFactor, attemptPrimitive }) =>
        findFactorBox(slope, { attemptFactor, attemptPrimitive }),
      )
      .answered('right', ({ box, attemptFactor, attemptPrimitive, f, slope, variable }) => {
        // The other box, which holds the antiderivative of the outside.
        const G = box === 'factor' ? attemptPrimitive : attemptFactor
        return box ? G.diff(variable).isEqual(f.multiply(slope)) : false
      }),
  prompt: (ctx) => (
    <>
      <p>
        L'intérieur de {tex`${ctx.data.f}`} est {tex`${ctx.data.inside}`}. Complète une primitive
        {' '}: un facteur, puis une primitive de l'extérieur calculée en {tex`${ctx.data.inside}`}.
      </p>
      <Attempt>
        {tex`\displaystyle \int ${ctx.data.f} \, \mathrm{d}${parse({ json: ctx.data.variable })} =`}{' '}
        {ctx.fields.attemptFactor} {tex`\cdot`} {ctx.fields.attemptPrimitive} {tex`+ C`}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.computed.right,
  feedback: (ctx) => {
    return (
      <Switch>
        <Match when={!ctx.correct && !ctx.computed.box}>
          <Coach>
            Le facteur est l'inverse de la dérivée de l'intérieur, {tex`${ctx.data.inside}`}.
          </Coach>
          <ctx.Self />
        </Match>
        <Match when={!ctx.correct && ctx.data.outer}>
          {(outer) => (
            <>
              <Coach>Intégrons l'extérieur seul.</Coach>
              <Antiderivative expr={outer()} variable={ctx.data.variable}>
                <Coach>
                  Remplace {tex`${parse({ json: ctx.data.variable })}`} par {tex`${ctx.data.inside}`}{' '}
                  dans cette primitive.
                </Coach>
                <ctx.Self />
              </Antiderivative>
            </>
          )}
        </Match>
        <Match when={!ctx.correct}>
          <Coach>
            Dérive ta primitive{' '}: tu dois retrouver {tex`${ctx.data.f}`} fois{' '}
            {tex`${ctx.data.slope}`}.
          </Coach>
          <ctx.Self />
        </Match>
      </Switch>
    )
  },
  migrations: [
    ({ data, state: { factor, primitive, ...state } }) => ({
      data,
      state: { ...state, attemptFactor: factor, attemptPrimitive: primitive },
    }),
  ],
  name: 'math/calculus/Integrate/LinearInside',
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
compute: (v) => v.asked('atHigh', (scope) => (primitiveAt(scope.expr, scope.variable, scope.high))).asked('atLow', (scope) => (primitiveAt(scope.expr, scope.variable, scope.low))),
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
{ name: 'antiderivative', then: (g) => g.ask(Antiderivative, (scope) => ({ expr: scope.expr, variable: scope.variable })).say((scope) => <>Calcule maintenant {$step.tex`F(${scope.high}) - F(${scope.low})`} avec une de ces primitives.</>), examples: [{ expr: 'x', low: '0', high: '2', attempt: '1' }, ] }, 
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
