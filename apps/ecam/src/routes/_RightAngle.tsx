import { Attempt, Board, Coach } from '@learning/components'
import { tex } from '@learning/core'
import 'client-only'
import { createMemo, createSignal, Match, Show, Switch } from 'solid-js'

const A: [number, number] = [1, 1]
const B: [number, number] = [6, 4]

const wholeUnits = { insertTicks: false, ticksDistance: 1, minorTicks: 0 }

/** The triangle to make right-angled: the visitor drags `C`, and its correction follows. */
export default function RightAngle() {
  const [C, setC] = createSignal<[number, number]>([4, 1], { name: 'vertex' })
  const isParallel = ([x, y]: [number, number]) => C()[0] === x || C()[1] === y
  const isFlat = createMemo(() => [A, B].some(([x, y]) => C()[0] === x && C()[1] === y), {
    name: 'flat',
  })
  const isRight = createMemo(() => !isFlat() && isParallel(A) && isParallel(B), { name: 'right' })
  return (
    <>
      <Board
        axis
        grid
        keepAspectRatio
        showNavigation={false}
        boundingBox={[-0.5, 5.5, 7.5, -0.5]}
        defaultAxes={{ x: { ticks: wholeUnits }, y: { ticks: wholeUnits } }}
        class="my-0 aspect-4/3 w-full max-w-80"
      >
        <Board.Point
          position={C()}
          name="C"
          snapToGrid
          size={5}
          showInfobox={false}
          onDrag={(point) => setC([Math.round(point.X()), Math.round(point.Y())])}
        >
          {(point) => (
            <>
              <Board.Polygon points={[A, point, B]} fillOpacity={0.1} />
              <Board.Point
                position={A}
                name="A"
                fixed
                showInfobox={false}
                color="#64748b"
                size={2}
              />
              <Board.Point
                position={B}
                name="B"
                fixed
                showInfobox={false}
                color="#64748b"
                size={2}
              />
              <Show when={isRight()}>
                <Board.Angle
                  points={C()[1] === A[1] ? [B, point, A] : [A, point, B]}
                  radius={0.5}
                />
              </Show>
            </>
          )}
        </Board.Point>
      </Board>
      <Attempt correct={isRight()}>{tex`C(${C()[0]}\,; ${C()[1]})`}</Attempt>
      <Coach coach="lea">
        <Switch
          fallback={
            <>
              Ni {tex`AC`} ni {tex`BC`} n'est parallèle à un axe.
            </>
          }
        >
          <Match when={isRight()}>
            Bien{'\u202f'}! L'angle en {tex`C`} est droit.
          </Match>
          <Match when={isFlat()}>
            Deux sommets sont confondus{'\u00a0'}: il n'y a plus de triangle.
          </Match>
          <Match when={isParallel(A)}>Le côté {tex`BC`} n'est parallèle à aucun axe.</Match>
          <Match when={isParallel(B)}>Le côté {tex`AC`} n'est parallèle à aucun axe.</Match>
        </Switch>
      </Coach>
    </>
  )
}
