import { Attempt, Coach } from '@learning/components'
import {
  createStep,
  diagnoseDerivative,
  expr,
  findDerivativeRule,
  listDerivativeMistakes,
  tex,
  withVariable,
  type DerivativeMistake,
  type DerivativeMistakeCode,
  type Expression,
} from '@learning/core'
import type { JSX } from '@solidjs/web/jsx-runtime'
import { createMemo, Match, Show, Switch } from 'solid-js'
import { remediation, type Mistake, type ScaffoldProps } from '../../remediation'
import {
  ChainRule,
  DerivativeOf,
  notation,
  ProductRule,
  QuotientRule,
  type Notation,
} from './DerivativeRules'

/** A subexpression of the function, as written, in MathJSON. */
type Json = DerivativeMistake['at']
type Data = { f: Expression<'output'>; notation: Notation; variable: string }
type Inputs = { attempt: Expression<'output'> }

/** A subexpression of the function, as written. */
const Part = (props: { json: Json }) => <>{tex`${expr({ json: props.json }).asWritten()}`}</>

/**
 * What the coach says of each mistake, made at `at`, from the most frequent:
 * `hint` points at it without naming it, in the function's variable `x`,
 * `label` is how the student would say they made it, `tip` the rule.
 */
const MISTAKES: {
  code: DerivativeMistakeCode
  hint: (at: Json, x: string) => JSX.Element
  label: (at: Json) => JSX.Element
  tip: () => JSX.Element
}[] = [
  {
    code: 'chain-inner-forgotten',
    hint: (at) => (
      <>
        <Part json={at} /> est une fonction composée{' '}: as-tu tenu compte de ce qu'elle contient
        {' '}?
      </>
    ),
    label: (at) => (
      <>
        J'ai oublié de multiplier par la dérivée de l'intérieur de <Part json={at} />
      </>
    ),
    tip: () => (
      <>
        On dérive une composée de l'extérieur vers l'intérieur{' '}:{' '}
        {tex`\big(g(u)\big)' = g'(u) \cdot u'`}.
      </>
    ),
  },
  {
    code: 'product-as-product',
    hint: (at) => (
      <>
        Regarde le produit <Part json={at} />
        {' '}: comment dérive-t-on un produit{' '}?
      </>
    ),
    label: (at) => (
      <>
        J'ai dérivé le produit <Part json={at} /> facteur par facteur
      </>
    ),
    tip: () => (
      <>
        La dérivée d'un produit n'est pas le produit des dérivées{' '}: {tex`(uv)' = u'v + uv'`}.
      </>
    ),
  },
  {
    code: 'product-one-term',
    hint: (at) => (
      <>
        Regarde le produit <Part json={at} />
        {' '}: combien de termes a la dérivée d'un produit{' '}?
      </>
    ),
    label: (at) => (
      <>
        J'ai oublié un des deux termes de la dérivée du produit <Part json={at} />
      </>
    ),
    tip: () => (
      <>
        Chaque facteur est dérivé à son tour{' '}: {tex`(uv)' = u'v + uv'`}.
      </>
    ),
  },
  {
    code: 'quotient-sign',
    hint: (at) => (
      <>
        Regarde le numérateur de la dérivée de <Part json={at} />
        {' '}: dans quel ordre viennent ses termes{' '}?
      </>
    ),
    label: (at) => (
      <>
        J'ai inversé les termes du numérateur de la dérivée de <Part json={at} />
      </>
    ),
    tip: () => (
      <>
        Le terme où l'on dérive le numérateur vient en premier{' '}:{' '}
        {tex`\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}`}.
      </>
    ),
  },
  {
    code: 'quotient-no-square',
    hint: (at) => (
      <>
        Regarde le dénominateur de la dérivée de <Part json={at} />.
      </>
    ),
    label: (at) => (
      <>
        J'ai oublié le carré au dénominateur de la dérivée de <Part json={at} />
      </>
    ),
    tip: () => (
      <>
        Le dénominateur est élevé au carré{' '}:{' '}
        {tex`\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}`}.
      </>
    ),
  },
  {
    code: 'quotient-as-quotient',
    hint: (at) => (
      <>
        Regarde le quotient <Part json={at} />
        {' '}: comment dérive-t-on un quotient{' '}?
      </>
    ),
    label: (at) => (
      <>
        J'ai divisé la dérivée du numérateur de <Part json={at} /> par celle de son dénominateur
      </>
    ),
    tip: () => (
      <>
        La dérivée d'un quotient n'est pas le quotient des dérivées{' '}:{' '}
        {tex`\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}`}.
      </>
    ),
  },
  {
    code: 'power-exponent-kept',
    hint: (at) => (
      <>
        Regarde l'exposant dans la dérivée de <Part json={at} />.
      </>
    ),
    label: (at) => (
      <>
        J'ai gardé l'exposant de <Part json={at} /> au lieu de le diminuer de 1
      </>
    ),
    tip: () => (
      <>
        L'exposant descend en coefficient et diminue de 1{' '}: {tex`(x^n)' = n x^{n-1}`}.
      </>
    ),
  },
  {
    code: 'power-no-coefficient',
    hint: (at) => (
      <>
        Dans la dérivée de <Part json={at} />, où est passé l'exposant{' '}?
      </>
    ),
    label: (at) => (
      <>
        J'ai oublié de multiplier par l'exposant dans la dérivée de <Part json={at} />
      </>
    ),
    tip: () => (
      <>
        L'exposant descend en coefficient{' '}: {tex`(x^n)' = n x^{n-1}`}.
      </>
    ),
  },
  {
    code: 'trig-sign',
    hint: (at) => (
      <>
        Vérifie le signe de la dérivée de <Part json={at} />.
      </>
    ),
    label: (at) => (
      <>
        Je me suis trompé de signe en dérivant <Part json={at} />
      </>
    ),
    tip: () => (
      <>
        Seule la dérivée du cosinus a un signe moins{' '}: {tex`(\sin x)' = \cos x`} et{' '}
        {tex`(\cos x)' = -\sin x`}.
      </>
    ),
  },
  {
    code: 'constant-kept',
    hint: (at) => (
      <>
        Que vaut la dérivée de <Part json={at} />
        {' '}?
      </>
    ),
    label: (at) => (
      <>
        J'ai gardé la constante <Part json={at} />
      </>
    ),
    tip: () => <>Une constante ne varie pas{' '}: sa dérivée est nulle.</>,
  },
  {
    code: 'exponential-as-power',
    hint: (at, x) => (
      <>
        Dans <Part json={at} />, la variable est dans l'exposant{' '}: est-ce une puissance de{' '}
        {tex`${expr({ json: x })}`}
        {' '}?
      </>
    ),
    label: (at) => (
      <>
        J'ai dérivé l'exponentielle <Part json={at} /> comme une puissance
      </>
    ),
    tip: () => (
      <>
        Une exponentielle n'est pas une puissance de {tex`x`}
        {' '}: {tex`(e^x)' = e^x`} et {tex`(a^x)' = a^x \ln a`}.
      </>
    ),
  },
  {
    code: 'exponential-no-log',
    hint: (at) => (
      <>
        Regarde la base de <Part json={at} />
        {' '}: est-ce {tex`e`}
        {' '}?
      </>
    ),
    label: (at) => (
      <>
        J'ai dérivé <Part json={at} /> comme si sa base était {tex`e`}
      </>
    ),
    tip: () => (
      <>
        Une autre base que {tex`e`} donne un logarithme{' '}: {tex`(a^x)' = a^x \ln a`}.
      </>
    ),
  },
  {
    code: 'log-base-forgotten',
    hint: (at) => (
      <>
        Regarde la base du logarithme <Part json={at} />.
      </>
    ),
    label: (at) => (
      <>
        J'ai dérivé <Part json={at} /> comme le logarithme népérien
      </>
    ),
    tip: () => (
      <>
        Une autre base que {tex`e`} divise par son logarithme{' '}:{' '}
        {tex`(\log_a x)' = \frac{1}{x \ln a}`}.
      </>
    ),
  },
]

