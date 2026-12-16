import { Attempt, Coach, Figure, type FigurePoint } from '@learning/components'
import {
  createStep,
  expr,
  integrateByTable,
  isMathJsonFunction,
  StepContext,
  tex,
  withVariable,
  type Expression,
} from '@learning/core'
import type { SkillId } from '@learning/skills'
import type { JSX } from '@solidjs/web/jsx-runtime'
import { allKeyed } from 'es-toolkit'
import { createMemo, Match, Show, Switch, useContext } from 'solid-js'
import * as v from 'valibot'
import { Choices } from '../../MultipleChoice'
import { Antiderivative } from './Integrate'

/** The techniques, as `findIntegrationTechnique` names them, and as a student reads them. */
const TECHNIQUES = {
  table: 'La table et la linéarité',
  substitution: 'Un changement de variable',
  parts: 'Une intégration par parties',
  'cyclic-parts': 'Deux intégrations par parties (cas cyclique)',
  'partial-fractions': 'Une décomposition en fractions simples',
  'trigonometric-identities': 'Une formule de trigonométrie',
  'trigonometric-substitution': 'Une substitution trigonométrique',
} as const

export type Technique = keyof typeof TECHNIQUES

const techniques = Object.keys(TECHNIQUES) as Technique[]

const SKILLS: Record<Technique, SkillId> = {
  table: 'analysis/integrals/table',
  substitution: 'analysis/integrals/substitution',
  parts: 'analysis/integrals/parts',
  'cyclic-parts': 'analysis/integrals/parts/cyclic',
  'partial-fractions': 'analysis/integrals/partial-fractions',
  'trigonometric-identities': 'analysis/integrals/trigonometric-identities',
  'trigonometric-substitution': 'analysis/integrals/trigonometric-substitution',
}

type Json = Expression<'output'>['json']

const Integral = (props: { f: Expression<'output'>; d: string }) =>
  tex`\displaystyle \int ${props.f} \, \mathrm{d}${symbol(props.d)}`

/** The symbol `name` as an expression, so that a formula writes `theta` as θ. */
const symbol = (name: string) => expr({ json: name })

/** The variable a substitution brings in: `u`, or else the first of `t`, `v`, `w` that `f` doesn't hold already. */
const chooseNewVariable = (f: Expression<'output'>) =>
  ['u', 't', 'v', 'w'].find((name) => !f.unknowns().includes(name)) ?? 'u'

/** The angle of a trigonometric substitution: θ, or else φ or α when `f` holds θ already. */
const chooseAngle = (f: Expression<'output'>) =>
  ['theta', 'phi', 'alpha'].find((name) => !f.unknowns().includes(name)) ?? 'theta'

/**
 * Asks which technique computes an integral, among those of the course, as a multiple choice.
 * The right one is SymAPI's (`findIntegrationTechnique`), as taught; after a wrong choice,
 * the coach says which, and what in the function calls for it.
 *
 * @example
 * <IntegrationTechnique id="technique" expr="x e^x" />
 */
