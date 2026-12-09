import { Attempt, Coach } from '@learning/components'
import { createStep, tex } from '@learning/core'
import { createMemo, Show } from 'solid-js'
import * as v from 'valibot'

/**
 * Asks for a factor of the first degree in a variable associated with a root:
 * `x - 2` for the root `2`, and `2x - 1` as well as `x - 1/2` for the root `1/2`.
 * After a factor of another degree, or one that isn't 0 at the root, the reason is shown.
 * `Factor` uses it in its remediation.
 *
 * @example
 * <FactorFromRoot id="facteur" root="2" variable="x" />
 */
export const FactorFromRoot = createStep({
  skill: 'algebra/factoring/factor-of-root',
  schema: {
    data: {
      /** The root, in LaTeX. */
      root: 'expr',
      /** The variable of the polynomial, such as `'x'`. */
      variable: v.string(),
    },
    inputs: { factor: 'polynomial' },
  },
  grade: (ctx) => [
    ctx.inputs.factor.degree(ctx.data.variable).then(
      (d) => d === 1,
      // Not a polynomial in the variable.
      () => false,
    ),
    ctx.inputs.factor.checkRoot(ctx.data.root, ctx.data.variable),
  ],
  prompt: (ctx) => (
    <>
      <p>
        Quel facteur du premier degré en {tex`${ctx.data.variable}`} est associé à la racine{' '}
        <strong>{tex`${ctx.data.root}`}</strong>
        {' '}?
      </p>
      <Attempt>{ctx.inputs.factor}</Attempt>
    </>
  ),
  feedback: (ctx) => {
    const firstDegree = createMemo(
      () =>
        ctx.inputs.factor.degree(ctx.data.variable).then(
          (d) => d === 1,
          () => false,
        ),
      { name: 'factor-of-root-degree' },
    )
    return (
      <Show when={!ctx.correct}>
        <Coach>
          <Show
            when={firstDegree()}
            fallback={
              <p>
                Le facteur associé à une racine est du premier degré en {tex`${ctx.data.variable}`}.
              </p>
            }
          >
            <p>
              Le facteur associé à la racine {tex`${ctx.data.root}`} doit s'annuler en{' '}
              {tex`${ctx.data.variable} = ${ctx.data.root}`}. Or, en remplaçant{' '}
              {tex`${ctx.data.variable}`} par {tex`${ctx.data.root}`}, on obtient
            </p>
            {tex.display`
              ${ctx.inputs.factor.subs({ [ctx.data.variable]: ctx.data.root })}
              = ${ctx.inputs.factor.subs({ [ctx.data.variable]: ctx.data.root }).simplify()}
            `}
          </Show>
        </Coach>
        <ctx.Self />
      </Show>
    )
  },
})
