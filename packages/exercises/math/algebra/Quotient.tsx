import { Attempt, Coach } from '@learning/components'
import { createStep, tex } from '@learning/core'
import { Show } from 'solid-js'

/**
 * Asks for the quotient of a polynomial by one of its factors.
 * Any polynomial `Q` in the symbols of the expression such that `factor · Q` equals it is right,
 * factored or not.
 * A fraction that only simplifies to a polynomial can't be submitted: the CAS checks it as it is typed.
 * After a wrong answer, the product is expanded, to compare with the polynomial.
 * `Factor` uses it in its remediation, after a common factor or the factor of a root.
 *
 * @example
 * <Quotient id="quotient" expr="x^2 - 5x + 6" factor="x - 2" />
 */
export const Quotient = createStep({
  skill: 'algebra/polynomial-division',
  schema: {
    data: {
      /** The polynomial, in LaTeX. */
      expr: 'expr',
      /** A factor of the polynomial, in LaTeX. */
      factor: 'expr',
    },
    inputs: { quotient: 'polynomial' },
  },
  prompt: (ctx) => (
    <>
      <p>
        Trouve le polynôme {tex`Q`} tel que{' '}:
      </p>
      <Attempt>
        {tex`${ctx.data.expr} = \left(${ctx.data.factor}\right) \cdot`} {ctx.inputs.quotient}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.inputs.quotient.multiply(ctx.data.factor).isEqual(ctx.data.expr),
  feedback: (ctx) => (
    <Show when={!ctx.correct}>
      <Coach>
        <p>En développant le produit, on obtient</p>
        {tex.display`\left(${ctx.data.factor}\right) \cdot \left(${ctx.inputs.quotient}\right) = ${ctx.inputs.quotient.multiply(ctx.data.factor).expand()}`}
        <p>
          et non {tex`${ctx.data.expr}`}. Pour trouver {tex`Q`}, divise {tex`${ctx.data.expr}`} par{' '}
          {tex`${ctx.data.factor}`}.
        </p>
      </Coach>
      <ctx.Self />
    </Show>
  ),
})
