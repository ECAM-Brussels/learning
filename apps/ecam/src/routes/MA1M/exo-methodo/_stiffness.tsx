import { Attempt, Coach } from '@learning/components'
import { createStep, expr, tex } from '@learning/core'
import { Show } from 'solid-js'

/**
 * Hooke's law, last step: the spring constant k and its uncertainty Δk,
 * from the slope a and Δa of the fourth step, with g = 9,81 m/s².
 * Since mg = kx, the slope x/m is g/k: k = g/a, with a converted from cm/g to m/kg,
 * and k has the relative uncertainty of a.
 * Both are accepted within 1 % of k, which leaves room for rounding.
 */
export const HookeStiffness = createStep({
  name: 'MA1M/methodology/hooke-stiffness',
  schema: {
    data: { a: 'expr', delta: 'expr' },
    inputs: { k: 'expr', delta: 'expr' },
  },
  prompt: (ctx) => {
    // 1 cm/g = 0,01 m / 0,001 kg = 10 m/kg.
    const k = () => 9.81 / (10 * ctx.data.a.N())
    const deltaK = () => (k() * ctx.data.delta.N()) / ctx.data.a.N()
    // Each answer gets its own mark once submitted.
    const isRight = (name: 'k' | 'delta') => {
      const saved = ctx.state.saved?.[name]
      if (saved === undefined) return undefined
      const expected = name === 'k' ? k() : deltaK()
      return Math.abs(expr(saved).N() - expected) <= 0.01 * k()
    }
    return (
      <>
        <p>
          Avec {tex`a = ${ctx.data.a}`} cm/g et {tex`\Delta a = ${ctx.data.delta}`} cm/g, et sachant
          que {tex`g = 9{,}81`} m/s², calcule la constante de raideur {tex`k`} du ressort et son
          incertitude {tex`\Delta k`}.
        </p>
        <Attempt correct={isRight('k')}>
          {tex`k =`} {ctx.inputs.k} N/m
        </Attempt>
        <Attempt correct={isRight('delta')}>
          {tex`\Delta k =`} {ctx.inputs.delta} N/m
        </Attempt>
      </>
    )
  },
  grade: (ctx) => {
    const k = 9.81 / (10 * ctx.data.a.N())
    const deltaK = (k * ctx.data.delta.N()) / ctx.data.a.N()
    return [
      Math.abs(ctx.inputs.k.N() - k) <= 0.01 * k,
      Math.abs(ctx.inputs.delta.N() - deltaK) <= 0.01 * k,
    ]
  },
  feedback: (ctx) => {
    // A number in LaTeX, with a decimal comma.
    const latex = (value: number) =>
      value
        .toLocaleString('fr-BE', { maximumSignificantDigits: 3, useGrouping: false })
        .replace(',', '{,}')
    const a = () => ctx.data.a.N()
    const k = () => 9.81 / (10 * a())
    const deltaK = () => (k() * ctx.data.delta.N()) / a()
    // g/a with a still in cm/g gives a k ten times too large.
    const unconverted = () => Math.abs(ctx.inputs.k.N() - 10 * k()) <= 0.1 * k()
    return (
      <Show
        when={ctx.correct}
        fallback={
          <>
            {/* Only the units after a wrong answer: the student finds the method and the numbers. */}
            <Coach>
              <p>
                Pas tout à fait.{' '}
                <Show when={unconverted()}>
                  Ton {tex`k`} est dix fois trop grand{'\u00a0'}: as-tu converti {tex`a`} en m/kg
                  {'\u202f'}?{' '}
                </Show>
                Attention aux unités{'\u00a0'}: {tex`a`} est en cm/g, alors que {tex`g`} est en m/s²
                et {tex`k`} en N/m, des unités du Système international. Convertis d’abord {tex`a`}{' '}
                en m/kg{'\u00a0'}:
              </p>
              {tex`
              1\ \text{cm/g} = \frac{0{,}01\ \text{m}}{0{,}001\ \text{kg}} = 10\ \text{m/kg}`}
              <p>
                Un rapport de m/s² à m/kg donne alors des N/m, puisque{' '}
                {tex`1\ \text{N} = 1\ \text{kg} \cdot \text{m/s}^2`}.
              </p>
            </Coach>
            <ctx.Self />
          </>
        }
      >
        <Coach>
          <p>
            Correct{'\u202f'}! D’après la loi de Hooke, {tex`mg = kx`}, donc la pente {tex`a = x/m`}{' '}
            vaut {tex`g/k`}. En unités du Système international,{' '}
            {tex`1\ \text{cm/g} = 10\ \text{m/kg}`}, donc{'\u00a0'}:
          </p>
          {tex`
          k = \frac{g}{a} = \frac{9{,}81}{${latex(10 * a())}} \approx ${latex(k())}\ \text{N/m}`}
          <p>
            L’incertitude relative de {tex`k`} est celle de {tex`a`}
            {'\u00a0'}:
          </p>
          {tex`
          \Delta k = k \cdot \frac{\Delta a}{a} = ${latex(k())} \cdot \frac{${ctx.data.delta}}{${ctx.data.a}} \approx ${latex(deltaK())}\ \text{N/m}`}
        </Coach>
      </Show>
    )
  },
})
