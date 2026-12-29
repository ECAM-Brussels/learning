import { Board } from '@learning/components'
import { tex } from '@learning/core'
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
