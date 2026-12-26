import { Attempt } from '@learning/components'
import {
  createStep,
  type DerivativeMistake,
  type DerivativeMistakeCode,
  diagnoseDerivative,
  expr,
  type Expression,
  feedback,
  findDerivativeRule,
  type Fragment,
  listDerivativeMistakes,
  tex,
  withVariable,
} from '@learning/core'
import { Match, Switch } from 'solid-js'
import {
  ChainRule,
  DerivativeOf,
  notation,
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
  possible: ({ f, variable }: Data) =>
    listDerivativeMistakes(f, variable).some((m) => m.code === code),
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
const isRule = (rule: string) => (scope: BreakDownScope) => {
  const found = findDerivativeRule({ json: scope.target }, scope.variable)
  if (rule === 'chain') return found.rule === 'chain' && found.outer !== undefined
  if (rule === 'quotient') return found.rule === 'quotient' && found.parts.length === 2
  return found.rule === rule
}

/**
 * The student differentiates `target` with the rule at its top, then is asked the question again.
 * A composition, a product or a quotient is asked in one step, the rule written out with a box for each derivative it needs
 * (`ChainRule`, `ProductRule`, `QuotientRule`), so that the student practises the rule where the mistake is,
 * and goes down to a part only after getting its box wrong.
 * Otherwise (a sum, a constant factor, a function of the table), the parts the rule needs, one after the other,
 * each remediated in turn, then the rule, then `target` itself when it is only a part of the function.
 */
const breakDown: Fragment<BreakDownScope> = (g) =>
  g.choose([
    {
      name: 'chain',
      when: isRule('chain'),
      steps: (b) =>
        b.ask(ChainRule, ({ target, variable, notation }) => ({
          f: expr({ json: target }),
          variable,
          notation,
        })),
    },
    {
      name: 'product',
      when: isRule('product'),
      steps: (b) =>
        b.ask(ProductRule, ({ target, variable, notation }) => ({
          f: expr({ json: target }),
          variable,
          notation,
        })),
    },
    {
      name: 'quotient',
      when: isRule('quotient'),
      steps: (b) =>
        b.ask(QuotientRule, ({ target, variable, notation }) => ({
          f: expr({ json: target }),
          variable,
          notation,
        })),
    },
    {
      name: 'parts',
      steps: (b) =>
        b
          .choose([
            {
              name: 'announce',
              when: (scope) => listParts(scope).length > 0,
              steps: (c) =>
                c.say((scope) => (
                  <>
                    Dérivons d'abord {listParts(scope).length > 1 ? 'les parties' : 'la partie'} de{' '}
                    <Part json={scope.target} />.
                  </>
                )),
            },
          ])
          .each('part', listParts, (c) =>
            c.ask(Derivative, ({ part, variable, notation }) => ({
              f: expr({ json: part }),
              variable,
              notation,
            })),
          )
          .say(({ target, variable }) => {
            const { rule } = findDerivativeRule({ json: target }, variable)
            return (
              <Switch>
                <Match when={rule === 'sum'}>On additionne les dérivées des termes.</Match>
                <Match when={rule === 'constant-multiple'}>
                  Une constante en facteur reste en facteur{'\u00a0'}: {tex`(k\,u)' = k\,u'`}.
                </Match>
                <Match when={rule === 'quotient'}>
                  <Part json={target} /> est un quotient{'\u00a0'}:{' '}
                  {tex`\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}`}.
                </Match>
                <Match when={rule === 'chain'}>
                  <Part json={target} /> est une composée{'\u00a0'}:{' '}
                  {tex`\big(g(u)\big)' = g'(u) \cdot u'`}.
                </Match>
                <Match when={rule === 'table'}>
                  Retrouve la dérivée de <Part json={target} /> dans le tableau des dérivées
                  usuelles.
                </Match>
              </Switch>
            )
          })
          .choose([
            {
              name: 'part',
              when: ({ target, f }) => JSON.stringify(target) !== JSON.stringify(f.json),
              steps: (c) =>
                c.ask(Derivative, ({ target, variable, notation }) => ({
                  f: expr({ json: target }),
                  variable,
                  notation,
                })),
            },
          ]),
    },
  ])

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
export const Derivative = createStep({
  skill: 'analysis/derivatives',
  schema: {
    data: withVariable(
      {
        /** The function to differentiate, in LaTeX, such as `'x^3 - 2x'`. */
        f: 'expr',
        notation,
      },
      'f',
    ),
    inputs: { attempt: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>Calcule la dérivée de {tex`${ctx.data.f}`}</p>
      <Attempt>
        <DerivativeOf f={ctx.data.f} variable={ctx.data.variable} notation={ctx.data.notation} />{' '}
        {ctx.fields.attempt}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.data.f.diff(ctx.data.variable).isEqual(ctx.inputs.attempt),
  feedback: feedback({
    compute: (v) => v.answered('at', (scope) => locateMistakes(scope)),
    answer: ({ f, variable }) => ({ attempt: f.diff(variable) }),
    correctExamples: [{ f: 'x^2\\sin(3x)', attempt: 'x(2\\sin(3x) + 3x\\cos(3x))' }],
    mistakes: [
      {
        ...comesFrom('chain-inner-forgotten'),
        hint: (props) => (
          <>
            <Part json={props.at('chain-inner-forgotten')} /> est une fonction composée{' '}: as-tu
            tenu compte de ce qu'elle contient
            {' '}?
          </>
        ),
        choice: (props) => (
          <>
            J'ai oublié de multiplier par la dérivée de l'intérieur de{' '}
            <Part json={props.at('chain-inner-forgotten')} />
          </>
        ),
        tip: () => (
          <>
            On dérive une composée de l'extérieur vers l'intérieur{' '}:{' '}
            {tex`\big(g(u)\big)' = g'(u) \cdot u'`}.
          </>
        ),

        steps: (g) => g.on('target', ({ at }) => at('chain-inner-forgotten')).use(breakDown),
        examples: [{ f: 'x^2\\sin(3x)', attempt: '2x\\sin(3x) + x^2\\cos(3x)' }],
      },
      {
        ...comesFrom('product-as-product'),
        hint: (props) => (
          <>
            Regarde le produit <Part json={props.at('product-as-product')} />
            {' '}: comment dérive-t-on un produit{' '}?
          </>
        ),
        choice: (props) => (
          <>
            J'ai dérivé le produit <Part json={props.at('product-as-product')} /> facteur par
            facteur
          </>
        ),
        tip: () => (
          <>
            La dérivée d'un produit n'est pas le produit des dérivées{' '}: {tex`(uv)' = u'v + uv'`}
            .
          </>
        ),

        steps: (g) => g.on('target', ({ at }) => at('product-as-product')).use(breakDown),
        examples: [{ f: 'x^2\\sin(3x)', attempt: '2x \\cdot 3\\cos(3x)' }],
      },
      {
        ...comesFrom('product-one-term'),
        hint: (props) => (
          <>
            Regarde le produit <Part json={props.at('product-one-term')} />
            {' '}: combien de termes a la dérivée d'un produit{' '}?
          </>
        ),
        choice: (props) => (
          <>
            J'ai oublié un des deux termes de la dérivée du produit{' '}
            <Part json={props.at('product-one-term')} />
          </>
        ),
        tip: () => (
          <>
            Chaque facteur est dérivé à son tour{' '}: {tex`(uv)' = u'v + uv'`}.
          </>
        ),

        steps: (g) => g.on('target', ({ at }) => at('product-one-term')).use(breakDown),
        examples: [{ f: 'x^2\\sin(3x)', attempt: '2x\\sin(3x)' }],
      },
      {
        ...comesFrom('quotient-sign'),
        hint: (props) => (
          <>
            Regarde le numérateur de la dérivée de <Part json={props.at('quotient-sign')} />
            {' '}: dans quel ordre viennent ses termes{' '}?
          </>
        ),
        choice: (props) => (
          <>
            J'ai inversé les termes du numérateur de la dérivée de{' '}
            <Part json={props.at('quotient-sign')} />
          </>
        ),
        tip: () => (
          <>
            Le terme où l'on dérive le numérateur vient en premier{' '}:{' '}
            {tex`\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}`}.
          </>
        ),

        steps: (g) => g.on('target', ({ at }) => at('quotient-sign')).use(breakDown),
        examples: [{ f: '\\frac{e^{2x}}{x+1}', attempt: '\\frac{e^{2x} - 2e^{2x}(x+1)}{(x+1)^2}' }],
      },
      {
        ...comesFrom('quotient-no-square'),
        hint: (props) => (
          <>
            Regarde le dénominateur de la dérivée de <Part json={props.at('quotient-no-square')} />.
          </>
        ),
        choice: (props) => (
          <>
            J'ai oublié le carré au dénominateur de la dérivée de{' '}
            <Part json={props.at('quotient-no-square')} />
          </>
        ),
        tip: () => (
          <>
            Le dénominateur est élevé au carré{' '}:{' '}
            {tex`\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}`}.
          </>
        ),

        steps: (g) => g.on('target', ({ at }) => at('quotient-no-square')).use(breakDown),
        examples: [{ f: '\\frac{x}{x+1}', attempt: '\\frac{1}{x+1}' }],
      },
      {
        ...comesFrom('quotient-as-quotient'),
        hint: (props) => (
          <>
            Regarde le quotient <Part json={props.at('quotient-as-quotient')} />
            {' '}: comment dérive-t-on un quotient{' '}?
          </>
        ),
        choice: (props) => (
          <>
            J'ai divisé la dérivée du numérateur de <Part json={props.at('quotient-as-quotient')} />{' '}
            par celle de son dénominateur
          </>
        ),
        tip: () => (
          <>
            La dérivée d'un quotient n'est pas le quotient des dérivées{' '}:{' '}
            {tex`\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}`}.
          </>
        ),

        steps: (g) => g.on('target', ({ at }) => at('quotient-as-quotient')).use(breakDown),
        examples: [{ f: '\\frac{x^2}{x+1}', attempt: '2x' }],
      },
      {
        ...comesFrom('power-exponent-kept'),
        hint: (props) => (
          <>
            Regarde l'exposant dans la dérivée de <Part json={props.at('power-exponent-kept')} />.
          </>
        ),
        choice: (props) => (
          <>
            J'ai gardé l'exposant de <Part json={props.at('power-exponent-kept')} /> au lieu de le
            diminuer de 1
          </>
        ),
        tip: () => (
          <>
            L'exposant descend en coefficient et diminue de 1{' '}: {tex`(x^n)' = n x^{n-1}`}.
          </>
        ),

        steps: (g) => g.on('target', ({ at }) => at('power-exponent-kept')).use(breakDown),
        examples: [{ f: 'x^3 - 2x', attempt: '3x^3 - 2' }],
      },
      {
        ...comesFrom('power-no-coefficient'),
        hint: (props) => (
          <>
            Dans la dérivée de <Part json={props.at('power-no-coefficient')} />, où est passé
            l'exposant{' '}?
          </>
        ),
        choice: (props) => (
          <>
            J'ai oublié de multiplier par l'exposant dans la dérivée de{' '}
            <Part json={props.at('power-no-coefficient')} />
          </>
        ),
        tip: () => (
          <>
            L'exposant descend en coefficient{' '}: {tex`(x^n)' = n x^{n-1}`}.
          </>
        ),

        steps: (g) => g.on('target', ({ at }) => at('power-no-coefficient')).use(breakDown),
        examples: [{ f: 'x^3 - 2x', attempt: 'x^2 - 2' }],
      },
      {
        ...comesFrom('trig-sign'),
        hint: (props) => (
          <>
            Vérifie le signe de la dérivée de <Part json={props.at('trig-sign')} />.
          </>
        ),
        choice: (props) => (
          <>
            Je me suis trompé de signe en dérivant <Part json={props.at('trig-sign')} />
          </>
        ),
        tip: () => (
          <>
            Seule la dérivée du cosinus a un signe moins{' '}: {tex`(\sin x)' = \cos x`} et{' '}
            {tex`(\cos x)' = -\sin x`}.
          </>
        ),

        steps: (g) => g.on('target', ({ at }) => at('trig-sign')).use(breakDown),
        examples: [
          { f: '\\sqrt{x}\\cos(x)', attempt: '\\frac{\\cos x}{2\\sqrt{x}} + \\sqrt{x}\\sin x' },
        ],
      },
      {
        ...comesFrom('constant-kept'),
        hint: (props) => (
          <>
            Que vaut la dérivée de <Part json={props.at('constant-kept')} />
            {' '}?
          </>
        ),
        choice: (props) => (
          <>
            J'ai gardé la constante <Part json={props.at('constant-kept')} />
          </>
        ),
        tip: () => <>Une constante ne varie pas{' '}: sa dérivée est nulle.</>,

        steps: (g) => g.on('target', ({ at }) => at('constant-kept')).use(breakDown),
        examples: [{ f: 'x^2 + 3', attempt: '2x + 3' }],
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
            J'ai dérivé l'exponentielle <Part json={props.at('exponential-as-power')} /> comme une
            puissance
          </>
        ),
        tip: () => (
          <>
            Une exponentielle n'est pas une puissance de {tex`x`}
            {' '}: {tex`(e^x)' = e^x`} et {tex`(a^x)' = a^x \ln a`}.
          </>
        ),

        steps: (g) => g.on('target', ({ at }) => at('exponential-as-power')).use(breakDown),
        examples: [{ f: 'e^{x^2}', attempt: 'x^2 e^{x^2 - 1} \\cdot 2x' }],
      },
      {
        ...comesFrom('exponential-no-log'),
        hint: (props) => (
          <>
            Regarde la base de <Part json={props.at('exponential-no-log')} />
            {' '}: est-ce {tex`e`}
            {' '}?
          </>
        ),
        choice: (props) => (
          <>
            J'ai dérivé <Part json={props.at('exponential-no-log')} /> comme si sa base était{' '}
            {tex`e`}
          </>
        ),
        tip: () => (
          <>
            Une autre base que {tex`e`} donne un logarithme{' '}: {tex`(a^x)' = a^x \ln a`}.
          </>
        ),

        steps: (g) => g.on('target', ({ at }) => at('exponential-no-log')).use(breakDown),
        examples: [{ f: '2^x', attempt: '2^x' }],
      },
      {
        ...comesFrom('log-base-forgotten'),
        hint: (props) => (
          <>
            Regarde la base du logarithme <Part json={props.at('log-base-forgotten')} />.
          </>
        ),
        choice: (props) => (
          <>
            J'ai dérivé <Part json={props.at('log-base-forgotten')} /> comme le logarithme népérien
          </>
        ),
        tip: () => (
          <>
            Une autre base que {tex`e`} divise par son logarithme{' '}:{' '}
            {tex`(\log_a x)' = \frac{1}{x \ln a}`}.
          </>
        ),

        steps: (g) => g.on('target', ({ at }) => at('log-base-forgotten')).use(breakDown),
        examples: [{ f: '\\log(x)', attempt: '\\frac{1}{x}' }],
      },
    ],
    ask: (props) => (
      <p>
        Tu avais d'abord trouvé {tex`${props.attempt}`}. D'où venait cette réponse{'\u202f'}?
      </p>
    ),
    guides: [
      {
        name: 'break-down',
        steps: (g) => g.on('target', ({ f }) => f.json).use(breakDown),
        examples: [{ f: 'x^3 - 2x', attempt: 'x^2' }],
      },
    ],
  }),
  name: 'math/calculus/Derivative',
})