export const IntegrationTechnique = createStep({
  skill: async (data) => {
    const found = await data.expr.findIntegrationTechnique(data.variable)
    return found ? SKILLS[found.technique] : 'analysis/integrals'
  },
  schema: {
    data: withVariable(
      {
        /** The function to integrate, in LaTeX. */
        expr: 'expr',
      },
      'expr',
    ),
    inputs: { technique: v.picklist(techniques) },
  },
  compute: {
    asked: async ({ data }) => ({
      found: await data.expr.findIntegrationTechnique(data.variable, chooseAngle(data.expr)),
    }),
  },
  prompt: (ctx) => {
    const step = useContext(StepContext)
    const group = () => {
      const s = step?.()
      return `integration-technique:${s?.url}:${s?.sequenceId}:${s?.sequencePosition}:${s?.position}`
    }
    return (
      <>
        <p>
          Quelle technique permet de calculer <Integral f={ctx.data.expr} d={ctx.data.variable} />
          {' '}?
        </p>
        <Choices
          entries={Object.entries(TECHNIQUES)}
          single
          group={group()}
          field="technique"
          selection={ctx.state.current.technique ? [ctx.state.current.technique] : []}
          readOnly={ctx.state.readOnly}
          onChange={([technique]) => ctx.state.set('technique', technique as Technique)}
        />
      </>
    )
  },
  grade: (ctx) => ctx.computed.found?.technique === ctx.inputs.technique,
  feedback: (ctx) => {
    const found = () => ctx.computed.found
    return (
      <Show when={!ctx.correct && found()}>
        {(found) => (
          <Coach>
            <Switch>
              <Match when={found().technique === 'table'}>
                Les fonctions de la table suffisent, avec la linéarité.
              </Match>
              <Match when={found().technique === 'substitution' && found().u}>
                {(u) => (
                  <>
                    Un changement de variable{' '}: {tex`${found().at}`} contient{' '}
                    {tex`${symbol(chooseNewVariable(ctx.data.expr))} = ${u()}`} et, à un facteur
                    près, sa dérivée.
                  </>
                )}
              </Match>
              <Match when={found().technique === 'parts' && found().u}>
                {(u) => (
                  <>
                    Une intégration par parties{' '}: {tex`${found().at}`} est un produit, dont le
                    facteur {tex`u = ${u()}`} se simplifie en le dérivant.
                  </>
                )}
              </Match>
              <Match when={found().technique === 'cyclic-parts'}>
                Deux intégrations par parties{' '}: la seconde fait réapparaître l'intégrale de
                départ, qu'on isole.
              </Match>
              <Match when={found().technique === 'partial-fractions'}>
                Une décomposition en fractions simples{' '}: {tex`${found().at}`} est une fraction
                rationnelle dont le dénominateur se factorise.
              </Match>
              <Match when={found().technique === 'trigonometric-identities' && found().rewritten}>
                {(rewritten) => (
                  <>
                    Une formule de trigonométrie ramène {tex`${found().at}`} à la table{' '}:{' '}
                    {tex`${rewritten()}`}.
                  </>
                )}
              </Match>
              <Match when={found().technique === 'trigonometric-substitution' && found().x}>
                {(x) => (
                  <>
                    Une substitution trigonométrique{' '}: avec{' '}
                    {tex`${symbol(ctx.data.variable)} = ${x()}`}, la racine se simplifie.
                  </>
                )}
              </Match>
            </Switch>
          </Coach>
        )}
      </Show>
    )
  },
})

/**
 * `u` for a substitution or an integration by parts, as a multiple choice among parts of the function,
 * the help of `Substitution` and `IntegrationByParts`: SymAPI's `u` is right (`listUCandidates`).
 * The choice is saved as the expression, so that a regrade reads it whatever the order of the choices.
 */
export const ChooseU = createStep({
  schema: {
    data: withVariable(
      {
        /** The function to integrate, in LaTeX. */
        expr: 'expr',
        technique: v.picklist(['substitution', 'parts']),
      },
      'expr',
    ),
    inputs: { u: 'expr' },
  },
  compute: {
    asked: ({ data }) => data.expr.listCandidates(data.technique, data.variable),
  },
  prompt: (ctx) => {
    const step = useContext(StepContext)
    const group = () => {
      const s = step?.()
      return `choose-u:${s?.url}:${s?.sequenceId}:${s?.sequencePosition}:${s?.position}`
    }
    // A substitution's new variable, or the factor `u` of `\int u\,\mathrm{d}v`.
    const letter = () =>
      symbol(ctx.data.technique === 'substitution' ? chooseNewVariable(ctx.data.expr) : 'u')
    // In the same order on every visit, so that the right one isn't always first.
    const choices = () =>
      [ctx.computed.right, ...ctx.computed.others]
        .filter((u) => u !== null)
        .map((u) => [JSON.stringify(u.json), tex`${letter()} = ${u.asWritten()}`] as const)
        .toSorted(([a], [b]) => a.localeCompare(b))
    const selected = () => {
      const u = ctx.state.current.u
      if (u === undefined) return []
      return [typeof u === 'object' && 'json' in u ? JSON.stringify(u.json) : JSON.stringify(u)]
    }
    return (
      <>
        <p>
          Quel {tex`${letter()}`} choisir{'\u202f'}?
        </p>
        <Choices
          entries={choices()}
          single
          group={group()}
          field="u"
          selection={selected()}
          readOnly={ctx.state.readOnly}
          onChange={([u]) => ctx.state.set('u', { json: JSON.parse(u!) as Json })}
        />
      </>
    )
  },
  grade: (ctx) => ctx.computed.right?.isEqual(ctx.inputs.u) ?? false,
})

/**
 * What a change of variable `u` gives: the integral in `u` it leads to (`null` when `x` remains),
 * whether `integral` is it and leads to the table, and `du`, as a factor.
 */
