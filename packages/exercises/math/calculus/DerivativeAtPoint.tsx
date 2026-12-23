import { Attempt } from '@learning/components'
import { createStep, expr, tex, withVariable } from '@learning/core'
import { Show } from 'solid-js'
import { Simple } from '../Simple'
import { Derivative } from './Derivative'

/**
 * Asks for the value of a function's derivative at a point.
 * After a wrong answer, the student is guided:
 * compute the derivative, then its value at the point.
 *
 * @example
 * <DerivativeAtPoint id="derivee-en-2" f="x^3" x="2" />
 * <DerivativeAtPoint id="vitesse" f="5t^2" x="3" /> // at t = 3
 */
export const DerivativeAtPoint = createStep({
  skill: 'analysis/derivatives',
  schema: {
    data: withVariable(
      {
        /** The function, in LaTeX. */
        f: 'expr',
        /** The point, the value of the function's variable, in LaTeX, such as `'2'` or `'\\pi'`. */
        x: 'expr',
      },
      'f',
    ),
    inputs: { attempt: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>
        Calcule la dérivée de {tex`${ctx.data.f}`} en{' '}
        {tex`${expr({ json: ctx.data.variable })} = ${ctx.data.x}`}
      </p>
      <Attempt>
        {tex`
          \frac{\mathrm d}{\mathrm d ${expr({ json: ctx.data.variable })}}
          \left. \left( ${ctx.data.f} \right) \right|_{${expr({ json: ctx.data.variable })} = ${ctx.data.x}} =
        `}{' '}
        <ctx.fields.attempt />
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.data.f.diff(ctx.data.variable, ctx.data.x).isEqual(ctx.inputs.attempt),
  feedback: (ctx) => (
    <Show when={!ctx.correct}>
      <Derivative f={ctx.data.f} variable={ctx.data.variable}>
        {(derivativeCtx) => (
          <>
            <Simple
              prompt={() => (
                <p>
                  Maintenant, évaluez {tex`${derivativeCtx.inputs.attempt}`} en{' '}
                  {tex`${expr({ json: ctx.data.variable })} = ${ctx.data.x}`}
                </p>
              )}
              grade={(attempt) =>
                derivativeCtx.inputs.attempt
                  .subs({ [ctx.data.variable]: ctx.data.x })
                  .isEqual(attempt)
              }
            />
          </>
        )}
      </Derivative>
    </Show>
  ),
  name: 'math/calculus/DerivativeAtPoint',
})
