import { Attempt, Board, Coach } from '@learning/components'
import { createStep, expr, tex } from '@learning/core'
import { ParabolaVertex } from '@learning/exercises/math/calculus/ParabolaVertex'
import { sample } from 'es-toolkit'
import { createMemo, Show } from 'solid-js'
import * as v from 'valibot'

export function randomParabola() {
  const a = sample([-2, -1, 1, 2])
  const b = sample([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5])
  const c = sample([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5])
  return { expr: expr('a (x - b)^2 + c').subs({ a, b, c }).expand() }
}

export const Vertex = () => <ParabolaVertex id="sommetparabole" data={randomParabola} />

/**
 * Draw the parabola of a given equation by dragging three points of the grid:
 * the curve through them must be that parabola.
 * After a wrong answer, `ParabolaVertex` asks for its vertex.
 */
export const DrawParabola = createStep({
  name: 'MA1M/parabolas/draw-parabola',
  schema: {
    data: { expr: 'expr' },
    inputs: {
      points: v.optional(v.array(v.tuple([v.number(), v.number()])), [
        [-1, 1],
        [0, 0],
        [1, 1],
      ]),
    },
  },
  prompt: (ctx) => {
    const points = () =>
      ctx.state.current.points ?? [
        [-1, 1],
        [0, 0],
        [1, 1],
      ]
    // The parabola through the three points, by Lagrange's formula: none if two share an abscissa.
    const curve = createMemo(
      () => {
        const p = points()
        return (x: number) =>
          p.reduce(
            (sum, [xi, yi], i) =>
              sum +
              yi *
                p.reduce(
                  (product, [xj], j) => (i === j ? product : (product * (x - xj)) / (xi - xj)),
                  1,
                ),
            0,
          )
      },
      { name: 'curve' },
    )
    return (
      <>
        <p>
          Tracez la parabole d’équation {tex`y = ${ctx.data.expr}`} en déplaçant les trois points.
        </p>
        <Attempt>
          <Board axis grid boundingBox={[-8, 8, 8, -8]} class="h-100 w-100">
            <Board.Plot fn={curve()} strokeColor="#2563eb" strokeWidth={2} />
            {[0, 1, 2].map((i) => (
              <Board.Point
                position={points()[i] ?? [0, 0]}
                name={'ABC'[i]}
                snapToGrid
                fixed={ctx.state.readOnly}
                onDrag={(P) =>
                  ctx.state.set('points', (previous) => {
                    const next = [...(previous ?? points())]
                    // While dragging, JSXGraph reports the position before snapping it to the grid.
                    next[i] = [Math.round(P.X()), Math.round(P.Y())]
                    return next
                  })
                }
              />
            ))}
          </Board>
        </Attempt>
      </>
    )
  },
  // Three points of distinct abscissas determine one parabola:
  // it is the right one when the three points lie on it.
  grade: (ctx) => [
    new Set(ctx.inputs.points.map(([x]) => x)).size === 3,
    ...ctx.inputs.points.map(([x, y]) => ctx.data.expr.subs({ x }).isEqual(y)),
  ],
  feedback: (ctx) => {
    const a = () => ctx.data.expr.coeff('x', 2)
    const b = () => ctx.data.expr.coeff('x', 1)
    const xVertex = () => expr('-b / (2a)').subs({ a: a(), b: b() }).simplify()
    const yVertex = () => ctx.data.expr.subs({ x: xVertex() }).simplify()
    return (
      <Show
        when={!ctx.correct}
        fallback={
          <Coach>
            Correct ! Le sommet de cette parabole est le point {tex`(${xVertex()}, ${yVertex()})`},
            et le coefficient {tex`${a()}`} de {tex`x^2`} donne son ouverture.
          </Coach>
        }
      >
        <Coach>Pas tout à fait. Pour tracer une parabole, commence par trouver son sommet :</Coach>
        <ParabolaVertex expr={ctx.data.expr}>
          <Coach>Maintenant que tu connais son sommet, trace à nouveau la parabole :</Coach>
          <ctx.Self />
        </ParabolaVertex>
      </Show>
    )
  },
})
