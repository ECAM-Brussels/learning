import { Attempt, Coach } from '@learning/components'
import { createStep, tex } from '@learning/core'
import { Show } from 'solid-js'

/**
 * Asks for the greatest common factor of a polynomial's terms, or its opposite,
 * symbols included: `2x` for `6x^2 + 4x`, `ax` for `ax^2 + ax`.
 * The CAS computes it (`termsGcd`).
 * `Factor` uses it in its remediation.
 *
 * @example
 * <CommonFactor id="facteur-commun" expr="6x^2 + 4x" />
 */
export const CommonFactor = createStep({
  skill: 'algebra/factoring/common-factor',
  schema: {
    data: {
      /** The polynomial, in LaTeX. */
      expr: 'expr',
    },
    inputs: { factor: 'polynomial' },
  },
  prompt: (ctx) => (
    <>
      <p>
        Quel est le plus grand facteur commun à tous les termes de {tex`${ctx.data.expr}`}
        {' '}?
      </p>
      <Attempt>{ctx.inputs.factor}</Attempt>
    </>
  ),
  async grade(ctx) {
    const factor = ctx.inputs.factor
    const gcd = await ctx.data.expr.termsGcd()
    const [same, opposite] = await Promise.all([
      factor.isEqual(gcd),
      factor.isEqual(gcd.multiply(-1)),
    ])
    return same || opposite
  },
  feedback: (ctx) => (
    <Show when={!ctx.correct}>
      <Coach>
        Le plus grand facteur commun contient le plus grand diviseur commun des coefficients, et
        chaque symbole présent dans tous les termes, à la plus petite puissance où il y apparaît.
      </Coach>
      <ctx.Self />
    </Show>
  ),
})
