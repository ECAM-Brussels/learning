import { Board } from '@learning/components'
import { randomInt, round } from 'es-toolkit'
import { createMemo, createStore, For, Show } from 'solid-js'

export const Interpolation = (props: {
  x: number[]
  y?: number[]
  f?: (x: number) => number
  area?: boolean
  hideLabels?: boolean
}) => {
  const [x, setX] = createStore(() => props.x, [])
  const [y, setY] = createStore(
    () => props.y ?? props.x.map((x) => props.f?.(x) ?? randomInt(0, 4)),
    [],
  )
  // Once for the same points, rather than for each abscissa plotted.
  const lagrange = createMemo(() => {
    const points = x.map((x, i) => [x, y[i]!] as const)
    return (x: number) => {
      let sum = 0
      for (let i = 0; i < points.length; i++) {
        const [xi, yi] = points[i]!
        let product = yi
        for (let j = 0; j < points.length; j++) {
          if (i !== j) {
            const [xj] = points[j]!
            product *= (x - xj) / (xi - xj)
          }
        }
        sum += product
      }
      return sum
    }
  })
  return (
    <Board axis>
      <Show
        when={!props.f}
        fallback={
          <>
            <Board.Plot
              fn={props.f!}
              strokeWidth={2}
              strokeColor="darkred"
              name="f(x)"
              withLabel={!props.hideLabels}
            >
              {(curve) => (
                <For each={x}>
                  {(x, i) => (
                    <Board.Glider
                      position={[x, y[i()]!]}
                      on={curve}
                      name={`(${x}, f(${x}))`}
                      onDrag={(P) => {
                        setX((x) => {
                          x[i()] = round(P.X(), 2)
                        })
                        setY((y) => {
                          y[i()] = round(P.Y(), 2)
                        })
                      }}
                      withLabel={!props.hideLabels}
                    />
                  )}
                </For>
              )}
            </Board.Plot>
          </>
        }
      >
        <For each={x}>
          {(x, i) => (
            <Board.Line
              points={[
                [x, 0],
                [x, 1],
              ]}
              strokeWidth={0}
              fixed
            >
              {(line) => (
                <Board.Glider
                  on={line}
                  position={[x, y[i()]!]}
                  onDrag={(P) => {
                    setY((y) => {
                      y[i()] = P.Y()
                    })
                  }}
                  name={`(${x}, f(${x}))`}
                  fixed={props.f !== undefined}
                  withLabel={!props.hideLabels}
                />
              )}
            </Board.Line>
          )}
        </For>
      </Show>
      <Board.Plot
        fn={lagrange()}
        domain={[Math.min(...x), Math.max(...x)]}
        name="P(x)"
        withLabel={!props.hideLabels}
        strokeWidth={2}
      >
        {(curve) => (
          <Show when={props.area}>
            <Board.Integral curve={curve} domain={[Math.min(...x), Math.max(...x)]} />
          </Show>
        )}
      </Board.Plot>
    </Board>
  )
}
