import { Attempt } from '@learning/components'
import { createStep, tex } from '@learning/core'
import * as v from 'valibot'

/** A calculation whose answer is a vector of ℝ³, entered one component at a time. */
export const VectorAnswer = createStep({
  name: 'IA1M/vector-answer',
  schema: {
    data: {
      prompt: 'jsx',
      /** LaTeX before the `=`, such as `\mathbf{x}+\mathbf{y}`. */
      label: v.string(),
      answer: 'vector',
      solution: 'jsx',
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
            {ctx.inputs.x3}
          </div>
          <span class="w-3 rounded-r-[100%_50%] border-r-[3px] border-slate-800" />
        </div>
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.data.answer.isEqual([ctx.inputs.x1, ctx.inputs.x2, ctx.inputs.x3]),
  feedback: (ctx) => (
    <>
      <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
      {ctx.data.solution}
    </>
  ),
})

/**
 * A calculation whose answer is a number, as `Simple` asks one,
 * but given the right answer itself rather than a `grade` function,
 * and followed by "Right!" or "Not quite." and the worked `solution`.
 */
export const NumberAnswer = createStep({
  name: 'IA1M/number-answer',
  schema: {
    data: {
      prompt: 'jsx',
      /** LaTeX before the `=`. */
      label: v.string(),
      answer: 'expr',
      solution: 'jsx',
    },
    inputs: { attempt: 'expr' },
  },
  prompt: (ctx) => (
    <>
      {ctx.data.prompt}
      <Attempt>
        {tex`${ctx.data.label}=`}
        {ctx.inputs.attempt}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.inputs.attempt.isEqual(ctx.data.answer),
  feedback: (ctx) => (
    <>
      <p>{ctx.correct ? 'Right!' : 'Not quite.'}</p>
      {ctx.data.solution}
    </>
  ),
})
