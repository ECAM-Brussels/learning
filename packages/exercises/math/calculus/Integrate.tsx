import { Attempt, Coach } from '@learning/components'
import {
  createStep,
  diagnoseAntiderivative,
  expr,
  findDerivativeRule,
  findLinearInside,
  integrateByTable,
  listAntiderivativeMistakes,
  tex,
  withVariable,
  type AntiderivativeMistake,
  type AntiderivativeMistakeCode,
  type Expression,
} from '@learning/core'
import type { JSX } from '@solidjs/web/jsx-runtime'
import { allKeyed } from 'es-toolkit'
import { createMemo, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { remediation, type Mistake, type ScaffoldProps } from '../../remediation'
import { Derivative } from './Derivative'
import { DefiniteSubstitution, findSubstitution, TechniqueScaffold } from './IntegrationTechniques'

type Json = AntiderivativeMistake['at']
type Data = { expr: Expression<'output'>; variable: string }
type Inputs = { attempt: Expression<'output'> }

const Part = (props: { json: Json }) => tex`${expr({ json: props.json }).asWritten()}`

/** Whether `attempt` holds a constant of integration, such as `+ C`: a symbol left once the antiderivative in `x` is taken away. */
const hasConstant = (f: Expression<'output'>, attempt: Expression<'output'>, x: string) =>
  attempt
    .subtract(f.integrate(x))
    .simplify()
    .apply()
    .then((e) => e.hasSymbol())

/**
 * What the coach says of each mistake, made at `at`, from the most frequent:
 * `hint` points at it without naming it, in the function's variable `x`,
 * `label` is how the student would say they made it, `tip` the rule.
 * `coefficient` says by how much, `factor`.
 */
const MISTAKES: {
  code: AntiderivativeMistakeCode
  hint: (at: Json, x: string, factor?: number) => JSX.Element
  label: (at: Json) => JSX.Element
  tip: () => JSX.Element
}[] = [
  {
    code: 'inner-not-divided',
    hint: (at) => (
      <>
        Dérive ta primitive de <Part json={at} />
        {' '}: que donne l'intérieur{' '}?
      </>
    ),
    label: (at) => (
      <>
        J'ai oublié de diviser par la dérivée de l'intérieur de <Part json={at} />
      </>
    ),
    tip: () => (
      <>
        On divise par la dérivée de l'intérieur{' '}:{' '}
        {tex`\displaystyle \int g(ax+b)\,\mathrm dx = \frac{1}{a}G(ax+b) + C`}.
      </>
    ),
  },
  {
    code: 'inner-multiplied',
    hint: (at) => (
      <>
        Dérive ta primitive de <Part json={at} />
        {' '}: que donne l'intérieur{' '}?
      </>
    ),
    label: (at) => (
      <>
        J'ai multiplié par la dérivée de l'intérieur de <Part json={at} /> au lieu de diviser
      </>
    ),
    tip: () => (
      <>
        Dériver multiplie par la dérivée de l'intérieur, intégrer divise par elle{' '}:{' '}
        {tex`\displaystyle \int g(ax+b)\,\mathrm dx = \frac{1}{a}G(ax+b) + C`}.
      </>
    ),
  },
  {
    code: 'power-not-divided',
    hint: (at) => (
      <>
        Dérive ta primitive de <Part json={at} />
        {' '}: retrouves-tu <Part json={at} />
        {' '}?
      </>
    ),
    label: (at) => (
      <>
        J'ai augmenté l'exposant de <Part json={at} /> sans diviser par le nouvel exposant
      </>
    ),
    tip: () => (
      <>
        On divise par le nouvel exposant{' '}:{' '}
        {tex`\displaystyle \int x^n\,\mathrm dx = \frac{x^{n+1}}{n+1} + C`}.
      </>
    ),
  },
  {
    code: 'differentiated',
    hint: (at) => (
      <>
        On cherche une fonction dont la dérivée est <Part json={at} />
        {' '}: dérive ta réponse pour le vérifier.
      </>
    ),
    label: () => <>J'ai dérivé au lieu d'intégrer</>,
    tip: () => (
      <>
        Une primitive {tex`F`} de {tex`f`} vérifie {tex`F' = f`}
        {' '}: on remonte la dérivée.
      </>
    ),
  },
  {
    code: 'trig-sign',
    hint: (at) => (
      <>
        Vérifie le signe de ta primitive de <Part json={at} /> en la dérivant.
      </>
    ),
    label: (at) => (
      <>
        Je me suis trompé de signe en intégrant <Part json={at} />
      </>
    ),
    tip: () => (
      <>
        Comme {tex`(\cos x)' = -\sin x`}, {tex`\displaystyle \int \sin x\,\mathrm dx = -\cos x + C`}{' '}
        et {tex`\displaystyle \int \cos x\,\mathrm dx = \sin x + C`}.
      </>
    ),
  },
  {
    code: 'constant-kept',
    hint: (at) => (
      <>
        Quelle fonction a pour dérivée <Part json={at} />
        {' '}?
      </>
    ),
    label: (at) => (
      <>
        J'ai gardé la constante <Part json={at} /> au lieu de l'intégrer
      </>
    ),
    tip: () => <>Une constante s'intègre en {tex`\displaystyle \int k\,\mathrm dx = kx + C`}.</>,
  },
  {
    code: 'reciprocal-power-as-log',
    hint: (at, x) => (
      <>
        Écris <Part json={at} /> comme une puissance de {tex`${expr({ json: x })}`}.
      </>
    ),
    label: (at) => (
      <>
        J'ai intégré <Part json={at} /> avec un logarithme
      </>
    ),
    tip: () => (
      <>
        Seul {tex`\frac{1}{x}`} donne un logarithme{' '}: {tex`\frac{1}{x^n} = x^{-n}`} s'intègre
        comme une puissance.
      </>
    ),
  },
  {
    code: 'log-of-denominator',
    hint: (at) => (
      <>
        Dérive le logarithme que tu as écrit pour <Part json={at} />
        {' '}: retrouves-tu <Part json={at} />
        {' '}?
      </>
    ),
    label: (at) => (
      <>
        J'ai pris le logarithme du dénominateur de <Part json={at} />
      </>
    ),
    tip: () => (
      <>
        {tex`\displaystyle \int \frac{u'}{u}\,\mathrm dx = \ln|u| + C`} demande la dérivée du
        dénominateur au numérateur.
      </>
    ),
  },
  {
    code: 'product-as-product',
    hint: (at) => (
      <>
        <Part json={at} /> est un produit{' '}: dérive ta réponse pour la vérifier.
      </>
    ),
    label: (at) => (
      <>
        J'ai intégré le produit <Part json={at} /> facteur par facteur
      </>
    ),
    tip: () => (
      <>
        La primitive d'un produit n'est pas le produit des primitives{' '}: la dérivée d'un produit
        a deux termes.
      </>
    ),
  },
  {
    code: 'quotient-as-quotient',
    hint: (at) => (
      <>
        <Part json={at} /> est un quotient{' '}: dérive ta réponse pour la vérifier.
      </>
    ),
    label: (at) => (
      <>
        J'ai divisé les primitives du numérateur et du dénominateur de <Part json={at} />
      </>
    ),
    tip: () => <>La primitive d'un quotient n'est pas le quotient des primitives.</>,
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
        J'ai intégré l'exponentielle <Part json={at} /> comme une puissance
      </>
    ),
    tip: () => (
      <>
        {tex`\displaystyle \int e^x\,\mathrm dx = e^x + C`} et{' '}
        {tex`\displaystyle \int a^x\,\mathrm dx = \frac{a^x}{\ln a} + C`}.
      </>
    ),
  },
  {
    code: 'exponential-no-log',
    hint: (at) => (
      <>
        Dérive ta primitive de <Part json={at} />
        {' '}: que donne sa base{' '}?
      </>
    ),
    label: (at) => (
      <>
        J'ai intégré <Part json={at} /> comme si sa base était {tex`e`}
      </>
    ),
    tip: () => <>{tex`\displaystyle \int a^x\,\mathrm dx = \frac{a^x}{\ln a} + C`}.</>,
  },
  {
    code: 'coefficient',
    hint: (_, __, factor) => (
      <>
        Dérive ta réponse{' '}: tu obtiens {tex`${factor ?? ''}`} fois la fonction à intégrer.
      </>
    ),
    label: () => <>Je me suis trompé d'un facteur constant</>,
    tip: () => (
      <>Vérifie une primitive en la dérivant{' '}: on doit retrouver la fonction exactement.</>
    ),
  },
]

