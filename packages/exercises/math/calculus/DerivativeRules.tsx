import { Attempt, Coach } from '@learning/components'
import {
  createStep,
  expr,
  findDerivativeRule,
  tex,
  withVariable,
  type Expression,
  type FeedbackProps,
} from '@learning/core'
import { allKeyed } from 'es-toolkit'
import { Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { Derivative } from './Derivative.step.tsx'

// The rules of differentiation, each asked in one step, the shape of the rule written out with a box for each derivative it needs:
// the student who knows the parts' derivatives practises the rule itself, and goes down to a part only after getting it wrong.

/** How a derivative is written: `'prime'`, `(x^3 - 2x)'`, by default, or `'leibniz'`, `\frac{d}{dx}(x^3 - 2x)`. */
export const notation = v.optional(v.picklist(['prime', 'leibniz']), 'prime')

export type Notation = v.InferOutput<typeof notation>

/** The derivative of `f` with respect to `variable`, as `notation` writes it, before what the student fills in. */
export const DerivativeOf = (props: {
  f: Expression<'output'>
  variable: string
  notation: Notation
}) => (
  <Show when={props.notation === 'leibniz'} fallback={tex`\left(${props.f}\right)' =`}>
    {tex`\frac{\mathrm d}{\mathrm d ${expr({ json: props.variable })}}\left(${props.f}\right) =`}
  </Show>
)

/** The data of a rule's step: the function, its variable and the notation, then, filled in once, what the rule reads in it. */
function ruleData(rule: 'chain' | 'product' | 'quotient', example: string) {
  return v.pipe(
    withVariable(
      {
        /** The function to differentiate, in LaTeX. */
        f: 'expr',
        notation,
      },
      'f',
    ),
    v.rawTransform(({ dataset: { value }, addIssue, NEVER }) => {
      const found = findDerivativeRule(value.f, value.variable)
      const [u, w] = found.parts
      if (found.rule !== rule || u === undefined || (rule === 'chain') !== (w === undefined)) {
        addIssue({ message: `The ${rule} rule needs a function such as ${example}` })
        return NEVER
      }
      const json = (j: typeof u | undefined) => (j === undefined ? undefined : expr({ json: j }))
      return {
        ...value,
        u: expr({ json: u }),
        v: json(w),
        outside: json(found.outer),
        constant: json(found.constant),
      }
    }),
  )
}

/** The data of `ChainRule`: the composition, its inside `u` and its outside `outer`, a function of its variable, such that `f = outer(u)`. */
export const ChainRuleData = v.pipe(
  ruleData('chain', '\\sin(3x)'),
  v.check((data) => data.outside !== undefined, 'The chain rule needs a composition of one inside'),
)

/**
 * Which box holds the derivative of the inside `u`: `inner`, as asked, `outer`, the factors swapped, or neither.
 */
async function findInnerBox(
  u: Expression<'output'>,
  x: string,
  inputs: { outer: Expression<'output'>; inner: Expression<'output'> },
) {
  const du = u.diff(x)
  const { inner, outer } = await allKeyed({
    inner: inputs.inner.isEqual(du),
    outer: inputs.outer.isEqual(du),
  })
  if (inner) return 'inner'
  return outer ? 'outer' : undefined
}

/**
 * Asks for the derivative of a composition in one step, as two factors written apart:
 * the derivative of the outside at the inside, `\cos(3x)`, times that of the inside, `3`,
 * so that multiplying by the derivative of the inside becomes part of differentiating a composition.
 * The factors may come in either order: the box that holds the derivative of the inside is the inside's.
 * After the whole derivative in one box, the coach says that each box holds a factor;
 * after a wrong inside, the student differentiates it, then answers again;
 * after an outside differentiated at the variable rather than at the inside, the coach says so;
 * after any other wrong outside, the student differentiates the outside alone, then puts the inside back.
 *
 * @example
 * <ChainRule id="composee" f="\sin(3x)" />
 */
export const ChainRule = createStep({
  skill: 'analysis/derivatives',
  schema: {
    data: ChainRuleData,
    inputs: { outer: 'expr', inner: 'expr' },
  },
  compute: (v) =>
    v
      .answered('innerBox', ({ u, variable, outer, inner }) =>
        findInnerBox(u, variable, { outer, inner }),
      )
      // The box that holds the derivative of the outside, the other one.
      .answered('outerBox', ({ innerBox, outer, inner }) => (innerBox === 'outer' ? inner : outer))
      .answered('right', ({ innerBox, outerBox, outside, u, variable }) =>
        innerBox ? outerBox.isEqual(outside!.diff(variable, u)) : false,
      )
      .answered('lumped', ({ outer, inner, f, variable }) =>
        outer.multiply(inner).isEqual(f.diff(variable)),
      )
      .answered('outerAtX', ({ outerBox, outside, variable }) =>
        outerBox.isEqual(outside!.diff(variable)),
      ),
  prompt: (ctx) => (
    <>
      <p>
        {tex`${ctx.data.f}`} est une composée d'intérieur {tex`u = ${ctx.data.u}`}. Calcule sa
        dérivée{' '}: la dérivée de l'extérieur, calculée en {tex`u`}, fois la dérivée de
        l'intérieur.
      </p>
      <Attempt>
        <DerivativeOf f={ctx.data.f} variable={ctx.data.variable} notation={ctx.data.notation} />{' '}
        {ctx.fields.outer} {tex`\cdot`} {ctx.fields.inner}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.computed.right,
  feedback: (ctx) => {
    const judged = () => ctx.computed
    return (
      <Switch>
        <Match when={!ctx.correct && judged().lumped}>
          <Coach>
            Ton produit vaut bien la dérivée, mais chaque case attend un facteur{'\u00a0'}: la
            dérivée de l'extérieur, calculée en {tex`u = ${ctx.data.u}`}, et celle de l'intérieur.
          </Coach>
          <ctx.Self />
        </Match>
        <Match when={!ctx.correct && !judged().innerBox}>
          <Coach>Commençons par la dérivée de l'intérieur.</Coach>
          <Derivative f={ctx.data.u} variable={ctx.data.variable} notation={ctx.data.notation}>
            <ctx.Self />
          </Derivative>
        </Match>
        <Match when={!ctx.correct && judged().outerAtX}>
          <Coach>
            Tu as calculé la dérivée de l'extérieur en {tex`${expr({ json: ctx.data.variable })}`}
            {'\u00a0'}: calcule-la en {tex`u = ${ctx.data.u}`}.
          </Coach>
          <ctx.Self />
        </Match>
        <Match when={!ctx.correct}>
          <Coach>Dérivons l'extérieur seul.</Coach>
          <Derivative
            f={ctx.data.outside!}
            variable={ctx.data.variable}
            notation={ctx.data.notation}
          >
            <Coach>
              Remplace {tex`${expr({ json: ctx.data.variable })}`} par {tex`${ctx.data.u}`} dans
              cette dérivée.
            </Coach>
            <ctx.Self />
          </Derivative>
        </Match>
      </Switch>
    )
  },
  name: 'math/calculus/DerivativeRules/ChainRule',
})

/**
 * The feedback of the product and quotient rules, which ask for `du` and `dv`, the derivatives of `u` and `v`:
 * the student differentiates the factor they got wrong, then answers again.
 */
function PartsFeedback(
  ctx: FeedbackProps<
    { u: Expression<'output'>; v?: Expression<'output'>; variable: string; notation: Notation },
    { du: Expression<'output'>; dv: Expression<'output'> },
    { duRight: boolean; dvRight: boolean }
  >,
) {
  return (
    <Switch>
      <Match when={!ctx.correct && !ctx.computed.duRight}>
        <Coach>Ta dérivée de {tex`${ctx.data.u}`} ne convient pas.</Coach>
        <Derivative f={ctx.data.u} variable={ctx.data.variable} notation={ctx.data.notation}>
          <ctx.Self />
        </Derivative>
      </Match>
      <Match when={!ctx.correct}>
        <Coach>Ta dérivée de {tex`${ctx.data.v}`} ne convient pas.</Coach>
        <Derivative f={ctx.data.v!} variable={ctx.data.variable} notation={ctx.data.notation}>
          <ctx.Self />
        </Derivative>
      </Match>
    </Switch>
  )
}

/**
 * Asks for the derivative of a product in one step, the product rule written out, `u'v + uv'`,
 * with a box for each factor's derivative, and the constant factors in front.
 * After a wrong box, the student differentiates that factor, then answers again.
 *
 * @example
 * <ProductRule id="produit" f="x^2\sin x" />
 */
export const ProductRule = createStep({
  skill: 'analysis/derivatives',
  schema: {
    data: ruleData('product', 'x^2\\sin x'),
    inputs: { du: 'expr', dv: 'expr' },
  },
  // Named `values`, as the data has a part `v`.
  compute: (values) =>
    values
      .answered('duRight', ({ du, u, variable }) => du.isEqual(u.diff(variable)))
      .answered('dvRight', ({ dv, v, variable }) => dv.isEqual(v!.diff(variable))),
  prompt: (ctx) => (
    <>
      <p>
        {tex`${ctx.data.f}`} est un produit. Complète sa dérivée, {tex`(uv)' = u'v + uv'`}
        {' '}:
      </p>
      <Attempt>
        <DerivativeOf f={ctx.data.f} variable={ctx.data.variable} notation={ctx.data.notation} />{' '}
        <Show when={ctx.data.constant}>{(k) => <>{tex`${k()} \Big(`}</>}</Show> {ctx.fields.du}{' '}
        {tex`\cdot ${ctx.data.v} + ${ctx.data.u} \cdot`} {ctx.fields.dv}{' '}
        <Show when={ctx.data.constant}>{tex`\Big)`}</Show>
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.computed.duRight && ctx.computed.dvRight,
  feedback: (ctx) => PartsFeedback(ctx),
  name: 'math/calculus/DerivativeRules/ProductRule',
})

/**
 * Asks for the derivative of a quotient in one step, the quotient rule written out, `(u'v - uv') / v^2`,
 * with a box for the derivatives of the numerator and of the denominator.
 * After a wrong box, the student differentiates that part, then answers again.
 *
 * @example
 * <QuotientRule id="quotient" f="\frac{x}{x+1}" />
 */
export const QuotientRule = createStep({
  skill: 'analysis/derivatives',
  schema: {
    data: ruleData('quotient', '\\frac{x}{x+1}'),
    inputs: { du: 'expr', dv: 'expr' },
  },
  // Named `values`, as the data has a part `v`.
  compute: (values) =>
    values
      .answered('duRight', ({ du, u, variable }) => du.isEqual(u.diff(variable)))
      .answered('dvRight', ({ dv, v, variable }) => dv.isEqual(v!.diff(variable))),
  prompt: (ctx) => (
    <>
      <p>
        {tex`${ctx.data.f}`} est un quotient. Complète sa dérivée,{' '}
        {tex`\left(\frac{u}{v}\right)' = \frac{1}{v^2}\left(u'v - uv'\right)`}
        {' '}:
      </p>
      <Attempt>
        <DerivativeOf f={ctx.data.f} variable={ctx.data.variable} notation={ctx.data.notation} />{' '}
        {tex`\frac{1}{\left(${ctx.data.v}\right)^2} \Big(`} {ctx.fields.du}{' '}
        {tex`\cdot \left(${ctx.data.v}\right) - \left(${ctx.data.u}\right) \cdot`} {ctx.fields.dv}{' '}
        {tex`\Big)`}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.computed.duRight && ctx.computed.dvRight,
  feedback: (ctx) => PartsFeedback(ctx),
  name: 'math/calculus/DerivativeRules/QuotientRule',
})
