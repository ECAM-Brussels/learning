import { Board } from '@learning/components'
import { Sequence, tex } from '@learning/core'
import { NewtonRaphson } from '@learning/exercises/numerical/NewtonRaphson'
import { dedent } from 'es-toolkit/string'
import { createMemo, createSignal, Show } from 'solid-js'

export function NewtonRaphsonAnimation(props: { twoIterations?: boolean }) {
  const [a, setA] = createSignal(1.5)
  const f = (x: number) => 0.5 * (x ** 2 - 9)
  const df = (x: number) => x
  const t = createMemo(() => (x: number) => f(a()) + df(a()) * (x - a()))
  const t2 = createMemo(() => (x: number) => f(root()) + df(root()) * (x - root()))
  const root = () => a() - f(a()) / df(a())
  const root2 = () => root() - f(root()) / df(root())
  return (
    <>
      <h4 class="text-center">
        <Show when={props.twoIterations} fallback="Première itération">
          Deux itérations
        </Show>{' '}
        de la méthode de Newton-Raphson
      </h4>
      <Board axis>
        <Board.Plot fn={t()} color="green" />
        <Board.Point position={[a(), 0]} fixed name="x_0" color="gray" />
        <Board.Segment from={[a(), 0]} to={[a(), f(a())]} color="gray" dash={1} fixed />
        <Board.Plot fn={(x) => 0.5 * (x ** 2 - 9)}>
          {(curve) => (
            <Board.Glider
              position={[a(), f(a())]}
              on={curve}
              onDrag={(P) => setA(P.X())}
              name="\text{(bougez-moi)}"
            />
          )}
        </Board.Plot>
        <Board.Point
          position={[root(), 0]}
          fixed
          name="x_1"
          color={props.twoIterations ? 'gray' : 'red'}
          withLabel={props.twoIterations}
        />
        <Show when={props.twoIterations}>
          <Board.Point position={[root(), f(root())]} fixed withLabel={false} color="gray" />
          <Board.Plot fn={t2()} color="green" />
          <Board.Segment from={[root(), 0]} to={[root(), f(root())]} color="gray" dash={1} fixed />
          <Board.Point position={[root2(), 0]} fixed name="x_2" color="red" />
        </Show>
      </Board>
      <p class="text-center">
        Utilisation de la tangente en {tex`x = ${a()}`} pour trouver l'approximation de la racine{' '}
        {tex`x = ${props.twoIterations ? root2() : root()}`}
      </p>
    </>
  )
}

export const NewtonRaphsonSqrt3 = () => (
  <NewtonRaphson
    prompt={() => (
      <>
        <p>
          Déterminez une racine approchée de {tex`f(x) = x^2 - 3`} en utilisant une approximation de{' '}
          {tex`f(x)`} par sa tangente en {tex`x_0 = 1.5`}.
        </p>
      </>
    )}
    id="newton-raphson-sqrt3"
    expr="x^2 - 3"
    x0={1.5}
    n={1}
    solution={{
      code: dedent /* python */ `
        def f(x):
            return x**2 - 3

        x0 = 1.5
        x0 - f(x0) / f(x0 + epsilon).dual
      `,
    }}
  />
)

export const NewtonRaphsonSqrt3Twice = () => (
  <NewtonRaphson
    id="newton-raphson-sqrt3-2"
    expr="x^2 - 3"
    x0={1.5}
    n={2}
    loop={false}
    solution={{
      code: dedent /* python */ `
        def f(x):
            return x**2 - 3

        x0 = 1.5
        x1 = x0 - f(x0) / f(x0 + epsilon).dual
        x2 = x1 - f(x1) / f(x1 + epsilon).dual
        x2
      `,
    }}
  />
)

export function NewtonRaphsonSequence() {
  return (
    <Sequence id="newton-raphson-sequence">
      <NewtonRaphson
        expr="\ln{x}"
        x0={2}
        n={5}
        solution={{
          code: dedent /* python */ `
            import numpy as np

            def f(x):
                return np.log(x)

            x = 2
            for i in range(5):
                x = x - f(x) / f(x + epsilon).dual

            x
          `,
        }}
      />
      <NewtonRaphson
        expr="\sin{x}"
        x0={3}
        n={5}
        solution={{
          code: dedent /* python */ `
            import numpy as np

            def f(x):
                return np.sin(x)

            x = 3
            for i in range(5):
                x = x - f(x) / f(x + epsilon).dual

            x
          `,
        }}
      />
      <NewtonRaphson
        expr="x^3 - 5x - 2"
        x0={2}
        n={10}
        solution={{
          code: dedent /* python */ `
            import numpy as np

            def f(x):
                return x**3 - 5*x - 2

            x = 2
            for i in range(10):
                x = x - f(x) / f(x + epsilon).dual

            x
          `,
        }}
      />
    </Sequence>
  )
}
