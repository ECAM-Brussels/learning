import { Attempt, Coach } from '@learning/components'
import { createStep, integrateByTable, StepContext, tex, type Expression } from '@learning/core'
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
  'cyclic-parts': "Deux intégrations par parties, qui font réapparaître l'intégrale",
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

const Integral = (props: { f: Expression<'output'>; d?: string }) =>
  tex`\int ${props.f} \, \mathrm{d}${props.d ?? 'x'}`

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
    const found = await data.expr.findIntegrationTechnique()
    return found ? SKILLS[found.technique] : 'analysis/integrals'
  },
  schema: {
    data: {
      /** The function of `x` to integrate, in LaTeX. */
      expr: 'expr',
    },
    inputs: { technique: v.picklist(techniques) },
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
          Quelle technique permet de calculer <Integral f={ctx.data.expr} />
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
  grade: async (ctx) =>
    (await ctx.data.expr.findIntegrationTechnique())?.technique === ctx.inputs.technique,
  feedback: (ctx) => {
    const found = createMemo(() => ctx.data.expr.findIntegrationTechnique(), {
      name: 'integration-technique-found',
    })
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
                    Un changement de variable{' '}: {tex`${found().at}`} contient {tex`u = ${u()}`}{' '}
                    et, à un facteur près, sa dérivée.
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
                    Une substitution trigonométrique{' '}: avec {tex`x = ${x()}`}, la racine se
                    simplifie.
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
 * Asks for a change of variable in one step: `u`, then the integral written in `u` alone.
 * Any `u` that fits is right if it leads to the table, not only SymAPI's.
 * After a `u` that leaves `x`, or makes the integral no simpler, the coach says so;
 * after a wrong integral in `u`, the coach writes `du`.
 *
 * @example
 * <Substitution id="substitution" expr="x\cos(x^2)" />
 */
export const Substitution = createStep({
  skill: 'analysis/integrals/substitution',
  schema: {
    data: {
      /** The function of `x` to integrate, in LaTeX. */
      expr: 'expr',
    },
    inputs: { u: 'expr', integral: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>
        Choisis {tex`u`}, puis écris l'intégrale avec {tex`u`} seul{' '}:
      </p>
      <Attempt>
        {tex`u =`} {ctx.inputs.u}
        {tex`\qquad`} <Integral f={ctx.data.expr} /> {tex`= \int`} {ctx.inputs.integral}{' '}
        {tex`\,\mathrm{d}u`}
      </Attempt>
    </>
  ),
  grade: async (ctx) => {
    const inU = await ctx.data.expr.changeVariable(ctx.inputs.u)
    if (!inU) return false
    const { equal, simpler } = await allKeyed({
      equal: ctx.inputs.integral.isEqual(inU),
      simpler: inU.findIntegrationTechnique('u').then((found) => found?.technique === 'table'),
    })
    return equal && simpler
  },
  feedback: (ctx) => {
    const inU = createMemo(() => ctx.data.expr.changeVariable(ctx.inputs.u), {
      name: 'substitution-in-u',
    })
    const simpler = createMemo(
      async () => {
        const integral = inU()
        return integral
          ? (await integral.findIntegrationTechnique('u'))?.technique === 'table'
          : false
      },
      { name: 'substitution-simpler' },
    )
    return (
      <Switch>
        <Match when={!ctx.correct && !inU()}>
          <Coach>
            Avec {tex`u = ${ctx.inputs.u}`}, {tex`x`} ne disparaît pas de l'intégrale. Choisis une
            fonction dont la dérivée apparaît en facteur.
          </Coach>
          <ctx.Self />
        </Match>
        <Match when={!ctx.correct && !simpler() && inU()}>
          {(integral) => (
            <>
              <Coach>
                Avec {tex`u = ${ctx.inputs.u}`}, l'intégrale devient{' '}
                <Integral f={integral()} d="u" />, qui n'est pas plus simple. Choisis une fonction
                dont la dérivée apparaît en facteur.
              </Coach>
              <ctx.Self />
            </>
          )}
        </Match>
        <Match when={!ctx.correct}>
          <Coach>
            Avec {tex`u = ${ctx.inputs.u}`}, on a{' '}
            {tex`\mathrm{d}u = ${ctx.inputs.u.diff('x')} \, \mathrm{d}x`}
            {' '}: remplace {tex`\mathrm{d}x`} par {tex`\mathrm{d}u`} divisé par{' '}
            {tex`${ctx.inputs.u.diff('x')}`}, puis exprime le reste avec {tex`u`}.
          </Coach>
          <ctx.Self />
        </Match>
      </Switch>
    )
  },
})

/**
 * Asks for integration by parts in one step: `u`, then `v`, an antiderivative of the rest,
 * with the formula `\int u v' = uv - \int v u'` written out.
 * A `u` is right if it is SymAPI's, either factor in the cyclic case, or leaves an integral of the table.
 * After a wrong `v`, the student integrates the rest (`Antiderivative`), then answers again.
 *
 * @example
 * <IntegrationByParts id="parties" expr="x e^x" />
 */
export const IntegrationByParts = createStep({
  skill: 'analysis/integrals/parts',
  schema: {
    data: {
      /** The function of `x` to integrate, in LaTeX. */
      expr: 'expr',
    },
    inputs: { u: 'expr', v: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>
        Choisis {tex`u`}, puis {tex`v`}, une primitive de ce qui reste{' '}:
      </p>
      <Attempt>
        <Integral f={ctx.data.expr} /> {tex`= u v - \int v \, u' \, \mathrm{d}x`}
        {tex`\qquad u =`} {ctx.inputs.u} {tex`\qquad v =`} {ctx.inputs.v}
      </Attempt>
    </>
  ),
  grade: async (ctx) => {
    const verdict = await judgeParts(ctx.data.expr, ctx.inputs)
    return verdict === 'right'
  },
  feedback: (ctx) => {
    const verdict = createMemo(() => judgeParts(ctx.data.expr, ctx.inputs), {
      name: 'parts-verdict',
    })
    // Simplified once, so that the coach and the antiderivative asked show e^x for x e^x / x.
    const rest = createMemo(() => ctx.data.expr.divide(ctx.inputs.u).simplify().apply(), {
      name: 'parts-rest',
    })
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
          <Antiderivative expr={rest()}>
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
  { u, v }: { u: Expression<'output'>; v: Expression<'output'> },
) {
  const [parts, found] = await Promise.all([f.findPartsFactors(u), f.findIntegrationTechnique()])
  if (!parts) return 'rest-has-no-antiderivative'
  const ofSympy = found?.u ? await u.isEqual(found.u) : false
  const otherFactor =
    found?.technique === 'cyclic-parts' && found.dv ? await u.isEqual(found.dv) : false
  const left = await parts.v.multiply(parts.du).findIntegrationTechnique()
  const simpler = ofSympy || otherFactor || left?.technique === 'table'
  if (!simpler) return 'no-simpler'
  return (await v.diff('x').isEqual(f.divide(u))) ? 'right' : 'wrong-v'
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
  prompt: (ctx) => (
    <>
      <p>Décompose en fractions simples{' '}:</p>
      <Attempt>
        {tex`${ctx.data.expr} =`} {ctx.inputs.decomposition}
      </Attempt>
    </>
  ),
  grade: async (ctx) => {
    const { equal, decomposed } = await allKeyed({
      equal: ctx.inputs.decomposition.isEqual(ctx.data.expr),
      decomposed: ctx.inputs.decomposition.isPartialFractionDecomposition(),
    })
    return equal && decomposed
  },
  feedback: (ctx) => {
    const equal = createMemo(() => ctx.inputs.decomposition.isEqual(ctx.data.expr), {
      name: 'partial-fractions-equal',
    })
    return (
      <Switch>
        <Match when={!ctx.correct && !equal()}>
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
    data: {
      /** The function of `x`, in LaTeX. */
      expr: 'expr',
    },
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
    integrateByTable(ctx.inputs.rewritten) !== undefined &&
    (await ctx.inputs.rewritten.isEqual(ctx.data.expr)),
  feedback: (ctx) => (
    <Switch>
      <Match when={!ctx.correct && integrateByTable(ctx.inputs.rewritten) === undefined}>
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
 * The help for an integral that needs a technique: which one (`IntegrationTechnique`),
 * then the technique's step on the term that needs it, then the children, such as the question again.
 * The cyclic case and trigonometric substitutions get the coach's explanation.
 */
export function TechniqueScaffold(props: { f: Expression<'output'>; children: JSX.Element }) {
  const found = createMemo(() => props.f.findIntegrationTechnique(), {
    name: 'technique-scaffold-found',
  })
  return (
    <IntegrationTechnique expr={props.f}>
      <Show when={found()} fallback={props.children}>
        {(found) => (
          <Switch fallback={props.children}>
            <Match when={found().technique === 'substitution'}>
              <Substitution expr={found().at}>{props.children}</Substitution>
            </Match>
            <Match when={found().technique === 'parts'}>
              <IntegrationByParts expr={found().at}>{props.children}</IntegrationByParts>
            </Match>
            <Match when={found().technique === 'partial-fractions'}>
              <PartialFractions expr={found().at}>{props.children}</PartialFractions>
            </Match>
            <Match when={found().technique === 'trigonometric-identities'}>
              <TrigonometricRewrite expr={found().at}>{props.children}</TrigonometricRewrite>
            </Match>
          </Switch>
        )}
      </Show>
    </IntegrationTechnique>
  )
}