/**
 * The mistakes that differentiating `f` allows, each at the place of the student's answer if it comes from it,
 * else at the first place it could be made, so that the final question offers only those that make sense here.
 * Each answer is diagnosed once, as every mistake asks.
 */
function listMistakes(data: Data, first: Inputs): Mistake<Data, Inputs>[] {
  const { f, variable: x } = data
  const diagnoses = new WeakMap<Inputs, DerivativeMistake[]>()
  const diagnose = (inputs: Inputs) => {
    if (!diagnoses.has(inputs)) diagnoses.set(inputs, diagnoseDerivative(f, inputs.attempt, x))
    return diagnoses.get(inputs)!
  }
  const possible = listDerivativeMistakes(f, x)
  return MISTAKES.flatMap(({ code, hint, label, tip }) => {
    const place = (inputs: Inputs) => diagnose(inputs).find((m) => m.code === code)?.at
    const at = place(first) ?? possible.find((m) => m.code === code)?.at
    if (at === undefined) return []
    return [
      {
        when: (inputs: Inputs) => place(inputs) !== undefined,
        hint: () => hint(at, x),
        label: () => label(at),
        tip,
        scaffold: (props: ScaffoldProps<Data, Inputs>) => (
          <BreakDown
            f={at}
            variable={x}
            notation={props.data.notation}
            Again={props.Again}
            part={JSON.stringify(at) !== JSON.stringify(props.data.f.json)}
          />
        ),
      },
    ]
  })
}

