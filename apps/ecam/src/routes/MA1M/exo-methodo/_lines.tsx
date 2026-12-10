import { Attempt, Board, Coach } from '@learning/components'
import { createStep } from '@learning/core'
import type { JSX } from '@solidjs/web'
import { For, Show } from 'solid-js'
import * as v from 'valibot'

/**
 * The measurements of the table with their uncertainty boxes, fixed,
 * for the steps that draw on them; `children` adds to the figure.
 */
export function BoxesFigure(props: {
  measures: { m: number; dm: number; x: number }[]
  dx: number
  children?: JSX.Element
}) {
  const right = () => Math.max(...props.measures.map((measure) => measure.m)) * 1.15 + 20
  const top = () => Math.max(...props.measures.map((measure) => measure.x)) * 1.2 + 2
  return (
    <Board
      axis
      grid
      boundingBox={[-0.06 * right(), top(), right(), -0.08 * top()]}
      class="h-120 w-180"
    >
      <Board.Text position={[0.9 * right(), 0.05 * top()]} content="m (g)" />
      <Board.Text position={[0.02 * right(), 0.95 * top()]} content="x (cm)" />
      <For each={props.measures}>
        {(measure) => (
          <>
            <Board.Polygon
              points={[
                [measure.m - measure.dm, measure.x - props.dx],
                [measure.m + measure.dm, measure.x - props.dx],
                [measure.m + measure.dm, measure.x + props.dx],
                [measure.m - measure.dm, measure.x + props.dx],
              ]}
              fixed
              highlight={false}
              fillColor="#2563eb"
              fillOpacity={0.1}
              borders={{ strokeColor: '#2563eb', fixed: true, highlight: false }}
            />
            <Board.Point position={[measure.m, measure.x]} name="" size={2} color="#2563eb" fixed />
          </>
        )}
      </For>
      {props.children}
    </Board>
  )
}

/**
 * Hooke's law, second step, on the boxes of the first:
 * two lines that enclose every box, the upper one through upper-left corners
 * and the lower one through lower-right corners.
 * Each line is drawn through two handles, which snap to 5 g and 1 mm, as the corners do.
 */
