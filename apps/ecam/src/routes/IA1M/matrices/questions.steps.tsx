import { Attempt } from '@learning/components'
import { createDerivedStep, createStep, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import type { JSX } from '@solidjs/web'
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
  feedback: (ctx) => <Solution correct={ctx.correct}>{ctx.data.solution}</Solution>,
})

/** A calculation whose answer is a number. */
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
  feedback: (ctx) => <Solution correct={ctx.correct}>{ctx.data.solution}</Solution>,
})

/** A multiple-choice question about a concept, explained once answered, right or wrong. */
export const ConceptCheck = createDerivedStep(
  MultipleChoice,
  {
    prompt: 'jsx',
    choices: v.record(
      v.string(),
      v.custom<JSX.Element>(() => true),
    ),
    answer: v.string(),
    explanation: 'jsx',
  },
  (data) => ({ prompt: data.prompt, choices: data.choices, answer: data.answer, shuffle: true }),
  {
    name: 'IA1M/concept-check',
    feedback: (ctx) => <Solution correct={ctx.correct}>{ctx.data.explanation}</Solution>,
  },
)

function Solution(props: { correct?: boolean; children: JSX.Element }) {
  return (
    <>
      <p>{props.correct ? 'Right!' : 'Not quite.'}</p>
      {props.children}
    </>
  )
}
