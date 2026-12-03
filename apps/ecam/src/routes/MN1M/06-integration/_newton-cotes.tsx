import { Board } from '@learning/components'
import { Sequence, tex } from '@learning/core'
import { NumericalIntegral } from '@learning/exercises/numerical/NumericalIntegral'
import { randomInt, round } from 'es-toolkit'
import { createStore, For, Show } from 'solid-js'

export const TrapezoidExample = () => (
  <Sequence id="trapezoid">
    <NumericalIntegral
      prompt={
        <p>
          Estimez l'aire sous la courbe de la fonction {tex`f(x) = \sin x`} sur l'intervalle{' '}
          {tex`[0, \pi]`} en utilisant la <strong>règle des trapèzes</strong> avec une partition de{' '}
          {tex`50`} intervalles.
        </p>
      }
      f="\sin(x)"
      a={0}
      b={Math.PI}
      n={50}
      method="trapezoid"
    />
    <NumericalIntegral
      prompt={
        <p>
          Approximez l'intégrale {tex`\displaystyle \int_{-1}^1 e^{-x^2} \, \mathrm d x`} avec la
          méthode des trapèzes en utilisant 100 intervalles.
        </p>
      }
      f="\exp(-x^2)"
      a={-1}
      b={1}
      n={100}
      method="trapezoid"
    />
    <NumericalIntegral
      prompt={
        <p>
          Approximez la valeur moyenne de {tex`\frac 1 x`} sur {tex`[2, 5]`} en utilisant la méthode
          des trapèzes sur {tex`150`} intervalles.
        </p>
      }
      f="\frac{1}{x}"
      a={2}
      b={5}
      n={150}
      method="trapezoid"
      average
    />
  </Sequence>
)

export const Simpson = () => (
  <Sequence id="simpson">
    <NumericalIntegral
      prompt={
        <p>
          Estimez l'aire sous la courbe de la fonction {tex`f(x) = e^{-x^2}`} sur l'intervalle{' '}
          {tex`[-2, 2]`} en utilisant la <strong>méthode de Simpson</strong> avec une partition de{' '}
          {tex`200`} intervalles.
        </p>
      }
      f="\exp(-x^2)"
      a={-2}
      b={2}
      n={200}
      method="simpson"
    />
    <NumericalIntegral
      prompt={
        <p>
          Estimez le déplacement net d'un mobile dont la vitesse est donnée par{' '}
          {tex`v(t) = e^{-t^2} \cos(t^3)`} sur l'intervalle {tex`[0, 3]`} en utilisant la{' '}
          <strong>méthode de Simpson</strong> avec {tex`180`} intervalles.
        </p>
      }
      f="\exp(-x^2) \cos(x^3)"
      a={0}
      b={3}
      n={180}
      method="simpson"
    />
    <NumericalIntegral
      prompt={
        <p>
          Approximez la valeur moyenne de {tex`f(x) = \sin(x^2)`} sur {tex`[0, 4]`} en utilisant la{' '}
          <strong>méthode de Simpson</strong> sur {tex`240`} intervalles.
        </p>
      }
      f="\sin(x^2)"
      a={0}
      b={4}
      n={240}
      method="simpson"
      average
    />
  </Sequence>
)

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
  const lagrange = () => {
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
  }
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
