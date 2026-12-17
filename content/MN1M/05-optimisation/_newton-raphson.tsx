import { Board } from '@learning/components'
import { Sequence } from '@learning/core'
import { Optimisation } from '@learning/exercises/numerical/Optimisation'
import { dedent } from 'es-toolkit/string'
import { createProjection, createSignal, Repeat, Show } from 'solid-js'

export function NewtonRaphsonAnimation() {
  const fn = (x: number) => 0.1 * x ** 2 + 2 * Math.sin(0.5 * x + 4)
  const df = (x: number) => 0.2 * x + Math.cos(0.5 * x + 4)
  const ddf = (x: number) => 0.2 - 0.5 * Math.sin(0.5 * x + 4)
  const [x0, setX0] = createSignal(4)
  const next = (x: number) => x - df(x) / ddf(x)
  const x = createProjection<[number, ...number[]]>(() => {
    const result = [x0()] as [number, ...number[]]
    let last = x0()
    let count = 0
    while (Math.abs(df(last)) > 0.05 && count < 7) {
      last = next(last)
      result.push(last)
      count++
    }
    return result
  }, [x0()])
  return (
    <Board>
      <Board.Axis from={[0, 0]} to={[0, 1]} ticks={{ visible: false }} name="y" withLabel />
      <Board.Axis from={[0, 0]} to={[1, 0]} name="x" ticks={{ visible: false }} withLabel>
        {(axis) => (
          <Board.Glider on={axis} position={[x0(), 0]} name="x_0" onDrag={(P) => setX0(P.X())} />
        )}
      </Board.Axis>
      <Board.Plot fn={df} strokeColor="lightblue" withLabel name="f'" strokeWidth={2} />
      <Repeat count={x.length}>
        {(i) => (
          <>
            <Show when={i > 0}>
              <Board.Point name={`x_{${i}}`} position={[x[i]!, 0]} fixed color="black" size={1} />
            </Show>
            <Show when={i < x.length - 1}>
              <Board.Arrow
                from={[x[i]!, 0]}
                to={[x[i]!, df(x[i]!)]}
                fixed
                strokeColor="green"
                strokeWidth={1.5}
              />
              <Board.Arrow
                from={[x[i]!, df(x[i]!)]}
                to={[next(x[i]!), 0]}
                fixed
                strokeColor="green"
                strokeWidth={1.5}
              />
            </Show>
          </>
        )}
      </Repeat>
      <Board.Plot fn={fn} strokeWidth={4} name="f" withLabel />
      <Board.Segment
        from={[x[x.length - 1]!, 0]}
        to={[x[x.length - 1]!, fn(x[x.length - 1]!)]}
        fixed
        dash={1}
        color="lightgray"
      />
      <Board.Point
        position={[x[x.length - 1]!, fn(x[x.length - 1]!)]}
        name="\text{minimum estimé}"
        fixed
      />
    </Board>
  )
}

export const NewtonRaphsonSequence = () => {
  return (
    <Sequence id="newton-raphson-sequence">
      <Optimisation
        method="newton"
        f="x^2 - 9x + 13"
        error="10^{-7}"
        solution={{
          code: dedent /* python */ `
            import numpy as np

            def f(x):
                return x**2 - 9*x + 13

            def derivee(x):
                return f(x + epsilon).dual

            def derivee_seconde(x):
                return f(x + epsilon + delta).dual.dual

            x = 0
            while abs(derivee(x)) > 1e-7:
                x = x - derivee(x) / derivee_seconde(x)

            x
          `,
        }}
      />
      <Optimisation
        method="newton"
        f="x^2 + e^{-x}"
        error="10^{-5}"
        solution={{
          code: dedent /* python */ `
            import numpy as np

            def f(x):
                return x**2 + np.exp(-x)

            def derivee(x):
                return f(x + epsilon).dual

            def derivee_seconde(x):
                return f(x + epsilon + delta).dual.dual

            x = 0
            while abs(derivee(x)) > 1e-5:
                x = x - derivee(x) / derivee_seconde(x)

            x
          `,
        }}
      />
      <Optimisation
        method="newton"
        f="e^x - 3x"
        error="10^{-5}"
        solution={{
          code: dedent /* python */ `
            import numpy as np

            def f(x):
                return np.exp(x) - 3*x

            def derivee(x):
                return f(x + epsilon).dual

            def derivee_seconde(x):
                return f(x + epsilon + delta).dual.dual

            x = 0
            while abs(derivee(x)) > 1e-5:
                x = x - derivee(x) / derivee_seconde(x)

            x
          `,
        }}
      />
      <Optimisation
        method="newton"
        f="x^2 + \sqrt{1 + x^2} + 0.8x"
        error="10^{-6}"
        solution={{
          code: dedent /* python */ `
            import numpy as np

            def f(x):
                return x**2 + np.sqrt(1 + x**2) + 0.8*x

            def derivee(x):
                return f(x + epsilon).dual

            def derivee_seconde(x):
                return f(x + epsilon + delta).dual.dual

            x = 0
            while abs(derivee(x)) > 1e-6:
                x = x - derivee(x) / derivee_seconde(x)

            x
          `,
        }}
      />
    </Sequence>
  )
}