/**
 * The mistakes that integrating `f` allows, each at the place of the student's answer if it comes from it,
 * else at the first place it could be made; `coefficient` can always be.
 */
function listMistakes(data: Data, first: Inputs): Mistake<Data, Inputs>[] {
  const { expr: f, variable: x } = data
  const diagnoses = new WeakMap<Inputs, AntiderivativeMistake[]>()
  const diagnose = (inputs: Inputs) => {
    if (!diagnoses.has(inputs)) diagnoses.set(inputs, diagnoseAntiderivative(f, inputs.attempt, x))
    return diagnoses.get(inputs)!
  }
  const possible = [...listAntiderivativeMistakes(f, x), { code: 'coefficient', at: f.json }]
  const constant: Mistake<Data, Inputs> = {
    when: async ({ attempt }) =>
      (await attempt.diff(x).isEqual(f)) && !(await hasConstant(f, attempt, x)),
    tell: "Est-ce l'unique primitive ? Ajoute une constante d'intégration.",
  }
  return [
    constant,
    ...MISTAKES.flatMap(({ code, hint, label, tip }) => {
      const find = (inputs: Inputs) => diagnose(inputs).find((m) => m.code === code)
      const found = find(first)
      const at = found?.at ?? possible.find((m) => m.code === code)?.at
      if (at === undefined) return []
      return [
        {
          when: (inputs: Inputs) => find(inputs) !== undefined,
          hint: () => hint(at, x, found?.factor),
          label: () => label(at),
          tip,
          scaffold: (props: ScaffoldProps<Data, Inputs>) => (
            <Switch fallback={<CheckByDifferentiating {...props} />}>
              <Match
                when={
                  (code === 'inner-not-divided' || code === 'inner-multiplied') &&
                  findLinearInside({ json: at }, x)
                }
              >
                <LinearInside f={expr({ json: at })} variable={x}>
                  <props.Again />
                </LinearInside>
              </Match>
            </Switch>
          ),
        },
      ]
    }),
  ]
}