async function judgeSubstitution(
  data: { expr: Expression<'output'>; variable: string },
  u: Expression<'output'>,
  integral: Expression<'output'>,
) {
  const inU = await data.expr.changeVariable({ [chooseNewVariable(data.expr)]: u }, data.variable)
  return {
    inU,
    ...(await allKeyed({
      equal: inU ? integral.isEqual(inU) : Promise.resolve(false),
      simpler: inU
        ? inU
            .findIntegrationTechnique(chooseNewVariable(data.expr))
            .then((found) => found?.technique === 'table')
        : Promise.resolve(false),
      du: u
        .diff(data.variable)
        .apply()
        .then((du) => du.asFactor()),
    })),
  }
}

/** What the coach says of a change of variable that isn't right: `x` left, no simpler, or a wrong integral in `u`. */
function SubstitutionCoach(props: {
  data: { expr: Expression<'output'>; variable: string }
  u: Expression<'output'>
  computed: Awaited<ReturnType<typeof judgeSubstitution>>
}) {
  const name = () => chooseNewVariable(props.data.expr)
  const u = () => symbol(name())
  const x = () => symbol(props.data.variable)
  return (
    <Switch>
      <Match when={!props.computed.inU}>
        <Coach>
          Avec {tex`${u()} = ${props.u}`}, {tex`${x()}`} ne disparaît pas de l'intégrale. Choisis
          une fonction dont la dérivée apparaît en facteur.
        </Coach>
      </Match>
      <Match when={!props.computed.simpler && props.computed.inU}>
        {(integral) => (
          <Coach>
            Avec {tex`${u()} = ${props.u}`}, l'intégrale devient{' '}
            <Integral f={integral()} d={name()} />, qui n'est pas plus simple. Choisis une fonction
            dont la dérivée apparaît en facteur.
          </Coach>
        )}
      </Match>
      <Match when={!props.computed.equal}>
        <Coach>
          Avec {tex`${u()} = ${props.u}`}, on a{' '}
          {tex`\mathrm{d}${u()} = ${props.computed.du} \, \mathrm{d}${x()}`}
          {'\u00a0'}: remplace {tex`\mathrm{d}${x()}`} par {tex`\mathrm{d}${u()}`} divisé par{' '}
          {tex`${props.computed.du}`}, puis exprime le reste avec {tex`${u()}`}.
        </Coach>
      </Match>
    </Switch>
  )
}

/**
 * The change of variable an integral calls for as a whole, as SymAPI finds it:
 * the new variable's name, `u` as a function of `x`, and the integrand in `u`;
 * `null` when it calls for another technique, or for a substitution in one term of a sum only.
 */
export async function findSubstitution(f: Expression<'output'>, x: string) {
  const found = await f.findIntegrationTechnique(x)
  if (found?.technique !== 'substitution' || !found.u || !(await found.at.isEqual(f))) return null
  const name = chooseNewVariable(f)
  const inU = await f.changeVariable({ [name]: found.u }, x)
  return inU && { name, u: found.u, inU }
}

/**
 * Asks for a change of variable in one step: `u`, then the integral written in `u` alone.
 * Any `u` that fits is right if it leads to the table, not only SymAPI's.
 * After a `u` that leaves `x`, or makes the integral no simpler, the coach says so;
 * after a wrong integral in `u`, the coach writes `du`.
 * Its help (« Aide ») asks `u` as a multiple choice.
 *
 * @example
 * <Substitution id="substitution" expr="x\cos(x^2)" />
 */
export const Substitution = createStep({
  skill: 'analysis/integrals/substitution',
  schema: {
    data: withVariable(
      {
        /** The function to integrate, in LaTeX. */
        expr: 'expr',
      },
      'expr',
    ),
    inputs: { u: 'expr', integral: 'expr' },
  },
  compute: {
    answered: async ({ data, inputs }) => judgeSubstitution(data, inputs.u, inputs.integral),
  },
  prompt: (ctx) => {
    const u = () => symbol(chooseNewVariable(ctx.data.expr))
    return (
      <>
        <p>
          Choisis {tex`${u()}`}, puis écris l'intégrale avec {tex`${u()}`} seul{' '}:
        </p>
        <Attempt>
          {tex`${u()} =`} {ctx.inputs.u}
          {tex`\qquad`} <Integral f={ctx.data.expr} d={ctx.data.variable} />{' '}
          {tex`\displaystyle = \int`} {ctx.inputs.integral} {tex`\,\mathrm{d}${u()}`}
        </Attempt>
      </>
    )
  },
  help: (ctx) => (
    <ChooseU expr={ctx.data.expr} variable={ctx.data.variable} technique="substitution" />
  ),
  grade: (ctx) => ctx.computed.equal && ctx.computed.simpler,
  feedback: (ctx) => (
    <Show when={!ctx.correct}>
      <SubstitutionCoach data={ctx.data} u={ctx.inputs.u} computed={ctx.computed} />
      <ctx.Self />
    </Show>
  ),
})