export const HookeLines = createStep({
  name: 'MA1M/methodology/hooke-lines',
  schema: {
    data: {
      measures: v.array(v.object({ m: v.number(), dm: v.number(), x: v.number() })),
      dx: v.number(),
    },
    inputs: {
      upper: v.optional(v.array(v.tuple([v.number(), v.number()]))),
      lower: v.optional(v.array(v.tuple([v.number(), v.number()]))),
    },
  },
  // Both lines start horizontal, the upper one above the boxes and the lower one under them.
  initialState: (data) => {
    const last = Math.max(...data.measures.map((measure) => measure.m))
    const highest = Math.ceil(Math.max(...data.measures.map((measure) => measure.x)) + data.dx)
    const start = (x: number): [number, number][] => [
      [0, x],
      [last, x],
    ]
    return { upper: start(highest + 1), lower: start(0) }
  },
  prompt: (ctx) => {
    const snap = (value: number, step: number) =>
      Number((Math.round(value / step) * step).toFixed(2))
    const handles = (line: 'upper' | 'lower') => ctx.state.current[line] ?? []
    // Copies, so that the line follows each coordinate: a drag changes them in place.
    const ends = (line: 'upper' | 'lower'): [[number, number], [number, number]] => {
      const [[m1, x1] = [0, 0], [m2, x2] = [1, 0]] = handles(line)
      return [
        [m1, x1],
        [m2, x2],
      ]
    }
    const move = (line: 'upper' | 'lower', j: number, P: { X(): number; Y(): number }) =>
      ctx.state.set(line, (previous) => {
        const handle = previous?.[j]
        if (handle) {
          handle[0] = snap(P.X(), 5)
          handle[1] = snap(P.Y(), 0.1)
        }
        return previous
      })
    const lines = [
      { line: 'upper', color: '#dc2626' },
      { line: 'lower', color: '#16a34a' },
    ] as const
    return (
      <>
        <p>
          Trace deux droites qui encadrent toutes les mesures{' '}: la droite rouge passe par des
          coins supérieurs gauches des rectangles d’incertitude, la droite verte par des coins
          inférieurs droits, et chaque rectangle doit se trouver entre les deux. Déplace les deux
          points de chaque droite.
        </p>
        <Attempt>
          <BoxesFigure measures={ctx.data.measures} dx={ctx.data.dx}>
            <For each={lines}>
              {({ line, color }) => (
                <>
                  <Board.Line
                    points={ends(line)}
                    strokeColor={color}
                    strokeWidth={2}
                    fixed
                    highlight={false}
                  />
                  <For each={[0, 1]}>
                    {(j) => (
                      <Board.Point
                        position={handles(line)[j] ?? [0, 0]}
                        name=""
                        size={4}
                        color={color}
                        snapToGrid
                        snapSizeX={5}
                        snapSizeY={0.1}
                        fixed={ctx.state.readOnly}
                        onDrag={(P) => move(line, j, P)}
                      />
                    )}
                  </For>
                </>
              )}
            </For>
          </BoxesFigure>
        </Attempt>
      </>
    )
  },
  // A line is right when it passes through two of its corners and leaves every box on its side.
  grade: (ctx) => {
    const dx = ctx.data.dx
    const corners = ctx.data.measures.flatMap(({ m, dm, x }) => [
      [m - dm, x - dx],
      [m + dm, x - dx],
      [m + dm, x + dx],
      [m - dm, x + dx],
    ])
    const upperLeft = ctx.data.measures.map(({ m, dm, x }) => [m - dm, x + dx])
    const lowerRight = ctx.data.measures.map(({ m, dm, x }) => [m + dm, x - dx])
    const height = (line: [number, number][], m: number) => {
      const [[m1, x1] = [0, 0], [m2, x2] = [0, 0]] = line
      return x1 + ((x2 - x1) / (m2 - m1)) * (m - m1)
    }
    const through = (line: [number, number][], points: number[][]) =>
      points.filter(([m = 0, x = 0]) => Math.abs(x - height(line, m)) < 0.05).length >= 2
    const upper = ctx.inputs.upper ?? []
    const lower = ctx.inputs.lower ?? []
    return [
      through(upper, upperLeft) && corners.every(([m = 0, x = 0]) => x <= height(upper, m) + 0.05),
      through(lower, lowerRight) && corners.every(([m = 0, x = 0]) => x >= height(lower, m) - 0.05),
    ]
  },
  feedback: (ctx) => {
    const dx = () => ctx.data.dx
    const height = (line: [number, number][], m: number) => {
      const [[m1, x1] = [0, 0], [m2, x2] = [0, 0]] = line
      return x1 + ((x2 - x1) / (m2 - m1)) * (m - m1)
    }
    const upper = () => ctx.inputs.upper ?? []
    const lower = () => ctx.inputs.lower ?? []
    // How many upper-left, or lower-right, corners each line passes through.
    const upperThrough = () =>
      ctx.data.measures.filter(
        ({ m, dm, x }) => Math.abs(x + dx() - height(upper(), m - dm)) < 0.05,
      ).length
    const lowerThrough = () =>
      ctx.data.measures.filter(
        ({ m, dm, x }) => Math.abs(x - dx() - height(lower(), m + dm)) < 0.05,
      ).length
    // The measurements whose box crosses a line: its highest corner above the upper one,
    // or its lowest under the lower one.
    const aboveUpper = () =>
      ctx.data.measures.flatMap(({ m, dm, x }, i) =>
        [m - dm, m + dm].some((corner) => x + dx() > height(upper(), corner) + 0.05) ? [i + 1] : [],
      )
    const underLower = () =>
      ctx.data.measures.flatMap(({ m, dm, x }, i) =>
        [m - dm, m + dm].some((corner) => x - dx() < height(lower(), corner) - 0.05) ? [i + 1] : [],
      )
    const measures = (numbers: number[]) =>
      `${numbers.length > 1 ? 'des mesures' : 'de la mesure'} ${numbers.join(', ')}`
    return (
      <Show
        when={!ctx.correct}
        fallback={
          <Coach>Correct{' '}! Toutes les mesures sont comprises entre tes deux droites.</Coach>
        }
      >
        <Coach>
          <p>Pas tout à fait.</p>
          <ul class="list-disc pl-6">
            <Show when={upperThrough() < 2}>
              <li>Ta droite rouge ne passe pas par deux coins supérieurs gauches.</li>
            </Show>
            <Show when={aboveUpper().length > 0}>
              <li>Le rectangle {measures(aboveUpper())} dépasse au-dessus de ta droite rouge.</li>
            </Show>
            <Show when={lowerThrough() < 2}>
              <li>Ta droite verte ne passe pas par deux coins inférieurs droits.</li>
            </Show>
            <Show when={underLower().length > 0}>
              <li>Le rectangle {measures(underLower())} dépasse sous ta droite verte.</li>
            </Show>
          </ul>
          <p>Corrige tes droites{' '}:</p>
        </Coach>
        <ctx.Self
          initialState={() => ({
            upper: upper().map(([m, x]): [number, number] => [m, x]),
            lower: lower().map(([m, x]): [number, number] => [m, x]),
          })}
        />
      </Show>
    )
  },
})