/**
 * The student differentiates their answer, compares it with the function, then answers again;
 * for an integral that needs a technique, the student chooses it and applies it instead (`TechniqueScaffold`).
 */
function CheckByDifferentiating(props: ScaffoldProps<Data, Inputs>) {
  return (
    <Show
      when={integrateByTable(props.data.expr, props.data.variable) !== undefined}
      fallback={
        <TechniqueScaffold f={props.data.expr} variable={props.data.variable}>
          <Coach>Termine le calcul.</Coach>
          <props.Again />
        </TechniqueScaffold>
      }
    >
      <Differentiate {...props} />
    </Show>
  )
}

function Differentiate(props: ScaffoldProps<Data, Inputs>) {
  return (
    <>
      <Coach>Vérifions ta réponse en la dérivant.</Coach>
      <Derivative f={props.inputs.attempt} variable={props.data.variable}>
        <Coach>Compare avec {tex`${props.data.expr}`}, la fonction à intégrer.</Coach>
        <props.Again />
      </Derivative>
    </>
  )
}

/**
 * The scaffold when no frequent mistake gives the answer:
 * the terms of a sum integrated one after the other, each with its own help, then the question again;
 * otherwise, the answer checked by differentiating it.
 */
function BreakDown(props: ScaffoldProps<Data, Inputs>) {
  const terms = () => {
    const json = props.data.expr.json
    const x = props.data.variable
    const found = findDerivativeRule({ json }, x)
    return found.rule === 'sum' && integrateByTable({ json }, x) !== undefined ? found.parts : []
  }
  return (
    <Show when={terms().length > 1} fallback={<CheckByDifferentiating {...props} />}>
      <Coach>Intégrons chaque terme.</Coach>
      <Terms terms={terms()} variable={props.data.variable}>
        <Coach>On additionne leurs primitives, avec une seule constante.</Coach>
        <props.Again />
      </Terms>
    </Show>
  )
}