/**
 * Asks for a change of variable in a definite integral, in one step:
 * `u`, the integral in `u` alone, and its bounds, the values of `u` at those of `x`.
 * It coaches `u` and the integral as `Substitution` does, then the bounds.
 * Its help (« Aide ») asks `u` as a multiple choice.
 *
 * @example
 * <DefiniteSubstitution id="substitution-bornes" expr="x\cos(x^2)" low="0" high="\sqrt{\pi}" />
 */
export const DefiniteSubstitution = createStep({
  skill: 'analysis/integrals/substitution',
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
    inputs: { u: 'expr', integral: 'expr', low: 'expr', high: 'expr' },
  },
  compute: {
    answered: async ({ data, inputs }) => {
      const x = data.variable
      const [lowU, highU] = [inputs.u.subs({ [x]: data.low }), inputs.u.subs({ [x]: data.high })]
      return {
        lowU,
        highU,
        ...(await allKeyed({
          judged: judgeSubstitution(data, inputs.u, inputs.integral),
          bounds: Promise.all([inputs.low.isEqual(lowU), inputs.high.isEqual(highU)]).then(
            (right) => right.every(Boolean),
          ),
        })),
      }
    },
  },
  prompt: (ctx) => {
    const u = () => symbol(chooseNewVariable(ctx.data.expr))
    const x = () => symbol(ctx.data.variable)
    return (
      <>
        <p>
          Choisis {tex`${u()}`}, puis écris l'intégrale avec {tex`${u()}`} seul, et ses bornes
          {'\u00a0'}:
        </p>
        <Attempt>
          {tex`${u()} =`} {ctx.inputs.u}
          {tex`\qquad \displaystyle \int_{${ctx.data.low}}^{${ctx.data.high}} ${ctx.data.expr} \, \mathrm{d}${x()} = \int`}{' '}
          {ctx.inputs.integral} {tex`\,\mathrm{d}${u()}`}
          {tex`\qquad`} de {tex`${u()} =`} {ctx.inputs.low} à {tex`${u()} =`} {ctx.inputs.high}
        </Attempt>
      </>
    )
  },
  help: (ctx) => (
    <ChooseU expr={ctx.data.expr} variable={ctx.data.variable} technique="substitution" />
  ),
  grade: (ctx) => ctx.computed.judged.equal && ctx.computed.judged.simpler && ctx.computed.bounds,
  feedback: (ctx) => {
    const u = () => symbol(chooseNewVariable(ctx.data.expr))
    const x = () => symbol(ctx.data.variable)
    return (
      <Show when={!ctx.correct}>
        <Show
          when={ctx.computed.judged.equal && ctx.computed.judged.simpler}
          fallback={
            <SubstitutionCoach data={ctx.data} u={ctx.inputs.u} computed={ctx.computed.judged} />
          }
        >
          <Coach>
            Les bornes changent avec la variable{'\u00a0'}: pour {tex`${x()} = ${ctx.data.low}`},{' '}
            {tex`${u()} = ${ctx.computed.lowU.simplify()}`}, et pour{' '}
            {tex`${x()} = ${ctx.data.high}`}, {tex`${u()} = ${ctx.computed.highU.simplify()}`}.
          </Coach>
        </Show>
        <ctx.Self />
      </Show>
    )
  },
})

/**
 * Asks for integration by parts in one step: `u`, then `v`, an antiderivative of the rest,
 * with the formula `\int u v' = uv - \int v u'` written out.
 * A `u` is right if it is SymAPI's, either factor in the cyclic case, or leaves an integral of the table.
 * After a wrong `v`, the student integrates the rest (`Antiderivative`), then answers again.
 * Its help (« Aide ») asks `u` as a multiple choice among the factors.
 *
 * @example
 * <IntegrationByParts id="parties" expr="x e^x" />
 */
