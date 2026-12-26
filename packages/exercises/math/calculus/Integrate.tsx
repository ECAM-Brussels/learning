import { Attempt, Coach } from '@learning/components'
import {
  type AntiderivativeMistake,
  type AntiderivativeMistakeCode,
  createStep,
  diagnoseAntiderivative,
  expr,
  type Expression,
  feedback,
  findDerivativeRule,
  findLinearInside,
  type Fragment,
  fragment,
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

const Part = (props: { json: Json }) => <>{tex`${expr({ json: props.json }).asWritten()}`}</>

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

/**
 * The answer checked by differentiating it, then the question again;
 * for an integral that needs a technique, the student chooses it and applies it instead.
 */
const checkByDifferentiating = fragment<Data & Inputs>((g) =>
  g.choose([
    {
      name: 'differentiate',
      when: ({ expr: f, variable }) => integrateByTable(f, variable) !== undefined,
      steps: (b) =>
        b
          .say(() => 'Vérifions ta réponse en la dérivant.')
          .ask(Derivative, ({ attempt, variable }) => ({ f: attempt, variable }))
          .say(({ expr: f }) => <>Compare avec {tex`${f}`}, la fonction à intégrer.</>),
    },
    {
      name: 'technique',
      steps: (b) => b.use(techniqueScaffold).say(() => 'Termine le calcul.'),
    },
  ]),
)

/** A linear inside `ax + b` integrated wrong: the rule in one step (`LinearInside`), or else the check. */
const linearInsideOrCheck = fragment<Data & Inputs>((g) =>
  g.choose([
    {
      name: 'linear-inside',
      steps: (b) =>
        b
          .on('inside', ({ expr: f, variable, attempt }) => {
            const found = diagnose(f, attempt, variable).find(
              (m) => m.code === 'inner-not-divided' || m.code === 'inner-multiplied',
            )
            return found && findLinearInside({ json: found.at }, variable) ? found.at : null
          })
          .ask(LinearInside, ({ inside, variable }) => ({ f: expr({ json: inside }), variable })),
    },
    { name: 'check', steps: (b) => b.use(checkByDifferentiating) },
  ]),
)

/** The antiderivatives of a sum's terms, asked one after the other. */
const eachTerm: Fragment<{ terms: Json[]; variable: string }> = (g) =>
  g.each(
    'term',
    ({ terms }) => terms,
    (b) =>
      b.ask(Antiderivative, ({ term, variable }) => ({ expr: expr({ json: term }), variable })),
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
export const Antiderivative = createStep({
  skill: (data) =>
    integrateByTable(data.expr, data.variable) === undefined
      ? 'analysis/integrals'
      : 'analysis/integrals/table',
  schema: {
    data: withVariable(
      {
        /** The function to integrate, in LaTeX. */
        expr: 'expr',
      },
      'expr',
    ),
    inputs: { attempt: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>
        Détermine <strong>les primitives</strong>
        {' '}:
      </p>
      <Attempt>
        {tex.display`\int ${ctx.data.expr} \, \mathrm{d}${expr({ json: ctx.data.variable })} =`}{' '}
        {ctx.fields.attempt}
      </Attempt>
    </>
  ),
  async grade(ctx) {
    const { attempt } = ctx.inputs
    const { isAntiderivative, constant } = await allKeyed({
      isAntiderivative: attempt.diff(ctx.data.variable).isEqual(ctx.data.expr),
      constant: hasConstant(ctx.data.expr, attempt, ctx.data.variable),
    })
    return isAntiderivative && constant
  },
  feedback: feedback({
    compute: (v) =>
      v
        .answered('at', (scope) => locateMistakes(scope))
        .answered(
          'factor',
          ({ expr: f, variable, attempt }) =>
            diagnose(f, attempt, variable).find((m) => m.code === 'coefficient')?.factor,
        ),
    answer: ({ expr: f, variable }) => ({ attempt: f.integrate(variable).add('C') }),
    correctExamples: [{ expr: 'x^3', attempt: '\\frac{1}{4}x^4 + K' }],
    mistakes: [
      {
        name: 'constant',
        when: async ({ expr: f, variable, attempt }) =>
          (await attempt.diff(variable).isEqual(f)) && !(await hasConstant(f, attempt, variable)),
        tell: "Est-ce l'unique primitive\u202f? Ajoute une constante d'intégration.",
        examples: [{ expr: '3x^2 + 2x', attempt: 'x^3 + x^2' }],
      },
      {
        ...comesFrom('inner-not-divided'),
        hint: (props) => (
          <>
            Dérive ta primitive de <Part json={props.at('inner-not-divided')} />
            {' '}: que donne l'intérieur{' '}?
          </>
        ),
        choice: (props) => (
          <>
            J'ai oublié de diviser par la dérivée de l'intérieur de{' '}
            <Part json={props.at('inner-not-divided')} />
          </>
        ),
        tip: () => (
          <>
            On divise par la dérivée de l'intérieur{' '}:{' '}
            {tex`\displaystyle \int g(ax+b)\,\mathrm dx = \frac{1}{a}G(ax+b) + C`}.
          </>
        ),

        steps: (g) => g.use(linearInsideOrCheck),
        examples: [{ expr: '\\cos(3x)', attempt: '\\sin(3x) + C' }],
      },
      {
        ...comesFrom('inner-multiplied'),
        hint: (props) => (
          <>
            Dérive ta primitive de <Part json={props.at('inner-multiplied')} />
            {' '}: que donne l'intérieur{' '}?
          </>
        ),
        choice: (props) => (
          <>
            J'ai multiplié par la dérivée de l'intérieur de{' '}
            <Part json={props.at('inner-multiplied')} /> au lieu de diviser
          </>
        ),
        tip: () => (
          <>
            Dériver multiplie par la dérivée de l'intérieur, intégrer divise par elle{' '}:{' '}
            {tex`\displaystyle \int g(ax+b)\,\mathrm dx = \frac{1}{a}G(ax+b) + C`}.
          </>
        ),

        steps: (g) => g.use(linearInsideOrCheck),
        examples: [{ expr: '\\cos(3x)', attempt: '3\\sin(3x) + C' }],
      },
      {
        ...comesFrom('power-not-divided'),
        hint: (props) => (
          <>
            Dérive ta primitive de <Part json={props.at('power-not-divided')} />
            {' '}: retrouves-tu <Part json={props.at('power-not-divided')} />
            {' '}?
          </>
        ),
        choice: (props) => (
          <>
            J'ai augmenté l'exposant de <Part json={props.at('power-not-divided')} /> sans diviser
            par le nouvel exposant
          </>
        ),
        tip: () => (
          <>
            On divise par le nouvel exposant{' '}:{' '}
            {tex`\displaystyle \int x^n\,\mathrm dx = \frac{x^{n+1}}{n+1} + C`}.
          </>
        ),

        steps: (g) => g.use(checkByDifferentiating),
        examples: [{ expr: 'x^3', attempt: 'x^4 + C' }],
      },
      {
        ...comesFrom('differentiated'),
        hint: (props) => (
          <>
            On cherche une fonction dont la dérivée est <Part json={props.at('differentiated')} />
            {' '}: dérive ta réponse pour le vérifier.
          </>
        ),
        choice: () => <>J'ai dérivé au lieu d'intégrer</>,
        tip: () => (
          <>
            Une primitive {tex`F`} de {tex`f`} vérifie {tex`F' = f`}
            {' '}: on remonte la dérivée.
          </>
        ),

        steps: (g) => g.use(checkByDifferentiating),
        examples: [{ expr: 'x^3', attempt: '3x^2' }],
      },
      {
        ...comesFrom('trig-sign'),
        hint: (props) => (
          <>
            Vérifie le signe de ta primitive de <Part json={props.at('trig-sign')} /> en la
            dérivant.
          </>
        ),
        choice: (props) => (
          <>
            Je me suis trompé de signe en intégrant <Part json={props.at('trig-sign')} />
          </>
        ),
        tip: () => (
          <>
            Comme {tex`(\cos x)' = -\sin x`},{' '}
            {tex`\displaystyle \int \sin x\,\mathrm dx = -\cos x + C`} et{' '}
            {tex`\displaystyle \int \cos x\,\mathrm dx = \sin x + C`}.
          </>
        ),

        steps: (g) => g.use(checkByDifferentiating),
        examples: [{ expr: '\\sin(3x)', attempt: '\\frac{1}{3}\\cos(3x) + C' }],
      },
      {
        ...comesFrom('constant-kept'),
        hint: (props) => (
          <>
            Quelle fonction a pour dérivée <Part json={props.at('constant-kept')} />
            {' '}?
          </>
        ),
        choice: (props) => (
          <>
            J'ai gardé la constante <Part json={props.at('constant-kept')} /> au lieu de l'intégrer
          </>
        ),
        tip: () => (
          <>Une constante s'intègre en {tex`\displaystyle \int k\,\mathrm dx = kx + C`}.</>
        ),

        steps: (g) => g.use(checkByDifferentiating),
        examples: [{ expr: 'x + 3', attempt: '\\frac{x^2}{2} + 3' }],
      },
      {
        ...comesFrom('reciprocal-power-as-log'),
        hint: (props) => (
          <>
            Écris <Part json={props.at('reciprocal-power-as-log')} /> comme une puissance de{' '}
            {tex`${expr({ json: props.variable })}`}.
          </>
        ),
        choice: (props) => (
          <>
            J'ai intégré <Part json={props.at('reciprocal-power-as-log')} /> avec un logarithme
          </>
        ),
        tip: () => (
          <>
            Seul {tex`\frac{1}{x}`} donne un logarithme{' '}: {tex`\frac{1}{x^n} = x^{-n}`}{' '}
            s'intègre comme une puissance.
          </>
        ),

        steps: (g) => g.use(checkByDifferentiating),
        examples: [{ expr: '\\frac{1}{x^2}', attempt: '\\ln(x^2)' }],
      },
      {
        ...comesFrom('log-of-denominator'),
        hint: (props) => (
          <>
            Dérive le logarithme que tu as écrit pour <Part json={props.at('log-of-denominator')} />
            {' '}: retrouves-tu <Part json={props.at('log-of-denominator')} />
            {' '}?
          </>
        ),
        choice: (props) => (
          <>
            J'ai pris le logarithme du dénominateur de{' '}
            <Part json={props.at('log-of-denominator')} />
          </>
        ),
        tip: () => (
          <>
            {tex`\displaystyle \int \frac{u'}{u}\,\mathrm dx = \ln|u| + C`} demande la dérivée du
            dénominateur au numérateur.
          </>
        ),

        steps: (g) => g.use(checkByDifferentiating),
        examples: [{ expr: '\\frac{1}{x^2+1}', attempt: '\\ln(x^2+1)' }],
      },
      {
        ...comesFrom('product-as-product'),
        hint: (props) => (
          <>
            <Part json={props.at('product-as-product')} /> est un produit{' '}: dérive ta réponse
            pour la vérifier.
          </>
        ),
        choice: (props) => (
          <>
            J'ai intégré le produit <Part json={props.at('product-as-product')} /> facteur par
            facteur
          </>
        ),
        tip: () => (
          <>
            La primitive d'un produit n'est pas le produit des primitives{' '}: la dérivée d'un
            produit a deux termes.
          </>
        ),

        steps: (g) => g.use(checkByDifferentiating),
        examples: [{ expr: 'x e^x', attempt: '\\frac{x^2}{2} e^x' }],
      },
      {
        ...comesFrom('quotient-as-quotient'),
        hint: (props) => (
          <>
            <Part json={props.at('quotient-as-quotient')} /> est un quotient{' '}: dérive ta réponse
            pour la vérifier.
          </>
        ),
        choice: (props) => (
          <>
            J'ai divisé les primitives du numérateur et du dénominateur de{' '}
            <Part json={props.at('quotient-as-quotient')} />
          </>
        ),
        tip: () => <>La primitive d'un quotient n'est pas le quotient des primitives.</>,

        steps: (g) => g.use(checkByDifferentiating),
        examples: [{ expr: '\\frac{x^2}{e^x}', attempt: '\\frac{x^3}{3e^x} + C' }],
      },
      {
        ...comesFrom('exponential-as-power'),
        hint: (props) => (
          <>
            Dans <Part json={props.at('exponential-as-power')} />, la variable est dans l'exposant
            {' '}: est-ce une puissance de {tex`${expr({ json: props.variable })}`}
            {' '}?
          </>
        ),
        choice: (props) => (
          <>
            J'ai intégré l'exponentielle <Part json={props.at('exponential-as-power')} /> comme une
            puissance
          </>
        ),
        tip: () => (
          <>
            {tex`\displaystyle \int e^x\,\mathrm dx = e^x + C`} et{' '}
            {tex`\displaystyle \int a^x\,\mathrm dx = \frac{a^x}{\ln a} + C`}.
          </>
        ),

        steps: (g) => g.use(checkByDifferentiating),
        examples: [{ expr: 'e^x', attempt: '\\frac{e^{x+1}}{x+1}' }],
      },
      {
        ...comesFrom('exponential-no-log'),
        hint: (props) => (
          <>
            Dérive ta primitive de <Part json={props.at('exponential-no-log')} />
            {' '}: que donne sa base{' '}?
          </>
        ),
        choice: (props) => (
          <>
            J'ai intégré <Part json={props.at('exponential-no-log')} /> comme si sa base était{' '}
            {tex`e`}
          </>
        ),
        tip: () => <>{tex`\displaystyle \int a^x\,\mathrm dx = \frac{a^x}{\ln a} + C`}.</>,

        steps: (g) => g.use(checkByDifferentiating),
        examples: [{ expr: '2^x', attempt: '2^x + C' }],
      },
      {
        ...comesFrom('coefficient'),
        hint: (props) => (
          <>
            Dérive ta réponse{' '}: tu obtiens {tex`${props.factor ?? ''}`} fois la fonction à
            intégrer.
          </>
        ),
        choice: () => <>Je me suis trompé d'un facteur constant</>,
        tip: () => (
          <>Vérifie une primitive en la dérivant{' '}: on doit retrouver la fonction exactement.</>
        ),

        steps: (g) => g.use(checkByDifferentiating),
        examples: [{ expr: 'x\\cos(x^2)', attempt: '\\sin(x^2) + C' }],
      },
    ],
    ask: (props) => (
      <p>
        Tu avais d'abord trouvé {tex`${props.attempt}`}. D'où venait cette réponse{'\u202f'}?
      </p>
    ),
    guides: [
      {
        name: 'each-term',
        steps: (g) =>
          g
            .on('terms', ({ expr: f, variable }) => {
              const found = findDerivativeRule(f, variable)
              return found.rule === 'sum' &&
                found.parts.length > 1 &&
                integrateByTable(f, variable) !== undefined
                ? found.parts
                : null
            })
            .say(() => 'Intégrons chaque terme.')
            .use(eachTerm)
            .say(() => 'On additionne leurs primitives, avec une seule constante.'),
        examples: [{ expr: '3x^2 + 2x', attempt: 'x^2 + C' }],
      },
      {
        name: 'check',
        steps: (g) => g.use(checkByDifferentiating),
        examples: [{ expr: 'x^3', attempt: 'x^2 + x + C' }],
      },
    ],
  }),
  name: 'math/calculus/Integrate/Antiderivative',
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
      inside: expr({ json: found.inside }),
      slope: expr({ json: found.slope }),
      outer: outer === undefined ? undefined : expr({ json: outer }),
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
    inputs: { factor: 'expr', primitive: 'expr' },
  },
  compute: (v) =>
    v
      .answered('box', ({ slope, factor, primitive }) =>
        findFactorBox(slope, { factor, primitive }),
      )
      .answered('right', ({ box, factor, primitive, f, slope, variable }) => {
        // The other box, which holds the antiderivative of the outside.
        const G = box === 'factor' ? primitive : factor
        return box ? G.diff(variable).isEqual(f.multiply(slope)) : false
      }),
  prompt: (ctx) => (
    <>
      <p>
        L'intérieur de {tex`${ctx.data.f}`} est {tex`${ctx.data.inside}`}. Complète une primitive
        {' '}: un facteur, puis une primitive de l'extérieur calculée en {tex`${ctx.data.inside}`}.
      </p>
      <Attempt>
        {tex`\displaystyle \int ${ctx.data.f} \, \mathrm{d}${expr({ json: ctx.data.variable })} =`}{' '}
        {ctx.fields.factor} {tex`\cdot`} {ctx.fields.primitive} {tex`+ C`}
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
                  Remplace {tex`${expr({ json: ctx.data.variable })}`} par {tex`${ctx.data.inside}`}{' '}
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
  name: 'math/calculus/Integrate/LinearInside',
})

/** Which box holds the factor `1/a`: `factor`, as asked, `primitive`, the two swapped, or neither. */
async function findFactorBox(
  slope: Expression<'output'>,
  inputs: { factor: Expression<'output'>; primitive: Expression<'output'> },
) {
  const inverse = expr(1).divide(slope)
  const { factor, primitive } = await allKeyed({
    factor: inputs.factor.isEqual(inverse),
    primitive: inputs.primitive.isEqual(inverse),
  })
  if (factor) return 'factor'
  return primitive ? 'primitive' : undefined
}

/** The value of an antiderivative of `f` at `at`, with the constant sympy chooses. */
const primitiveAt = (f: Expression<'output'>, x: string, at: Expression<'output'>) =>
  expr({ json: ['Subs', ['Integrate', f.json, x], x, at.json] })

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
export const Integrate = createStep({
  skill: 'analysis/integrals/definite',
  schema: {
    data: withVariable(
      {
        /** The function to integrate, in LaTeX. */
        expr: 'expr',
        /** The lower bound, in LaTeX. */
        low: 'expr',
        /** The upper bound, in LaTeX. */
        high: 'expr',
      },
      'expr',
    ),
    inputs: { attempt: 'expr' },
  },
  // An antiderivative at each bound, which the frequent slips of the evaluation give.
  compute: (v) =>
    v
      .asked('atHigh', ({ expr, variable, high }) => primitiveAt(expr, variable, high))
      .asked('atLow', ({ expr, variable, low }) => primitiveAt(expr, variable, low)),
  prompt: (ctx) => (
    <>
      <p>
        Calcule l'<strong>intégrale définie</strong> suivante{' '}:
      </p>
      <Attempt>
        {tex.display`\int_{${ctx.data.low}}^{${ctx.data.high}} ${ctx.data.expr} \, \mathrm{d}${expr({ json: ctx.data.variable })} =`}{' '}
        {ctx.fields.attempt}
      </Attempt>
    </>
  ),
  grade: (ctx) =>
    ctx.inputs.attempt.isEqual(
      ctx.data.expr.integrate(ctx.data.variable, ctx.data.low, ctx.data.high),
    ),
  feedback: feedback({
    answer: ({ expr, variable, low, high }) => ({ attempt: expr.integrate(variable, low, high) }),
    correctExamples: [{ expr: 'x', low: '1', high: '2', attempt: '1.5' }],
    mistakes: [
      {
        name: 'bounds-swapped',
        when: ({ attempt, atLow, atHigh }) => attempt.isEqual(atLow.subtract(atHigh)),
        tell: 'Les bornes sont inversées : on calcule F(b) − F(a), b étant la borne du haut.',
        examples: [{ expr: 'x', low: '0', high: '2', attempt: '-2' }],
      },
      {
        name: 'lower-forgotten',
        when: async ({ attempt, atLow, atHigh }) =>
          !(await atLow.isEqual(0)) && (await attempt.isEqual(atHigh)),
        tell: 'Tu as oublié de soustraire F(a), la primitive en la borne du bas.',
        examples: [{ expr: 'x', low: '1', high: '2', attempt: '2' }],
      },
      {
        name: 'lower-added',
        when: async ({ attempt, atLow, atHigh }) =>
          !(await atLow.isEqual(0)) && (await attempt.isEqual(atHigh.add(atLow))),
        tell: "On soustrait F(a), on ne l'additionne pas : F(b) − F(a).",
        examples: [{ expr: 'x', low: '1', high: '2', attempt: '\\frac{5}{2}' }],
      },
    ],
    guides: [
      {
        name: 'antiderivative',
        steps: (g) =>
          g
            .ask(Antiderivative, ({ expr, variable }) => ({ expr, variable }))
            .say(({ low, high }) => (
              <>Calcule maintenant {tex`F(${high}) - F(${low})`} avec une de ces primitives.</>
            )),
        examples: [{ expr: 'x', low: '0', high: '2', attempt: '1' }],
      },
    ],
  }),
  name: 'math/calculus/Integrate',
})