/**
 * The student differentiates `f` with the rule at its top, then is asked the question again.
 * A composition, a product or a quotient is asked in one step, the rule written out with a box for each derivative it needs
 * (`ChainRule`, `ProductRule`, `QuotientRule`), so that the student practises the rule where the mistake is,
 * and goes down to a part only after getting its box wrong.
 * Otherwise (a sum, a constant factor, a function of the table), the parts the rule needs, one after the other,
 * each remediated in turn, then the rule, then `f` itself when it is only a `part` of the function.
 */
function BreakDown(props: {
  f: Json
  variable: string
  notation: Notation
  part?: boolean
  Again: ScaffoldProps<Data, Inputs>['Again']
}) {
  const found = createMemo(() => findDerivativeRule({ json: props.f }, props.variable), {
    name: 'derivative-rule',
  })
  const f = () => expr({ json: props.f })
  const parts = () => found().parts.filter((part) => part !== props.variable)
  return (
    <Switch
      fallback={
        <>
          <Show when={parts().length > 0}>
            <Coach>
              Dérivons d'abord {parts().length > 1 ? 'les parties' : 'la partie'} de{' '}
              <Part json={props.f} />.
            </Coach>
          </Show>
          <Parts parts={parts()} variable={props.variable} notation={props.notation}>
            <Coach>
              <Switch>
                <Match when={found().rule === 'sum'}>On additionne les dérivées des termes.</Match>
                <Match when={found().rule === 'constant-multiple'}>
                  Une constante en facteur reste en facteur{'\u00a0'}: {tex`(k\,u)' = k\,u'`}.
                </Match>
                <Match when={found().rule === 'quotient'}>
                  <Part json={props.f} /> est un quotient{'\u00a0'}:{' '}
                  {tex`\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}`}.
                </Match>
                <Match when={found().rule === 'chain'}>
                  <Part json={props.f} /> est une composée{'\u00a0'}:{' '}
                  {tex`\big(g(u)\big)' = g'(u) \cdot u'`}.
                </Match>
                <Match when={found().rule === 'table'}>
                  Retrouve la dérivée de <Part json={props.f} /> dans le tableau des dérivées
                  usuelles.
                </Match>
              </Switch>
            </Coach>
            <Show when={props.part} fallback={<props.Again />}>
              <Derivative f={f()} variable={props.variable} notation={props.notation}>
                <props.Again />
              </Derivative>
            </Show>
          </Parts>
        </>
      }
    >
      <Match when={found().rule === 'chain' && found().outer !== undefined}>
        <ChainRule f={f()} variable={props.variable} notation={props.notation}>
          <props.Again />
        </ChainRule>
      </Match>
      <Match when={found().rule === 'product'}>
        <ProductRule f={f()} variable={props.variable} notation={props.notation}>
          <props.Again />
        </ProductRule>
      </Match>
      <Match when={found().rule === 'quotient' && found().parts.length === 2}>
        <QuotientRule f={f()} variable={props.variable} notation={props.notation}>
          <props.Again />
        </QuotientRule>
      </Match>
    </Switch>
  )
}

/** The derivatives of `parts`, asked one after the other, then the children. */
function Parts(props: {
  parts: Json[]
  variable: string
  notation: Notation
  children: JSX.Element
}) {
  return (
    <Show when={props.parts[0]} fallback={props.children}>
      {(part) => (
        <Derivative f={expr({ json: part() })} variable={props.variable} notation={props.notation}>
          <Parts parts={props.parts.slice(1)} variable={props.variable} notation={props.notation}>
            {props.children}
          </Parts>
        </Derivative>
      )}
    </Show>
  )
}

/**
 * Asks for the derivative of a function, with respect to its variable: `variable`, or else its only unknown.
 * The answer must equal the derivative, however it is written.
 * After a wrong answer that a frequent mistake gives (the chain rule, the product or quotient rule,
 * a power, a sign, a constant kept…), a hint points at where it is made, and the question is asked again.
 * If the mistake comes back, the student applies the rule where it is made, in one step,
 * the rule written out with a box for each derivative it needs (see `BreakDown`), then answers again;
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
        <ctx.fields.attempt />
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.data.f.diff(ctx.data.variable).isEqual(ctx.inputs.attempt),
  feedback: remediation({
    answer: (data) => ({ attempt: data.f.diff(data.variable) }),
    mistakes: ({ data, inputs }) => listMistakes(data, inputs),
    ask: (props) => (
      <p>
        Tu avais d'abord trouvé {tex`${props.first.attempt}`}. D'où venait cette réponse{' '}?
      </p>
    ),
    scaffold: (props) => (
      <BreakDown
        f={props.data.f.json}
        variable={props.data.variable}
        notation={props.data.notation}
        Again={props.Again}
      />
    ),
  }),
  name: 'math/calculus/Derivative',
})