export const IntegrationByParts = createStep({
  skill: 'analysis/integrals/parts',
  schema: {
    data: withVariable(
      {
        /** The function to integrate, in LaTeX. */
        expr: 'expr',
      },
      'expr',
    ),
    inputs: { u: 'expr', v: 'expr' },
  },
  compute: {
    answered: ({ data, inputs }) =>
      allKeyed({
        verdict: judgeParts(data.expr, data.variable, inputs),
        // Simplified, so that the coach and the antiderivative asked show e^x for x e^x / x.
        rest: data.expr.divide(inputs.u).simplify().apply(),
      }),
  },
  prompt: (ctx) => (
    <>
      <p>
        Choisis {tex`u`}, puis {tex`v`}, une primitive de ce qui reste{' '}:
      </p>
      <Attempt>
        <Integral f={ctx.data.expr} d={ctx.data.variable} />{' '}
        {tex`\displaystyle = u v - \int v \, u' \, \mathrm{d}${symbol(ctx.data.variable)}`}
        {tex`\qquad u =`} {ctx.inputs.u} {tex`\qquad v =`} {ctx.inputs.v}
      </Attempt>
    </>
  ),
  help: (ctx) => <ChooseU expr={ctx.data.expr} variable={ctx.data.variable} technique="parts" />,
  grade: (ctx) => ctx.computed.verdict === 'right',
  feedback: (ctx) => {
    const verdict = () => ctx.computed.verdict
    const rest = () => ctx.computed.rest
    return (
      <Switch>
        <Match when={verdict() === 'rest-has-no-antiderivative'}>
          <Coach>
            Ce qui reste, {tex`${rest()}`}, n'a pas de primitive connue. Choisis {tex`u`} autrement.
          </Coach>
          <ctx.Self />
        </Match>
        <Match when={verdict() === 'no-simpler'}>
          <Coach>
            Avec {tex`u = ${ctx.inputs.u}`}, il reste à intégrer {tex`v u'`}, qui n'est pas plus
            simple. Prends pour {tex`u`} le facteur qui se simplifie en le dérivant.
          </Coach>
          <ctx.Self />
        </Match>
        <Match when={verdict() === 'wrong-v'}>
          <Coach>
            {tex`v`} est une primitive de ce qui reste, {tex`${rest()}`}.
          </Coach>
          <Antiderivative expr={rest()} variable={ctx.data.variable}>
            <ctx.Self />
          </Antiderivative>
        </Match>
      </Switch>
    )
  },
})

/** What is right or wrong in a choice of `u` and `v`, for integration by parts. */
async function judgeParts(
  f: Expression<'output'>,
  x: string,
  { u, v }: { u: Expression<'output'>; v: Expression<'output'> },
) {
  const [parts, found] = await Promise.all([
    f.findPartsFactors(u, x),
    f.findIntegrationTechnique(x),
  ])
  if (!parts) return 'rest-has-no-antiderivative'
  const ofSympy = found?.u ? await u.isEqual(found.u) : false
  const otherFactor =
    found?.technique === 'cyclic-parts' && found.dv ? await u.isEqual(found.dv) : false
  const left = await parts.v.multiply(parts.du).findIntegrationTechnique(x)
  const simpler = ofSympy || otherFactor || left?.technique === 'table'
  if (!simpler) return 'no-simpler'
  return (await v.diff(x).isEqual(f.divide(u))) ? 'right' : 'wrong-v'
}

/**
 * Asks to decompose a rational function into partial fractions, before integrating each.
 * After a decomposition that isn't equal to the function, or isn't one, the coach says so.
 *
 * @example
 * <PartialFractions id="fractions" expr="\frac{1}{x(x+1)}" />
 */
