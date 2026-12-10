import { Attempt, Coach } from '@learning/components'
import { createStep, schemas, tex, type Expression } from '@learning/core'
import { createMemo, Show } from 'solid-js'
import * as v from 'valibot'

/** The factor as the student typed it, bracketed if it is a sum, to write it before a product. */
const asFactor = (factor: Expression<'output'>) => {
  const sum = Array.isArray(factor.json) && ['Add', 'Subtract'].includes(String(factor.json[0]))
  return sum ? `\\left(${factor.toString()}\\right)` : factor.toString()
}

/**
 * Asks for the greatest common factor of a polynomial's terms, or its opposite,
 * symbols included: `2x` for `6x^2 + 4x`, `ax` for `ax^2 + ax`.
 * The CAS computes it (`termsGcd`).
 * After a wrong answer, it shows the factoring that the answer gives, the bracket underlined,
 * and asks whether the bracket's terms still have a common factor (`2` for `6x^2 + 4x`)
 * or whether the answer is a factor of every term (`2x^2`, `3x`).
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
    inputs: {
      factor: v.pipeAsync(
        ...schemas.polynomial.pipe,
        v.checkAsync(
          async (factor) => !(await factor.isEqual(0)),
          "0 n'est un facteur d'aucun terme.",
        ),
      ),
    },
  },
  prompt: (ctx) => (
    <>
      <p>Quel est le plus grand facteur commun à tous les termes de {tex`${ctx.data.expr}`} ?</p>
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
  feedback: (ctx) => {
    const quotient = () => ctx.data.expr.divide(ctx.inputs.factor).expand()
    // Dividing by a factor of every term leaves a polynomial; by a smaller one than the greatest,
    // its terms keep a common factor. `3x` leaves `2x + 4/3`, a polynomial without one.
    const tooSmall = createMemo(
      async () => {
        if (ctx.correct) return false
        const rest = quotient()
        const [polynomial, gcd] = await Promise.all([rest.isPolynomial(), rest.termsGcd()])
        return polynomial && !(await gcd.isEqual(1))
      },
      { name: 'common-factor-too-small' },
    )
    return (
      <Show when={!ctx.correct}>
        <Coach>
          {tex.display`${ctx.data.expr} = ${asFactor(ctx.inputs.factor)} \cdot \underbrace{\left(${quotient()}\right)}`}
          <Show
            when={tooSmall()}
            fallback={
              <p>
                {tex`${ctx.inputs.factor.toString()}`} est-il un facteur de chacun des termes{' '}?
              </p>
            }
          >
            <p>Les termes entre parenthèses ont-ils encore un facteur commun{' '}?</p>
          </Show>
        </Coach>
        <ctx.Self />
      </Show>
    )
  },
})
