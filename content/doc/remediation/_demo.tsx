import { Attempt, Coach, CoachFace, coaches, type CoachName } from '@learning/components'
import { createStep, tex } from '@learning/core'
import { Factor } from '@learning/exercises/math/algebra/Factor'
import { Show } from 'solid-js'

export const Limit = createStep({
  schema: {
    data: { numerator: 'expr', denominator: 'expr', a: 'expr', limit: 'expr' },
    inputs: { attempt: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>Calculez la limite suivante.</p>
      <Attempt>
        {tex`\lim_{x \to ${ctx.data.a}} \frac{${ctx.data.numerator}}{${ctx.data.denominator}} =`}{' '}
        <ctx.fields.attempt />
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.inputs.attempt.isEqual(ctx.data.limit),
  feedback: (ctx) => (
    <Show when={!ctx.correct}>
      <Coach>
        En {tex`x = ${ctx.data.a}`}, le numérateur et le dénominateur s'annulent. Commencez par
        factoriser le numérateur.
      </Coach>
      <Factor expr={ctx.data.numerator}>
        <Coach>Simplifiez maintenant la fraction, puis calculez à nouveau la limite.</Coach>
        <ctx.Self />
      </Factor>
    </Show>
  ),
})

/** Every coach, with the name to give to `coach`. */
export const CoachGallery = () => (
  <div class="not-prose my-4 flex flex-wrap gap-6">
    {(Object.keys(coaches) as CoachName[]).map((name) => (
      <figure class="flex flex-col items-center gap-1">
        <CoachFace coach={name} class="size-16" />
        <figcaption class="font-mono text-sm">{name}</figcaption>
      </figure>
    ))}
  </div>
)