export const PartialFractions = createStep({
  skill: 'analysis/integrals/partial-fractions',
  schema: {
    data: {
      /** The rational function of `x`, in LaTeX. */
      expr: 'expr',
    },
    inputs: { decomposition: 'expr' },
  },
  compute: {
    answered: ({ data, inputs }) =>
      allKeyed({
        equal: inputs.decomposition.isEqual(data.expr),
        decomposed: inputs.decomposition.isPartialFractionDecomposition(),
      }),
  },
  prompt: (ctx) => (
    <>
      <p>Décompose en fractions simples{' '}:</p>
      <Attempt>
        {tex`${ctx.data.expr} =`} {ctx.inputs.decomposition}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.computed.equal && ctx.computed.decomposed,
  feedback: (ctx) => {
    return (
      <Switch>
        <Match when={!ctx.correct && !ctx.computed.equal}>
          <Coach>
            Ta décomposition ne vaut pas {tex`${ctx.data.expr}`}
            {' '}: remets-la au même dénominateur pour le vérifier.
          </Coach>
          <ctx.Self />
        </Match>
        <Match when={!ctx.correct}>
          <Coach>
            C'est la bonne fonction, mais pas une somme de fractions simples, chacune avec un
            facteur du dénominateur.
          </Coach>
          <ctx.Self />
        </Match>
      </Switch>
    )
  },
})

/**
 * Asks to rewrite a product or power of sines and cosines with a trigonometric formula,
 * as a function that the table and linearity integrate.
 *
 * @example
 * <TrigonometricRewrite id="formule" expr="\sin^2 x" />
 */
export const TrigonometricRewrite = createStep({
  skill: 'analysis/integrals/trigonometric-identities',
  schema: {
    data: withVariable(
      {
        /** The function, in LaTeX. */
        expr: 'expr',
      },
      'expr',
    ),
    inputs: { rewritten: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>
        Réécris la fonction avec une formule de trigonométrie, sans produit ni puissance de sinus ou
        de cosinus{' '}:
      </p>
      <Attempt>
        {tex`${ctx.data.expr} =`} {ctx.inputs.rewritten}
      </Attempt>
    </>
  ),
  grade: async (ctx) =>
    integrateByTable(ctx.inputs.rewritten, ctx.data.variable) !== undefined &&
    (await ctx.inputs.rewritten.isEqual(ctx.data.expr)),
  feedback: (ctx) => (
    <Switch>
      <Match
        when={
          !ctx.correct && integrateByTable(ctx.inputs.rewritten, ctx.data.variable) === undefined
        }
      >
        <Coach>
          Il reste un produit ou une puissance{' '}: utilise {tex`\sin^2 x = \frac{1 - \cos 2x}{2}`}
          , {tex`\cos^2 x = \frac{1 + \cos 2x}{2}`} ou {tex`\sin x \cos x = \frac{\sin 2x}{2}`}.
        </Coach>
        <ctx.Self />
      </Match>
      <Match when={!ctx.correct}>
        <Coach>Ta réécriture ne vaut pas {tex`${ctx.data.expr}`}.</Coach>
        <ctx.Self />
      </Match>
    </Switch>
  ),
})

/**
 * Asks to isolate the integral after two integrations by parts, which give `I = A + kI`:
 * the relation is SymAPI's (`findIntegrationTechnique`), the answer any antiderivative.
 *
 * @example
 * <CyclicParts id="cyclique" expr="e^x \sin x" />
 */
export const CyclicParts = createStep({
  skill: 'analysis/integrals/parts/cyclic',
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
  compute: {
    asked: async ({ data }) => ({ found: await data.expr.findIntegrationTechnique(data.variable) }),
  },
  prompt: (ctx) => {
    const found = () => ctx.computed.found
    return (
      <>
        <Show when={found()?.remainder && found()?.coefficient && found()}>
          {(found) => (
            <p>
              Deux intégrations par parties donnent, avec{' '}
              {tex`\displaystyle I = \int ${ctx.data.expr} \, \mathrm{d}${symbol(ctx.data.variable)}`}
              {'\u00a0'}:{' '}
              {tex`I = ${found().remainder} ${writeTerm(found().coefficient!).sign} ${writeTerm(found().coefficient!).factor} I`}
              . Isole {tex`I`}
              {'\u00a0'}:
            </p>
          )}
        </Show>
        <Attempt>
          {tex`I =`} {ctx.inputs.attempt} {tex`+ C`}
        </Attempt>
      </>
    )
  },
  grade: (ctx) => ctx.inputs.attempt.diff(ctx.data.variable).isEqual(ctx.data.expr),
  feedback: (ctx) => (
    <Show when={!ctx.correct}>
      <Coach>
        Rassemble les {tex`I`} dans le membre de gauche, {tex`(1 - k) I = A`}, puis divise par{' '}
        {tex`1 - k`}.
      </Coach>
      <ctx.Self />
    </Show>
  ),
})

/** The sign and size of `k`, to write `kI` after another term: `-` and nothing for -1, `-` and `\\frac{9}{4}` for -9/4. */
function writeTerm(k: Expression<'output'>) {
  const json = k.json
  const rational = isMathJsonFunction(json, 2, ['Rational']) ? json : undefined
  const [p, q] = rational ? [Number(rational[1]), rational[2]] : [Number(json), undefined]
  const size: Json = q === undefined ? Math.abs(p) : ['Rational', Math.abs(p), q]
  return { sign: p < 0 ? '-' : '+', factor: size === 1 ? '' : expr({ json: size }).asWritten() }
}

/** A trigonometric substitution `x = a f(θ)`, read from its MathJSON: `f` and `a`. */
function readTrigonometricSubstitution(json: Json) {
  const factors: Json[] =
    isMathJsonFunction(json) && json[0] === 'Multiply' ? json.slice(1) : [json]
  const fn = factors.find((f) => isMathJsonFunction(f, 1, ['Sin', 'Tan', 'Sec']))
  if (!isMathJsonFunction(fn)) return undefined
  const rest = factors.filter((f) => f !== fn)
  const a: Json = rest.length === 0 ? 1 : rest.length === 1 ? rest[0]! : ['Multiply', ...rest]
  return { fn: fn[0] as 'Sin' | 'Tan' | 'Sec', a }
}

/**
 * The right triangle that takes a trigonometric substitution back to `x`: its angle θ,
 * and sides `a`, `x` and the root, placed by the function, so that `\sin θ`, `\cos θ` or `\tan θ` read in it.
 */
export function SubstitutionTriangle(props: {
  substitution: Expression<'output'>
  variable: string
  angle: string
}) {
  const read = () => readTrigonometricSubstitution(props.substitution.json)
  // θ at B; CA is opposite it, BC adjacent, AB the hypotenuse.
  const A: FigurePoint = [0, 3]
  const B: FigurePoint = [4, 0]
  const C: FigurePoint = [0, 0]
  const sides = () => {
    const found = read()
    if (!found) return undefined
    const a = expr({ json: found.a }).asWritten()
    const square: Json = typeof found.a === 'number' ? found.a * found.a : ['Power', found.a, 2]
    const root = (json: Json) => expr({ json: ['Sqrt', json] }).asWritten()
    const x = props.variable
    switch (found.fn) {
      case 'Sin':
        return {
          opposite: tex`${symbol(x)}`,
          adjacent: tex`${root(['Subtract', square, ['Power', x, 2]])}`,
          hypotenuse: tex`${a}`,
        }
      case 'Tan':
        return {
          opposite: tex`${symbol(x)}`,
          adjacent: tex`${a}`,
          hypotenuse: tex`${root(['Add', square, ['Power', x, 2]])}`,
        }
      case 'Sec':
        return {
          opposite: tex`${root(['Subtract', ['Power', x, 2], square])}`,
          adjacent: tex`${a}`,
          hypotenuse: tex`${symbol(x)}`,
        }
    }
  }
  return (
    <Show when={sides()}>
      {(sides) => (
        <Figure
          fit={[A, B, C]}
          unit={50}
          padding={44}
          label="Triangle rectangle de la substitution"
        >
          <Figure.Polygon
            points={[A, B, C]}
            fill="#eff6ff"
            sides={[sides().hypotenuse, sides().adjacent, sides().opposite]}
          />
          <Figure.RightAngle at={C} towards={[A, B]} />
          <Figure.Angle at={B} between={[C, A]} label={tex`${symbol(props.angle)}`} />
        </Figure>
      )}
    </Show>
  )
}

/**
 * Asks for a trigonometric substitution in one step: `x` as a function of `θ`, then the integral in `θ`.
 * Any substitution that removes the root is right.
 * After one that leaves `x` or the root, the coach gives the three forms; after a wrong integral, `dx`.
 *
 * @example
 * <TrigonometricSubstitution id="substitution-trigo" expr="\sqrt{4 - x^2}" />
 */
export const TrigonometricSubstitution = createStep({
  skill: 'analysis/integrals/trigonometric-substitution',
  schema: {
    data: withVariable(
      {
        /** The function of `x` to integrate, with a root of `a^2 - x^2`, `a^2 + x^2` or `x^2 - a^2`, in LaTeX. */
        expr: 'expr',
      },
      'expr',
    ),
    inputs: { substitution: 'expr', integral: 'expr' },
  },
  compute: {
    answered: async ({ data, inputs }) => {
      const angle = chooseAngle(data.expr)
      const { inTheta, dx } = await allKeyed({
        inTheta: data.expr.substituteTrigonometric({ [data.variable]: inputs.substitution }, angle),
        dx: inputs.substitution
          .diff(angle)
          .apply()
          .then((dx) => dx.asFactor()),
      })
      return { inTheta, dx, equal: inTheta ? await inputs.integral.isEqual(inTheta) : false }
    },
  },
  prompt: (ctx) => {
    const x = () => symbol(ctx.data.variable)
    const angle = () => symbol(chooseAngle(ctx.data.expr))
    return (
      <>
        <p>
          Pose {tex`${x()}`} en fonction de {tex`${angle()}`}, puis écris l'intégrale en{' '}
          {tex`${angle()}`}
          {'\u00a0'}:
        </p>
        <Attempt>
          {tex`${x()} =`} {ctx.inputs.substitution}
          {tex`\qquad`} <Integral f={ctx.data.expr} d={ctx.data.variable} />{' '}
          {tex`\displaystyle = \int`} {ctx.inputs.integral} {tex`\,\mathrm{d}${angle()}`}
        </Attempt>
      </>
    )
  },
  grade: (ctx) => ctx.computed.equal,
  feedback: (ctx) => {
    const dx = () => ctx.computed.dx
    const x = () => symbol(ctx.data.variable)
    const angle = () => symbol(chooseAngle(ctx.data.expr))
    return (
      <Switch>
        <Match when={!ctx.correct && !ctx.computed.inTheta}>
          <Coach>
            Cette substitution ne fait pas disparaître la racine. Pose{' '}
            {tex`${x()} = a \sin ${angle()}`} pour {tex`a^2 - ${x()}^2`},{' '}
            {tex`${x()} = a \tan ${angle()}`} pour {tex`a^2 + ${x()}^2`} et{' '}
            {tex`${x()} = \frac{a}{\cos ${angle()}}`} pour {tex`${x()}^2 - a^2`}.
          </Coach>
          <ctx.Self />
        </Match>
        <Match when={!ctx.correct}>
          <Coach>
            Avec {tex`${x()} = ${ctx.inputs.substitution}`},{' '}
            {tex`\mathrm{d}${x()} = ${dx()} \, \mathrm{d}${angle()}`}
            {'\u00a0'}: remplace aussi {tex`${x()}`} sous la racine, et simplifie avec{' '}
            {tex`\cos^2 ${angle()} + \sin^2 ${angle()} = 1`}.
          </Coach>
          <ctx.Self />
        </Match>
      </Switch>
    )
  },
})

/**
 * The help for an integral that needs a technique: which one (`IntegrationTechnique`),
 * then the technique's step on the term that needs it, then the children, such as the question again.
 */
export function TechniqueScaffold(props: {
  f: Expression<'output'>
  variable: string
  children: JSX.Element
}) {
  const angle = () => chooseAngle(props.f)
  const found = createMemo(() => props.f.findIntegrationTechnique(props.variable, angle()), {
    name: 'technique-scaffold-found',
  })
  return (
    <IntegrationTechnique expr={props.f} variable={props.variable}>
      <Show when={found()} fallback={props.children}>
        {(found) => (
          <Switch fallback={props.children}>
            <Match when={found().technique === 'substitution'}>
              <Substitution expr={found().at} variable={props.variable}>
                {props.children}
              </Substitution>
            </Match>
            <Match when={found().technique === 'parts'}>
              <IntegrationByParts expr={found().at} variable={props.variable}>
                {props.children}
              </IntegrationByParts>
            </Match>
            <Match when={found().technique === 'partial-fractions'}>
              <PartialFractions expr={found().at}>{props.children}</PartialFractions>
            </Match>
            <Match when={found().technique === 'trigonometric-identities'}>
              <TrigonometricRewrite expr={found().at} variable={props.variable}>
                {props.children}
              </TrigonometricRewrite>
            </Match>
            <Match when={found().technique === 'cyclic-parts'}>
              <IntegrationByParts expr={found().at} variable={props.variable}>
                <Coach>
                  Il reste une intégrale du même type{'\u00a0'}: intègre-la encore par parties, en
                  dérivant le même type de facteur.
                </Coach>
                <CyclicParts expr={found().at} variable={props.variable}>
                  {props.children}
                </CyclicParts>
              </IntegrationByParts>
            </Match>
            <Match when={found().technique === 'trigonometric-substitution' && found().x}>
              {(x) => (
                <TrigonometricSubstitution expr={found().at} variable={props.variable}>
                  <Coach>
                    Intègre en {tex`${symbol(angle())}`}, puis reviens à{' '}
                    {tex`${symbol(props.variable)}`} avec {tex`${symbol(props.variable)} = ${x()}`}{' '}
                    et ce triangle{'\u00a0'}:
                  </Coach>
                  <SubstitutionTriangle
                    substitution={x()}
                    variable={props.variable}
                    angle={angle()}
                  />
                  {props.children}
                </TrigonometricSubstitution>
              )}
            </Match>
          </Switch>
        )}
      </Show>
    </IntegrationTechnique>
  )
}
