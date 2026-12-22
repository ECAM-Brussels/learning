import { Board } from '@learning/components'
import { expr, Sequence, tex } from '@learning/core'
import { NumericalIntegral } from '@learning/exercises/numerical/NumericalIntegral'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent, range, sum } from 'es-toolkit'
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

export const PartitionSequence = () => {
  return (
    <Sequence id="partition">
      <PythonCode
        skill="numerical/integration/partition"
        prompt={
          <p>
            Donnez le <strong>vecteur des points milieux</strong> d'une partition de l'intervalle{' '}
            {tex`[-2, 2]`} en {tex`50`} intervalles.
          </p>
        }
        tests={(expect) => ({
          'Le vecteur donné est correct': expect.output().toEqualThatOf(
            dedent /* python */ `
            import numpy as np
            x = np.linspace(-2, 2, 51)
            (x[:-1] + x[1:]) / 2
          `,
            {
              mistakes: {
                'Pour 50 intervalles, il faut 51 points\u00a0: `np.linspace(-2, 2, 50)` n’en fait que 49.': dedent /* python */ `
                    import numpy as np
                    x = np.linspace(-2, 2, 50)
                    (x[:-1] + x[1:]) / 2
                  `,
                'Tu donnes les bornes des intervalles\u00a0: le milieu de chacun est la moyenne de ses deux bornes.': dedent /* python */ `
                    import numpy as np
                    np.linspace(-2, 2, 51)
                  `,
              },
            },
          ),
        })}
        solution={{
          code: dedent /* python */ `
            import numpy as np

            x = np.linspace(-2, 2, 51)
            (x[:-1] + x[1:]) / 2
          `,
        }}
      />
      <PythonCode
        skill="numerical/integration/partition"
        prompt={
          <p>
            Donnez les <strong>bornes droites</strong> d'une partition de l'intervalle{' '}
            {tex`[-3, 1]`} en {tex`70`} intervalles.
          </p>
        }
        tests={(expect) => ({
          'Le vecteur donné est correct': expect.output().toEqualThatOf(
            dedent /* python */ `
            import numpy as np
            x = np.linspace(-3, 1, 71)
            x[1:]
          `,
            {
              mistakes: {
                '`x[:-1]` donne les bornes gauches\u00a0: les bornes droites commencent au deuxième point, `x[1:]`.': dedent /* python */ `
                    import numpy as np
                    np.linspace(-3, 1, 71)[:-1]
                  `,
                'Pour 70 intervalles, il faut 71 points\u00a0: `np.linspace(-3, 1, 70)` n’en fait que 69.': dedent /* python */ `
                    import numpy as np
                    np.linspace(-3, 1, 70)[1:]
                  `,
                'Tu donnes tous les points de la partition\u00a0: les bornes droites laissent de côté le premier.': dedent /* python */ `
                    import numpy as np
                    np.linspace(-3, 1, 71)
                  `,
              },
            },
          ),
        })}
        solution={{
          code: dedent /* python */ `
            import numpy as np

            x = np.linspace(-3, 1, 71)
            x[1:]
          `,
        }}
      />
      <PythonCode
        skill="numerical/integration/partition"
        prompt={
          <p>
            Donnez le <strong>pas</strong> d'une partition de l'intervalle {tex`[-\pi, \pi]`}
            en {tex`40`} intervalles.
          </p>
        }
        tests={(expect) => ({
          'Le vecteur donné est correct': expect.output().toEqualThatOf(
            dedent /* python */ `
            import numpy as np

            (2 * np.pi) / 40
          `,
            {
              mistakes: {
                'Avec 40 points, `np.linspace` fait 39 intervalles\u00a0: pour 40 intervalles, il faut 41 points.': dedent /* python */ `
                    import numpy as np
                    2 * np.pi / 39
                  `,
                'L’intervalle [−π, π] a une longueur de 2π, pas π.': dedent /* python */ `
                    import numpy as np
                    np.pi / 40
                  `,
              },
            },
          ),
        })}
        solution={{
          code: dedent /* python */ `
            import numpy as np

            x = np.linspace(-np.pi, np.pi, 41)
            x[1] - x[0]
          `,
        }}
      />
    </Sequence>
  )
}

export const AverageExample = () => (
  <Sequence id="average-example">
    <NumericalIntegral
      prompt={
        <p>
          Estimez la valeur moyenne de la fonction {tex`f(x) = \sqrt{x}`} sur l'intervalle{' '}
          {tex`[0, 3]`} en utilisant les <strong>points milieux</strong> d'une partition de{' '}
          {tex`200`} intervalles.
        </p>
      }
      f="\sqrt{x}"
      a={0}
      b={3}
      n={200}
      method="midpoint"
      average
      solution={{
        code: dedent /* python */ `
          import numpy as np

          def f(x):
              return np.sqrt(x)

          x = np.linspace(0, 3, 200 + 1)
          dx = x[1] - x[0]
          aire = np.sum(f((x[:-1] + x[1:]) / 2) * dx)
          aire / (3 - (0))
        `,
      }}
    />
    <NumericalIntegral
      prompt={
        <p>
          Estimez la valeur moyenne de la fonction {tex`f(x) = \sin(x^2)`} sur l'intervalle{' '}
          {tex`[0, 2 \pi]`} en utilisant les <strong>points milieux</strong> d'une partition de{' '}
          {tex`150`} intervalles.
        </p>
      }
      f="\sin(x^2)"
      a={0}
      b={2 * Math.PI}
      n={150}
      method="midpoint"
      average
      solution={{
        code: dedent /* python */ `
          import numpy as np

          def f(x):
              return np.sin(x**2)

          x = np.linspace(0, 2 * np.pi, 150 + 1)
          dx = x[1] - x[0]
          aire = np.sum(f((x[:-1] + x[1:]) / 2) * dx)
          aire / (2 * np.pi - (0))
        `,
      }}
    />
  </Sequence>
)

export const KinematicsExample = () => (
  <Sequence id="kinematics-example">
    <NumericalIntegral
      prompt={
        <p>
          Estimez le déplacement net d'un objet dont la vitesse est donnée par{' '}
          {tex`v(t) = 3t^2 + 2t + 1`} sur l'intervalle {tex`[0, 5]`} en utilisant les{' '}
          <strong>bornes droites</strong> (et non pas les points milieux) d'une partition de{' '}
          {tex`100`} intervalles.
        </p>
      }
      f="3x^2 + 2x + 1"
      a={0}
      b={5}
      n={100}
      method="right"
      solution={{
        code: dedent /* python */ `
          import numpy as np

          def f(x):
              return 3*x**2 + 2*x + 1

          x = np.linspace(0, 5, 100 + 1)
          dx = x[1] - x[0]
          aire = np.sum(f(x[1:]) * dx)
          aire
        `,
      }}
    />
    <NumericalIntegral
      prompt={
        <p>
          Estimez le déplacement net d'un objet dont la vitesse est donnée par {tex`v(t) = \sin t`}{' '}
          sur l'intervalle {tex`[0, \pi]`} en utilisant les <strong>bornes droites</strong> (et non
          pas les points milieux) d'une partition de {tex`200`} intervalles.
        </p>
      }
      f="\sin(x)"
      a={0}
      b={Math.PI}
      n={200}
      method="right"
      solution={{
        code: dedent /* python */ `
          import numpy as np

          def f(x):
              return np.sin(x)

          x = np.linspace(0, np.pi, 200 + 1)
          dx = x[1] - x[0]
          aire = np.sum(f(x[1:]) * dx)
          aire
        `,
      }}
    />
  </Sequence>
)