/** The antiderivatives of `terms`, asked one after the other, then the children. */
function Terms(props: { terms: Json[]; variable: string; children: JSX.Element }) {
  return (
    <Show when={props.terms[0]} fallback={props.children}>
      {(term) => (
        <Antiderivative expr={expr({ json: term() })} variable={props.variable}>
          <Terms terms={props.terms.slice(1)} variable={props.variable}>
            {props.children}
          </Terms>
        </Antiderivative>
      )}
    </Show>
  )
}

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
        {ctx.inputs.attempt}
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
  feedback: remediation({
    answer: (data) => ({ attempt: data.expr.integrate(data.variable).add('C') }),
    mistakes: ({ data, inputs }) => listMistakes(data, inputs),
    ask: (props) => (
      <p>
        Tu avais d'abord trouvé {tex`${props.first.attempt}`}. D'où venait cette réponse{' '}?
      </p>
    ),
    scaffold: (props) => <BreakDown {...props} />,
  }),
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
  compute: {
    answered: async ({ data, inputs }) => {
      const box = await findFactorBox(data.slope, inputs)
      // The other box, which holds the antiderivative of the outside.
      const G = box === 'factor' ? inputs.primitive : inputs.factor
      return {
        box,
        right: box ? await G.diff(data.variable).isEqual(data.f.multiply(data.slope)) : false,
      }
    },
  },
  prompt: (ctx) => (
    <>
      <p>
        L'intérieur de {tex`${ctx.data.f}`} est {tex`${ctx.data.inside}`}. Complète une primitive
        {' '}: un facteur, puis une primitive de l'extérieur calculée en {tex`${ctx.data.inside}`}.
      </p>
      <Attempt>
        {tex`\displaystyle \int ${ctx.data.f} \, \mathrm{d}${expr({ json: ctx.data.variable })} =`}{' '}
        {ctx.inputs.factor} {tex`\cdot`} {ctx.inputs.primitive} {tex`+ C`}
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

/** The change of variable of `substitution` as `u = x^2`, and the values of `u` at the bounds of `x`, as formulas for the coach. */
function SubstitutionBounds(props: {
  substitution: ReturnType<typeof findSubstitution>
  data: { low: Expression<'output'>; high: Expression<'output'>; variable: string }
  children: (bounds: Record<'name' | 'u' | 'low' | 'high', JSX.Element>) => JSX.Element
}) {
  const found = createMemo(() => props.substitution, { name: 'substitution-bounds' })
  return (
    <Show when={found()}>
      {(found) => {
        const at = (bound: Expression<'output'>) =>
          found()
            .u.subs({ [props.data.variable]: bound })
            .simplify()
        return props.children({
          name: tex`${expr({ json: found().name })}`,
          u: tex`${expr({ json: found().name })} = ${found().u}`,
          low: tex`${at(props.data.low)}`,
          high: tex`${at(props.data.high)}`,
        })
      }}
    </Show>
  )
}

/** The value of an antiderivative of `f` at `at`, with the constant sympy chooses. */
const primitiveAt = (f: Expression<'output'>, x: string, at: Expression<'output'>) =>
  expr({ json: ['Subs', ['Integrate', f.json, x], x, at.json] })

/**
 * Asks for a definite integral.
 * Its evaluation slips are recognised from the number, and the coach says so at once:
 * the bounds swapped, `F(a)` forgotten, or added rather than subtracted.
 * So are those of a change of variable: the bounds of `x` kept in `u`, or those of `u` back in `x`.
 * After any other wrong answer, an integral that calls for a change of variable
 * is written in `u` with its bounds (`DefiniteSubstitution`), unless `bounds="keep"`;
 * otherwise the student finds the antiderivatives (`Antiderivative`, with its own help).
 * Then the question is asked again.
 *
 * @example
 * <Integrate id="integrale" expr="3x^2 + 2x" low="0" high="2" />
 * <Integrate id="substitution" expr="x\cos(x^2)" low="0" high="\sqrt{\pi}" bounds="keep" />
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
        /**
         * How the help computes an integral that calls for a change of variable:
         * `'change'`, in `u` with its own bounds, or `'keep'`, with an antiderivative in `x` and the bounds of `x`.
         */
        bounds: v.optional(v.picklist(['change', 'keep']), 'change'),
      },
      'expr',
    ),
    inputs: { attempt: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>
        Calcule l'<strong>intégrale définie</strong> suivante{' '}:
      </p>
      <Attempt>
        {tex.display`\int_{${ctx.data.low}}^{${ctx.data.high}} ${ctx.data.expr} \, \mathrm{d}${expr({ json: ctx.data.variable })} =`}{' '}
        {ctx.inputs.attempt}
      </Attempt>
    </>
  ),
  grade: (ctx) =>
    ctx.inputs.attempt.isEqual(
      ctx.data.expr.integrate(ctx.data.variable, ctx.data.low, ctx.data.high),
    ),
  feedback: remediation({
    answer: (data) => ({ attempt: data.expr.integrate(data.variable, data.low, data.high) }),
    mistakes: ({ data }) => {
      const x = data.variable
      const substitution = findSubstitution(data.expr, x)
      const [Fb, Fa] = [
        primitiveAt(data.expr, data.variable, data.high),
        primitiveAt(data.expr, data.variable, data.low),
      ]
      return [
        {
          when: ({ attempt }) => attempt.isEqual(Fa.subtract(Fb)),
          tell: 'Les bornes sont inversées : on calcule F(b) − F(a), b étant la borne du haut.',
        },
        {
          when: async ({ attempt }) => !(await Fa.isEqual(0)) && (await attempt.isEqual(Fb)),
          tell: 'Tu as oublié de soustraire F(a), la primitive en la borne du bas.',
        },
        {
          when: async ({ attempt }) =>
            !(await Fa.isEqual(0)) && (await attempt.isEqual(Fb.add(Fa))),
          tell: "On soustrait F(a), on ne l'additionne pas : F(b) − F(a).",
        },
        {
          when: async ({ attempt }) => {
            const found = await substitution
            return !!found && attempt.isEqual(found.inU.integrate(found.name, data.low, data.high))
          },
          tell: () => (
            <SubstitutionBounds substitution={substitution} data={data}>
              {(bounds) => (
                <>
                  Avec {bounds.u}, les bornes changent aussi{' '}: {bounds.name} va de {bounds.low}{' '}
                  à {bounds.high}.
                </>
              )}
            </SubstitutionBounds>
          ),
        },
        {
          when: async ({ attempt }) => {
            const found = await substitution
            if (!found) return false
            const at = (bound: Expression<'output'>) => found.u.subs({ [x]: bound })
            return attempt.isEqual(data.expr.integrate(x, at(data.low), at(data.high)))
          },
          tell: () => (
            <SubstitutionBounds substitution={substitution} data={data}>
              {(bounds) => (
                <>
                  Revenu à {tex`${expr({ json: x })}`}, reprends ses bornes, {tex`${data.low}`} et{' '}
                  {tex`${data.high}`}
                  {' '}: {bounds.low} et {bounds.high} sont celles de {bounds.name}.
                </>
              )}
            </SubstitutionBounds>
          ),
        },
      ]
    },
    scaffold: (props) => {
      const substitution = createMemo(
        () =>
          props.data.bounds === 'change'
            ? findSubstitution(props.data.expr, props.data.variable)
            : null,
        { name: 'integrate-substitution' },
      )
      return (
        <Show
          when={substitution()}
          fallback={
            <Antiderivative expr={props.data.expr} variable={props.data.variable}>
              <Coach>
                Calcule maintenant {tex`F(${props.data.high}) - F(${props.data.low})`} avec une de
                ces primitives.
              </Coach>
              <props.Again />
            </Antiderivative>
          }
        >
          <DefiniteSubstitution
            expr={props.data.expr}
            low={props.data.low}
            high={props.data.high}
            variable={props.data.variable}
          >
            <Coach>Calcule maintenant cette intégrale, avec ses nouvelles bornes.</Coach>
            <props.Again />
          </DefiniteSubstitution>
        </Show>
      )
    },
  }),
})
