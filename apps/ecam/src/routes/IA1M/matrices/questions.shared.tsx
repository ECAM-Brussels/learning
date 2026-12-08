import { Attempt } from '@learning/components'
import { createStep, tex } from '@learning/core'
import { Show } from 'solid-js'
import * as v from 'valibot'

/**
 * A calculation whose answer is a vector of ℝ² or ℝ³, entered one component at a time.
 * Each question derived from it gives its own `feedback`.
 */
export const VectorAnswer = createStep({
  name: 'IA1M/vector-answer',
  schema: {
    data: {
      prompt: 'jsx',
      /** LaTeX before the `=`, such as `\mathbf{x}+\mathbf{y}`. */
      label: v.string(),
      answer: 'vector',
    },
    inputs: { x1: 'expr', x2: 'expr', x3: 'expr' },
  },
  prompt: (ctx) => (
    <>
      {ctx.data.prompt}
      <Attempt>
        {tex`${ctx.data.label}=`}
        {/* Between half-ellipses, like the parentheses of the vectors in formulas. */}
        <div class="inline-flex items-stretch gap-1">
          <span class="w-3 rounded-l-[100%_50%] border-l-[3px] border-slate-800" />
          <div class="flex flex-col gap-1 py-1">
            {ctx.inputs.x1}
            {ctx.inputs.x2}
            <Show when={ctx.data.answer.dimension === 3}>{ctx.inputs.x3}</Show>
          </div>
          <span class="w-3 rounded-r-[100%_50%] border-r-[3px] border-slate-800" />
        </div>
      </Attempt>
    </>
  ),
  grade: (ctx) =>
    ctx.data.answer.isEqual(
      [ctx.inputs.x1, ctx.inputs.x2, ctx.inputs.x3].slice(0, ctx.data.answer.dimension),
    ),
})
