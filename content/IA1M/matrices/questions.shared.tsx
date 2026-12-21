import { Attempt } from '@learning/components'
import { createStep, tex } from '@learning/core'
import { Show } from 'solid-js'

/**
 * A calculation whose answer is a vector of ℝ² or ℝ³, entered in one field, a box for each component.
 * Each question derived from it gives its own `feedback`.
 */
export const VectorAnswer = createStep({
  schema: {
    data: {
      prompt: 'jsx',
      /** What comes before the `=`, such as `\mathbf{x}+\mathbf{y}`. */
      label: 'expr',
      answer: 'vector',
    },
    // The field of the answer's dimension is the one shown.
    inputs: { x2: 'vector2', x3: 'vector3' },
  },
  prompt: (ctx) => (
    <>
      {ctx.data.prompt}
      <Attempt>
        {tex`${ctx.data.label}=`}
        <Show when={ctx.data.answer.dimension === 3} fallback={ctx.inputs.x2}>
          {ctx.inputs.x3}
        </Show>
      </Attempt>
    </>
  ),
  grade: (ctx) =>
    ctx.data.answer.isEqual(ctx.data.answer.dimension === 3 ? ctx.inputs.x3 : ctx.inputs.x2),
})
