import { Board } from '@learning/components'
import { expr, tex } from '@learning/core'
import { range, sum } from 'es-toolkit'
import { createSignal, Repeat, Show, type ComponentProps } from 'solid-js'

export function RiemannSum(props: {
  latex?: string
  f: (x: number) => number
  domain: [number, number]
  n: number
  type?: ComponentProps<typeof Board.RiemannSum>['type']
  hideHeading?: boolean
}) {
  const [n, setN] = createSignal(() => props.n)
  const dx = () => (props.domain[1] - props.domain[0]) / n()
  const x = () => range(n() + 1).map((i) => props.domain[0] + i * dx())
  const integral = () =>
    sum(
      x()
        .slice(0, -1)
        .map((x) => props.f(x) * dx()),
    )
  const theoretical = () =>
    props.latex ? expr(props.latex).integrate('x', props.domain[0], props.domain[1]) : null
  return (
    <>
      <Show when={!props.hideHeading}>
        <h3 class="text-center">
          <label>
            Approximation de l'aire utilisant{' '}
            <input
              class="w-24 rounded-sm border border-gray-400 px-4 py-1"
              type="number"
              value={n()}
              onInput={(e) => setN(Number(e.currentTarget.value))}
              min={1}
            />{' '}
            intervalles
          </label>
        </h3>
        <div class="flex justify-center gap-8">
          <label>
            Aire approchée{'\u00a0'}: {integral()}
          </label>
          <label>Résultat théorique {tex`\approx ${theoretical()?.N()}`}</label>
        </div>
      </Show>
      <Board>
        <Board.Axis from={[0, 0]} to={[1, 0]} ticks={{ visible: false }} />
        <Board.RiemannSum f={props.f} domain={props.domain} n={n()} type={props.type} />
        <Repeat count={2}>
          {(i) => (
            <Board.Segment
              from={[props.domain[i]!, 0]}
              to={[props.domain[i]!, props.f(props.domain[i]!)]}
              strokeWidth={2}
              dash={1}
              fixed
            />
          )}
        </Repeat>
        <Board.Plot fn={props.f} strokeWidth={2} strokeColor="darkred" domain={props.domain} />
      </Board>
    </>
  )
}

export function Partition() {
  const a = -4.5
  const b = 4.5
  const [n, setN] = createSignal(10)
  const dx = () => (b - a) / n()
  return (
    <>
      <h3 class="text-center">
        Partition avec{' '}
        <input
          type="number"
          value={n()}
          onInput={(e) => setN(Number(e.currentTarget.value))}
          min={1}
          class="w-24 rounded-sm border border-gray-400 px-4 py-1"
        />{' '}
        intervalles de longueur {tex`\mathrm{d}x = \frac{b - a}{${n()}}`}
      </h3>
      <Board class="h-64">
        <Board.Segment from={[a, 0]} to={[b, 0]} strokeWidth={2} fixed />
        <Board.Text content={`a`} position={[a, 1]} anchorX="middle" anchorY="top" />
        <Board.Text content={`b`} position={[b, 1]} anchorX="middle" anchorY="top" />
        <Repeat count={n() + 1}>
          {(i) => (
            <>
              <Show when={i < n()}>
                <Board.Segment
                  from={[a + i * dx() + 0.01, 0.5]}
                  to={[a + (i + 1) * dx() - 0.01, 0.5]}
                  strokeColor="lightgray"
                  strokeWidth={2}
                  fixed
                  firstArrow
                  lastArrow
                />
                <Board.Text
                  content="\mathrm{d}x"
                  position={[a + i * dx() + dx() / 2, 1.4]}
                  anchorX="middle"
                  anchorY="top"
                />
              </Show>
              <Board.Segment
                from={[a + i * dx(), -0.1]}
                to={[a + i * dx(), 0.1]}
                strokeWidth={2}
                fixed
              />
              <Show when={i < n()}>
                <Board.Text
                  content={`x_{${i}}`}
                  position={[a + i * dx(), -0.2]}
                  anchorX="middle"
                  anchorY="top"
                  fixed
                />
              </Show>
            </>
          )}
        </Repeat>
      </Board>
    </>
  )
}
