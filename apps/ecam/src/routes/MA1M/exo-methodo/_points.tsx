import { Attempt, Board, Coach } from '@learning/components'
import { createStep, tex } from '@learning/core'
import { range } from 'es-toolkit'
import { For, onCleanup, Show } from 'solid-js'
import * as v from 'valibot'

/**
 * The measurements of the experiment, as the student gets them: the setup in a sentence, then the table.
 */
export function Measures(props: { measures: { m: number; dm: number; x: number }[]; dx: number }) {
  const decimal = (value: number) => value.toLocaleString('fr-BE')
  return (
    <>
      <p>
        Tu as suspendu différentes masses {tex`m`} à un ressort et mesuré chaque fois son
        allongement {tex`x`}. Chaque masse est connue à {tex`\Delta m`} près, donné dans le tableau,
        et chaque allongement à {tex`\Delta x = ${decimal(props.dx)}`} cm près.
      </p>
      <table class="mx-auto my-4 border-collapse text-center">
        <thead>
          <tr>
            <th class="border px-3 py-1">Mesure</th>
            <th class="border px-3 py-1">{tex`m`} (g)</th>
            <th class="border px-3 py-1">{tex`\Delta m`} (g)</th>
            <th class="border px-3 py-1">{tex`x`} (cm)</th>
          </tr>
        </thead>
        <tbody>
          <For each={range(props.measures.length)}>
            {(i) => (
              <tr>
                <td class="border px-3 py-1">{i + 1}</td>
                <td class="border px-3 py-1">{props.measures[i]?.m}</td>
                <td class="border px-3 py-1">{props.measures[i]?.dm}</td>
                <td class="border px-3 py-1">{decimal(props.measures[i]?.x ?? 0)}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </>
  )
}

/**
 * Hooke's law, first step: plot the measurements of a table, each with its uncertainty box.
 * A click on the figure adds a point, which the student drags to (m, x);
 * the handle at the upper-right corner of its box sets Δm and Δx.
 * The points may be placed in any order.
 */
export const HookePoints = createStep({
  name: 'MA1M/methodology/hooke-points',
  schema: {
    data: {
      measures: v.array(v.object({ m: v.number(), dm: v.number(), x: v.number() })),
      dx: v.number(),
    },
    inputs: {
      points: v.optional(
        v.array(v.object({ m: v.number(), x: v.number(), dm: v.number(), dx: v.number() })),
        [],
      ),
    },
  },
  prompt: (ctx) => {
    const points = () => ctx.state.current.points ?? []
    // The points and handles snap to 5 g and 1 mm (`snapSizeX`, `snapSizeY`); so does what they save.
    const snap = (value: number, step: number) =>
      Number((Math.round(value / step) * step).toFixed(2))
    // The figure fits the table, with room for the boxes and the axes' names.
    const right = () => Math.max(...ctx.data.measures.map((measure) => measure.m)) * 1.15 + 20
    const top = () => Math.max(...ctx.data.measures.map((measure) => measure.x)) * 1.2 + 2
    return (
      <>
        <Measures measures={ctx.data.measures} dx={ctx.data.dx} />
        <p>
          Place les points expérimentaux sur le graphique, avec {tex`m`} en abscisse et {tex`x`} en
          ordonnée{' '}: clique pour ajouter un point, puis déplace-le. Tire ensuite le coin de son
          rectangle d’incertitude pour qu’il s’étende de {tex`\Delta m`} de part et d’autre du point
          horizontalement, et de {tex`\Delta x`} verticalement.
        </p>
        <Attempt>
          <Board
            axis
            grid
            boundingBox={[-0.06 * right(), top(), right(), -0.08 * top()]}
            class="h-120 w-180"
          >
            <Board.Text position={[0.9 * right(), 0.05 * top()]} content="m (g)" />
            <Board.Text position={[0.02 * right(), 0.95 * top()]} content="x (cm)" />
            <Board.Custom>
              {(board) => {
                const add = (event: Event) => {
                  // A press on a point or a handle drags it rather than adding a point.
                  if (ctx.state.readOnly || (board.downObjects as unknown[]).length > 0) return
                  const [m, x] = board.getUsrCoordsOfMouse(event)
                  ctx.state.set('points', (previous) => {
                    const next = previous ?? []
                    next.push({ m: snap(m, 5), x: snap(x, 0.1), dm: 20, dx: 1 })
                    return next
                  })
                }
                board.on('down', add)
                // JSXGraph types a board's `off` as a bare `Function`.
                const off = board.off.bind(board) as (event: string, handler: typeof add) => void
                onCleanup(() => off('down', add))
              }}
            </Board.Custom>
            <For each={range(points().length)}>
              {(i) => {
                const point = () => points()[i] ?? { m: 0, x: 0, dm: 0, dx: 0 }
                return (
                  <>
                    <Board.Polygon
                      points={[
                        [point().m - point().dm, point().x - point().dx],
                        [point().m + point().dm, point().x - point().dx],
                        [point().m + point().dm, point().x + point().dx],
                        [point().m - point().dm, point().x + point().dx],
                      ]}
                      fixed
                      highlight={false}
                      fillColor="#2563eb"
                      fillOpacity={0.1}
                      borders={{ strokeColor: '#2563eb', fixed: true, highlight: false }}
                    />
                    <Board.Point
                      position={[point().m, point().x]}
                      name=""
                      size={2}
                      color="#2563eb"
                      snapToGrid
                      snapSizeX={5}
                      snapSizeY={0.1}
                      fixed={ctx.state.readOnly}
                      onDrag={(P) =>
                        ctx.state.set('points', (previous) => {
                          const placed = previous?.[i]
                          if (placed) {
                            placed.m = snap(P.X(), 5)
                            placed.x = snap(P.Y(), 0.1)
                          }
                          return previous
                        })
                      }
                    />
                    <Board.Point
                      position={[point().m + point().dm, point().x + point().dx]}
                      name=""
                      face="[]"
                      size={3}
                      color="#f97316"
                      snapToGrid
                      snapSizeX={5}
                      snapSizeY={0.1}
                      fixed={ctx.state.readOnly}
                      onDrag={(P) =>
                        ctx.state.set('points', (previous) => {
                          const placed = previous?.[i]
                          if (placed) {
                            placed.dm = Math.max(snap(P.X() - placed.m, 5), 5)
                            placed.dx = Math.max(snap(P.Y() - placed.x, 0.1), 0.1)
                          }
                          return previous
                        })
                      }
                    />
                  </>
                )
              }}
            </For>
          </Board>
          <Show when={!ctx.state.readOnly && points().length > 0}>
            <button
              type="button"
              class="mt-2 rounded border px-3 py-1"
              onClick={() =>
                ctx.state.set('points', (previous) => {
                  previous?.pop()
                  return previous
                })
              }
            >
              Retirer le dernier point
            </button>
          </Show>
        </Attempt>
      </>
    )
  },
  // Each measurement needs a point at its place, with a box of its size, and no point may be left over.
  grade: (ctx) => {
    const near = (a: number, b: number, tolerance: number) => Math.abs(a - b) < tolerance
    return [
      ctx.inputs.points.length === ctx.data.measures.length,
      ...ctx.data.measures.map((measure) =>
        ctx.inputs.points.some(
          (point) =>
            near(point.m, measure.m, 2.5) &&
            near(point.x, measure.x, 0.05) &&
            near(point.dm, measure.dm, 2.5) &&
            near(point.dx, ctx.data.dx, 0.05),
        ),
      ),
    ]
  },
  feedback: (ctx) => {
    const near = (a: number, b: number, tolerance: number) => Math.abs(a - b) < tolerance
    const placedAt = (measure: { m: number; x: number }) =>
      ctx.inputs.points.find(
        (point) => near(point.m, measure.m, 2.5) && near(point.x, measure.x, 0.05),
      )
    // The numbers of the measurements with no point at their place, or with a box of the wrong size.
    const missing = () =>
      ctx.data.measures.flatMap((measure, i) => (placedAt(measure) ? [] : [i + 1]))
    const wrongBox = () =>
      ctx.data.measures.flatMap((measure, i) => {
        const point = placedAt(measure)
        if (!point) return []
        return near(point.dm, measure.dm, 2.5) && near(point.dx, ctx.data.dx, 0.05) ? [] : [i + 1]
      })
    const extra = () => ctx.inputs.points.length - (ctx.data.measures.length - missing().length)
    return (
      <Show
        when={!ctx.correct}
        fallback={
          <Coach>
            Correct{' '}! Chaque mesure est représentée par son point et son rectangle
            d’incertitude.
          </Coach>
        }
      >
        <Coach>
          <p>Pas tout à fait.</p>
          <ul class="list-disc pl-6">
            <Show when={missing().length > 0}>
              <li>
                Aucun point n’est à sa place pour{' '}
                {missing().length > 1 ? 'les mesures' : 'la mesure'} {missing().join(', ')}.
              </li>
            </Show>
            <Show when={wrongBox().length > 0}>
              <li>
                Le rectangle d’incertitude n’a pas la bonne taille pour{' '}
                {wrongBox().length > 1 ? 'les mesures' : 'la mesure'} {wrongBox().join(', ')}
                {' '}: il s’étend de {tex`\Delta m`} de part et d’autre du point horizontalement, et
                de {tex`\Delta x`} verticalement.
              </li>
            </Show>
            <Show when={extra() > 0}>
              <li>
                {extra() > 1
                  ? `${extra()} points ne correspondent à aucune mesure.`
                  : 'Un point ne correspond à aucune mesure.'}
              </li>
            </Show>
          </ul>
          <p>Corrige ton graphique{' '}:</p>
        </Coach>
        <ctx.Self
          initialState={() => ({ points: ctx.inputs.points.map((point) => ({ ...point })) })}
        />
      </Show>
    )
  },
})
