import { Attempt, Board, Coach } from '@learning/components'
import { createStep, expr, tex } from '@learning/core'
import { ParabolaVertex } from '@learning/exercises/math/calculus/ParabolaVertex'
import { createMemo, Match, Switch } from 'solid-js'
import * as v from 'valibot'
import { CenteredParabola } from './_centered-parabola'
import { gridPosition, moveInPlace } from './_drag'
import { TranslateParabola } from './_translation'

/** Where the three points start. */
const start: [number, number][] = [
  [-1, 1],
  [0, 0],
  [1, 1],
]

/**
 * Draw the parabola of a given equation by dragging three points of the grid:
 * the curve through them must be that parabola.
 * After a wrong answer, `ParabolaVertex` asks for its vertex.
 */
export const DrawParabola = createStep({
  schema: {
    data: { expr: 'expr' },
    inputs: {
      points: v.optional(v.array(v.tuple([v.number(), v.number()])), start),
    },
  },
  compute: {
    asked: async ({ data }) => {
      const [, b, a] = await data.expr.coefficients('x')
      const h = expr('-b / (2a)').subs({ a: a!, b: b! }).simplify()
      const k = data.expr.subs({ x: h }).simplify()
      const [hValue, kValue] = await Promise.all([h.apply(), k.apply()])
      return { a: a!, h, k, vertex: [hValue.N(), kValue.N()] as const }
    },
    // The drawn parabola has the right vertex when each point is k(x − xV)² above it, for one k ≠ 0.
    answered: ({ inputs, vertex: [xV, yV] }) => {
      const points = inputs.points
      const away = points.find(([x]) => x !== xV)
      if (new Set(points.map(([x]) => x)).size < 3 || !away) return { drawnVertexIsRight: false }
      const k = (away[1] - yV) / (away[0] - xV) ** 2
      return {
        drawnVertexIsRight:
          k !== 0 && points.every(([x, y]) => Math.abs(y - yV - k * (x - xV) ** 2) < 1e-9),
      }
    },
  },
  // Submitting the points where they start is an answer too: without them, it would save nothing.
  initialState: () => ({ points: start.map(([x, y]): [number, number] => [x, y]) }),
  prompt: (ctx) => {
    const points = () => ctx.state.current.points ?? start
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
          <Board axis grid boundingBox={[-8, 8, 8, -8]} class="size-100">
            <Board.Plot fn={curve()} strokeColor="#2563eb" strokeWidth={2} />
            {[0, 1, 2].map((i) => (
              <Board.Point
                position={points()[i] ?? [0, 0]}
                name={'ABC'[i]}
                snapToGrid
                fixed={ctx.state.readOnly}
                onDrag={(P) =>
                  ctx.state.set('points', (previous) => {
                    const next = previous ?? points().map(([x, y]): [number, number] => [x, y])
                    const point = next[i]
                    if (point) moveInPlace(point, gridPosition(P))
                    else next[i] = gridPosition(P)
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
  feedback: (ctx) => (
    <Switch
      fallback={
        <>
          <Coach>
            Pas tout à fait. Pour tracer une parabole, commence par trouver son sommet{'\u00a0'}:
          </Coach>
          <ParabolaVertex expr={ctx.data.expr}>
            <Coach>
              Maintenant que tu connais son sommet, trace à nouveau la parabole{'\u00a0'}:
            </Coach>
            <ctx.Self />
          </ParabolaVertex>
        </>
      }
    >
      <Match when={ctx.correct}>
        <Coach>
          Correct{'\u202f'}! Le sommet de cette parabole est le point{' '}
          {tex`(${ctx.computed.h}, ${ctx.computed.k})`}, et le coefficient {tex`${ctx.computed.a}`}{' '}
          de {tex`x^2`} donne son ouverture.
        </Coach>
      </Match>
      <Match when={ctx.computed.drawnVertexIsRight}>
        <Coach>
          Pas tout à fait. Ton sommet est correct, mais pas l’ouverture de ta parabole. Oublions
          d’abord la translation{'\u00a0'}:
        </Coach>
        <CenteredParabola a={ctx.computed.a}>
          <Coach>
            La parabole demandée a exactement la même forme que{' '}
            {tex`y = ${expr('a x^2').subs({ a: ctx.computed.a }).simplify()}`}
            {'\u00a0'}: il suffit de la translater pour que son sommet arrive en{' '}
            {tex`S = (${ctx.computed.h}, ${ctx.computed.k})`}.
          </Coach>
          {/* The translated parabola is the one asked for: what follows the drawing comes next. */}
          <TranslateParabola expr={ctx.data.expr}>{ctx.next}</TranslateParabola>
        </CenteredParabola>
      </Match>
    </Switch>
  ),
})
