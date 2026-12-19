import { Board } from '@learning/components'
import { Sequence, tex } from '@learning/core'
import { Optimisation } from '@learning/exercises/numerical/Optimisation'
import { dedent } from 'es-toolkit/string'
import { createEffect, createProjection, createSignal, For } from 'solid-js'

/** The tangent to the parabola at `x_n = at`, whose slope tells on which side the minimum lies. */
export function SlopeFigure(props: { at: number }) {
  const f = (x: number) => x ** 2 - 4.5
  return (
    <Board class="size-96">
      <Board.Axis from={[0, 0]} to={[1, 0]} ticks={{ visible: false }} />
      <Board.Plot fn={f} fixed />
      <Board.Point position={[props.at, 0]} fixed name="x_n" />
      <Board.Segment
        from={[props.at, 0]}
        to={[props.at, f(props.at)]}
        color="lightgray"
        dash={1}
        fixed
      />
      <Board.Plot
        fn={(x) => 2 * props.at * (x - props.at) + f(props.at)}
        domain={[props.at - 0.2, props.at + 0.2]}
        color="darkgreen"
        strokeWidth={3}
      />
    </Board>
  )
}

export function GradientDescentAnimation() {
  const fn = (x: number) => x ** 2 - 4
  const df = (x: number) => 2 * x
  const [x0, setX0] = createSignal(2.5)
  const [n, setN] = createSignal(2)
  const [eta, setEta] = createSignal(0.3)
  createEffect(
    () => eta(),
    () => {
      setN(1)
    },
  )
  const x = createProjection<[number, ...number[]]>(() => {
    const result = [x0()] as [number, ...number[]]
    let last = x0()
    while (result.length <= n()) {
      last = last - df(last) * eta()
      result.push(last)
    }
    return result
  }, [0])
  return (
    <>
      <hgroup class="text-center">
        <h3 class="mb-0 text-xl font-bold">Descente de gradient</h3>
        <h5 class="text-gray-500">{tex`x_{n + 1} = x_n - \eta f'(x_n)`}</h5>
      </hgroup>
      <Board>
        <Board.Axis from={[0, 0]} to={[1, 0]} ticks={{ visible: false }}>
          {(axis) => (
            <Board.Glider on={axis} position={[x0(), 0]} name="x_0" onDrag={(P) => setX0(P.X())} />
          )}
        </Board.Axis>
        <Board.Plot fn={fn} />
        <For each={x}>
          {(t, i) => (
            <>
              <Board.Segment
                from={[t, 0]}
                to={[t, fn(t)]}
                fixed
                dash={1}
                color="gray"
                opacity={i() === x.length - 1 ? 1 : 0.3}
              />
              <Board.Point
                position={[t, 0]}
                name={`x_{${i()}}`}
                withLabel={i() === x.length - 1}
                fixed={i() === 0}
                onDrag={(P) => {
                  if (i() === 0) setX0(P.X())
                }}
                opacity={i() === x.length - 1 ? 1 : 0.3}
              />
              <Board.Plot
                fn={(s) => df(t) * (s - t) + fn(t)}
                domain={[t - 0.1, t + 0.1]}
                color={i() === x.length - 1 ? 'darkgreen' : 'black'}
                strokeWidth={3}
                opacity={i() === x.length - 1 ? 1 : 0.3}
              />
            </>
          )}
        </For>
      </Board>
      <div class="flex items-center justify-center gap-8">
        <label>
          {tex`n`}:
          <input
            class="mx-4 w-28 rounded-xl border border-gray-400 px-4"
            type="number"
            value={n()}
            onInput={(e) => {
              try {
                setN(Number(e.target.value))
              } catch {}
            }}
            min={1}
            step={1}
          />
        </label>
        <label>
          {tex`\eta`}:
          <input
            class="mx-4 w-28 rounded-xl border border-gray-400 px-4"
            type="range"
            value={eta()}
            onInput={(e) => {
              try {
                setEta(Number(e.target.value))
              } catch {}
            }}
            min={0.1}
            max={1.2}
            step={0.05}
          />
          {tex`${eta()}`}
        </label>
      </div>
    </>
  )
}

export const GradientDescentSequence = () => {
  return (
    <Sequence id="gradient-descent-sequence">
      <Optimisation
        method="gradient"
        f="x^2 - 6x + 13"
        error="10^{-7}"
        solution={{
          code: dedent /* python */ `
            import numpy as np

            def f(x):
                return x**2 - 6*x + 13

            def derivee(x):
                return f(x + epsilon).dual

            x = 0
            pas = 0.1
            while abs(derivee(x)) > 1e-7:
                x = x - pas * derivee(x)

            x
          `,
        }}
      />
      <Optimisation
        method="gradient"
        f="x^2 + e^{-x}"
        error="10^{-5}"
        solution={{
          code: dedent /* python */ `
            import numpy as np

            def f(x):
                return x**2 + np.exp(-x)

            def derivee(x):
                return f(x + epsilon).dual

            x = 0
            pas = 0.1
            while abs(derivee(x)) > 1e-5:
                x = x - pas * derivee(x)

            x
          `,
        }}
      />
      <Optimisation
        method="gradient"
        f="e^x - 3x"
        error="10^{-5}"
        solution={{
          code: dedent /* python */ `
            import numpy as np

            def f(x):
                return np.exp(x) - 3*x

            def derivee(x):
                return f(x + epsilon).dual

            x = 0
            pas = 0.1
            while abs(derivee(x)) > 1e-5:
                x = x - pas * derivee(x)

            x
          `,
        }}
      />
      <Optimisation
        method="gradient"
        f="x^2 + \sqrt{1 + x^2} + 0.8x"
        error="10^{-6}"
        solution={{
          code: dedent /* python */ `
            import numpy as np

            def f(x):
                return x**2 + np.sqrt(1 + x**2) + 0.8*x

            def derivee(x):
                return f(x + epsilon).dual

            x = 0
            pas = 0.1
            while abs(derivee(x)) > 1e-6:
                x = x - pas * derivee(x)

            x
          `,
        }}
      />
    </Sequence>
  )
}
