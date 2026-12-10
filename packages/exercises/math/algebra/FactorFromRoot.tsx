import { Attempt, Coach } from '@learning/components'
import { createStep, tex } from '@learning/core'
import { createMemo, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'

/**
 * Asks for a factor of the first degree in a variable associated with a root:
 * `x - 2` for the root `2`, and `2x - 1` as well as `x - 1/2` for the root `1/2`.
 * After a factor of another degree, its degree is shown;
 * after one that isn't 0 at the root, the calculation of its value there, step by step.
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
    const degree = createMemo(
      () =>
        ctx.inputs.factor.degree(ctx.data.variable).then(
          (d) => d,
          // Not a polynomial in the variable.
          () => null,
        ),
      { name: 'factor-of-root-degree' },
    )
    return (
      <Show when={!ctx.correct}>
        <Coach>
          <Switch
            fallback={
              <p>
                Le facteur associé à une racine est du premier degré en {tex`${ctx.data.variable}`}.
              </p>
            }
          >
            <Match when={degree() === 1}>
              <p>
                Le facteur associé à la racine {tex`${ctx.data.root}`} doit s'annuler en{' '}
                {tex`${ctx.data.variable} = ${ctx.data.root}`}. Or, en remplaçant{' '}
                {tex`${ctx.data.variable}`} par {tex`${ctx.data.root}`} dans{' '}
                {tex`${ctx.inputs.factor}`}, on obtient
              </p>
              {tex.steps(
                ctx.inputs.factor.subs({ [ctx.data.variable]: ctx.data.root }).steps(),
                '\\neq 0',
              )}
            </Match>
            {/* 0 has degree -Infinity: the general sentence suits it better. */}
            <Match when={Number.isFinite(degree())}>
              <p>
                Ta réponse est de degré {degree()} en {tex`${ctx.data.variable}`}, or le facteur
                associé à une racine est du premier degré.
              </p>
            </Match>
          </Switch>
        </Coach>
        <ctx.Self />
      </Show>
    )
  },
})
