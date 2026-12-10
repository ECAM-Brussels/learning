import { Attempt, Coach } from '@learning/components'
import { createStep, expr, tex } from '@learning/core'
import { Show } from 'solid-js'

/**
 * Hooke's law, fourth step: from the two slopes the student read in the third,
 * the best slope a, their mean, and its uncertainty Δa, half their difference.
 * The question doesn't say how: that is what the student learns, from the feedback if need be.
 * Both are accepted within 1 % of a, which leaves room for rounding.
 */
export const HookeMean = createStep({
  name: 'MA1M/methodology/hooke-mean',
  schema: {
    data: { upper: 'expr', lower: 'expr' },
    inputs: { a: 'expr', delta: 'expr' },
  },
  prompt: (ctx) => {
    const a = () => (ctx.data.upper.N() + ctx.data.lower.N()) / 2
    const delta = () => Math.abs(ctx.data.upper.N() - ctx.data.lower.N()) / 2
    // Each answer gets its own mark once submitted.
    const isRight = (name: 'a' | 'delta') => {
      const saved = ctx.state.saved?.[name]
      if (saved === undefined) return undefined
      const expected = name === 'a' ? a() : delta()
      return Math.abs(expr(saved).N() - expected) <= 0.01 * Math.abs(a())
    }
    return (
      <>
        <p>
          Les pentes que tu as lues sont {tex`${ctx.data.upper}`} cm/g pour la droite rouge et{' '}
          {tex`${ctx.data.lower}`} cm/g pour la droite verte. Déduis-en la pente {tex`a`} de la
          droite qui passe au mieux par les mesures, et son incertitude {tex`\Delta a`}.
        </p>
        <Attempt correct={isRight('a')}>
          {tex`a =`} {ctx.inputs.a} cm/g
        </Attempt>
        <Attempt correct={isRight('delta')}>
          {tex`\Delta a =`} {ctx.inputs.delta} cm/g
        </Attempt>
      </>
    )
  },
  grade: (ctx) => {
    const a = (ctx.data.upper.N() + ctx.data.lower.N()) / 2
    const delta = Math.abs(ctx.data.upper.N() - ctx.data.lower.N()) / 2
    return [
      Math.abs(ctx.inputs.a.N() - a) <= 0.01 * Math.abs(a),
      Math.abs(ctx.inputs.delta.N() - delta) <= 0.01 * Math.abs(a),
    ]
  },
  feedback: (ctx) => {
    // A number in LaTeX, with a decimal comma.
    const latex = (value: number) =>
      value
        .toLocaleString('fr-BE', { maximumSignificantDigits: 3, useGrouping: false })
        .replace(',', '{,}')
    const steepest = () =>
      ctx.data.upper.N() >= ctx.data.lower.N() ? ctx.data.upper : ctx.data.lower
    const flattest = () =>
      ctx.data.upper.N() >= ctx.data.lower.N() ? ctx.data.lower : ctx.data.upper
    const a = () => (ctx.data.upper.N() + ctx.data.lower.N()) / 2
    const delta = () => (steepest().N() - flattest().N()) / 2
    return (
      <>
        <Coach>
          <p>
            {ctx.correct ? 'Correct !' : 'Pas tout à fait.'} La moyenne des deux pentes{' '}:
          </p>
          {tex`
          a = \frac{${steepest()} + ${flattest()}}{2} \approx ${latex(a())}\ \text{cm/g}`}
          <p>et la moitié de leur écart{' '}:</p>
          {tex`
          \Delta a = \frac{${steepest()} - ${flattest()}}{2} \approx ${latex(delta())}\ \text{cm/g}`}
        </Coach>
        <Show when={!ctx.correct}>
          <ctx.Self />
        </Show>
      </>
    )
  },
})
