import { Attempt } from '@learning/components'
import { Content, createStep, schemas, tex } from '@learning/core'
import { Show } from 'solid-js'
import * as v from 'valibot'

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
    // The field of the answer's dimension is the one shown: the other is left empty.
    inputs: { x2: v.optional(schemas.vector2), x3: v.optional(schemas.vector3) },
  },
  prompt: (ctx) => (
    <>
      <Content of={ctx.data.prompt} />
      <Attempt>
        {tex`${ctx.data.label}=`}
        <Show when={ctx.data.answer.dimension === 3} fallback={<ctx.fields.x2 />}>
          <ctx.fields.x3 />
        </Show>
      </Attempt>
    </>
  ),
  grade: (ctx) => {
    const attempt = ctx.data.answer.dimension === 3 ? ctx.inputs.x3 : ctx.inputs.x2
    return attempt !== undefined && ctx.data.answer.isEqual(attempt)
  },
})
