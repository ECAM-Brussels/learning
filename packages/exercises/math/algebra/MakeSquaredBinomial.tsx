import { Attempt, Coach } from '@learning/components'
import { createStep, expr, tex } from '@learning/core'
import { Match, Switch } from 'solid-js'

/**
 * Asks which constant completes `x^2 + bx` into a remarkable identity: `(b/2)^2`.
 * After a wrong answer `c`, the coach shows the identity it would mean, `x^2 + bx + c = (x + √c)^2`,
 * which is wrong in its double product, and asks again.
 * `CompleteSquare` uses it in its remediation.
 *
 * @example
 * <MakeSquaredBinomial id="produit-remarquable" expr="x^2 + 6x" />
 */
export const MakeSquaredBinomial = createStep({
  skill: 'algebra/completing-the-square/monic',
  schema: {
    data: {
      /** The polynomial `x^2 + bx`, in LaTeX. */
      expr: 'expr',
    },
    inputs: { attempt: 'expr' },
  },
  compute: {
    asked: async ({ data }) => {
      const [, b] = await data.expr.coefficients('x')
      return { b: b!, term: expr('(b / 2)^2').subs({ b: b! }) }
    },
    answered: async ({ inputs, term }) => ({ right: await inputs.attempt.isEqual(term) }),
  },
  prompt: (ctx) => (
    <>
      <p>
        Quel nombre permet de compléter l'expression{' '}:
        {tex`
        ${ctx.data.expr} + \ldots
        `}
      </p>
      <p>afin que ce soit un produit remarquable{' '}?</p>
      <Attempt>{ctx.inputs.attempt}</Attempt>
    </>
  ),
  grade: (ctx) => ctx.computed.right,
  feedback: (ctx) => (
    <Switch>
      <Match when={ctx.computed.right}>
        <Coach>
          En effet, le terme correct est {tex`${ctx.computed.term}=${ctx.computed.term.simplify()}`}
          .
        </Coach>
      </Match>
      <Match when={!ctx.computed.right}>
        <Coach>
          Cela voudrait dire que{' '}
          {tex`${ctx.data.expr.add(ctx.inputs.attempt)} = (x ${ctx.computed.b.N() > 0 ? '+' : '-'} ${expr('\\sqrt{c}').subs({ c: ctx.inputs.attempt }).simplify()})^2`}
          , ce qui est faux{' '}! Fais attention au <em>double produit</em>
          {' '}!
        </Coach>
        <ctx.Self />
      </Match>
    </Switch>
  ),
})
