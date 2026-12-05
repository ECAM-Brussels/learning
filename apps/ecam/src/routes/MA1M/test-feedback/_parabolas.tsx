import { Attempt, Board, Coach } from '@learning/components'
import { createStep, expr, tex } from '@learning/core'
import { ParabolaVertex } from '@learning/exercises/math/calculus/ParabolaVertex'
import { sample } from 'es-toolkit'
import { createMemo, Match, Switch } from 'solid-js'
import * as v from 'valibot'

export function randomParabola() {
  const a = sample([-2, -1, 1, 2])
  const b = sample([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5])
  const c = sample([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5])
  return { expr: expr('a (x - b)^2 + c').subs({ a, b, c }).expand() }
}

export const Vertex = () => <ParabolaVertex id="sommetparabole" data={randomParabola} />

/**
 * The opening of a parabola, without its translation: draw y = ax² around the origin.
 * O is fixed, and the student drags A and B, as in `DrawParabola`.
 */
export const CenteredParabola = createStep({
  name: 'MA1M/parabolas/centered-parabola',
  schema: {
    data: { a: 'expr' },
    inputs: {
      points: v.optional(v.array(v.tuple([v.number(), v.number()])), [
        [-1, 0],
        [1, 0],
      ]),
    },
  },
  prompt: (ctx) => {
    const points = () =>
      ctx.state.current.points ?? [
        [-1, 0],
        [1, 0],
      ]
    // The parabola through O, A and B, by Lagrange's formula: none if two share an abscissa.
    const curve = createMemo(
      () => {
        const p: [number, number][] = [[0, 0], ...points()]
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
          Tracez la parabole d’équation{' '}
          {tex`y = ${expr('a x^2').subs({ a: ctx.data.a }).simplify()}`}, de sommet {tex`O`}, en
          déplaçant les points {tex`A`} et {tex`B`}.
        </p>
        <Attempt>
          <Board axis grid boundingBox={[-8, 8, 8, -8]} class="h-100 w-100">
            <Board.Plot fn={curve()} strokeColor="#2563eb" strokeWidth={2} />
            <Board.Point position={[0, 0]} name="O" fixed />
            {[0, 1].map((i) => (
              <Board.Point
                position={points()[i] ?? [0, 0]}
                name={'AB'[i]}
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
  grade: (ctx) => [
    new Set([0, ...ctx.inputs.points.map(([x]) => x)]).size === 3,
    ...ctx.inputs.points.map(([x, y]) => expr('a x^2').subs({ a: ctx.data.a, x }).isEqual(y)),
  ],
  feedback: (ctx) => {
    const a = createMemo(async () => (await ctx.data.a.apply()).N(), { name: 'a' })
    const goesUp = () => a() > 0
    // The student's parabola is y = kx² when both points give the same k.
    const drawnOpening = () => {
      const points = ctx.inputs.points
      if (points.some(([x]) => x === 0)) return undefined
      const [k, ...others] = points.map(([x, y]) => y / x ** 2)
      return others.every((other) => Math.abs(other - k!) < 1e-9) ? k : undefined
    }
    return (
      <Switch
        fallback={
          <>
            <Coach>
              Pas tout à fait. Depuis le sommet {tex`O`}, avance de 1 vers la droite : comme{' '}
              {tex`y = a \cdot 1^2 = a`}, la parabole {goesUp() ? 'monte' : 'descend'} de{' '}
              {tex`${Math.abs(a())}`}. Elle passe donc par {tex`(1, ${a()})`}, et par symétrie par{' '}
              {tex`(-1, ${a()})`}. Réessaie :
            </Coach>
            <ctx.Self />
          </>
        }
      >
        <Match when={ctx.correct}>
          <Coach>
            Correct ! Depuis le sommet {tex`O`}, quand on avance de 1, vers la droite ou vers la
            gauche, la parabole {goesUp() ? 'monte' : 'descend'} de {tex`${Math.abs(a())}`} : c’est
            le rôle du coefficient {tex`a = ${a()}`}.
          </Coach>
        </Match>
        <Match when={drawnOpening() === -a()}>
          <Coach>
            Pas tout à fait. Ta parabole est tournée vers le {goesUp() ? 'bas' : 'haut'}, mais{' '}
            {tex`a = ${a()}`} est {goesUp() ? 'positif' : 'négatif'} : elle est tournée vers le{' '}
            {goesUp() ? 'haut' : 'bas'}. Réessaie :
          </Coach>
          <ctx.Self />
        </Match>
      </Switch>
    )
  },
})

/**
 * The translation of a parabola: the student drags the vertex of y = ax² onto the vertex S
 * of the parabola of the equation, and the whole curve follows.
 */
export const TranslateParabola = createStep({
  name: 'MA1M/parabolas/translate-parabola',
  schema: {
    data: { expr: 'expr' },
    inputs: { vertex: v.optional(v.tuple([v.number(), v.number()]), [0, 0]) },
  },
  prompt: (ctx) => {
    const a = () => ctx.data.expr.coeff('x', 2)
    const b = () => ctx.data.expr.coeff('x', 1)
    const xVertex = () => expr('-b / (2a)').subs({ a: a(), b: b() }).simplify()
    const yVertex = () => ctx.data.expr.subs({ x: xVertex() }).simplify()
    // The board needs numbers, which SymAPI computes.
    // All are read before the await: Solid can't follow what an async memo reads after it.
    const numbers = createMemo(
      async () => {
        const [aValue, x, y] = await Promise.all([
          a().apply(),
          xVertex().apply(),
          yVertex().apply(),
        ])
        return { a: aValue.N(), xVertex: x.N(), yVertex: y.N() }
      },
      { name: 'numbers' },
    )
    const vertex = () => ctx.state.current.vertex ?? [0, 0]
    const curve = createMemo(
      () => {
        const [p, q] = vertex()
        const k = numbers().a
        return (x: number) => k * (x - p) ** 2 + q
      },
      { name: 'curve' },
    )
    return (
      <>
        <p>
          Faites glisser la parabole d’équation{' '}
          {tex`y = ${expr('a x^2').subs({ a: a() }).simplify()}`} par son sommet, jusqu’au point{' '}
          {tex`S = (${xVertex()}, ${yVertex()})`}, sommet de la parabole {tex`y = ${ctx.data.expr}`}
          .
        </p>
        <Attempt>
          <Board axis grid boundingBox={[-8, 8, 8, -8]} class="h-100 w-100">
            <Board.Plot fn={curve()} strokeColor="#2563eb" strokeWidth={2} />
            <Board.Point position={[numbers().xVertex, numbers().yVertex]} name="S" fixed />
            {/* A and B of the centered parabola, a step left and right of the vertex: they move with it. */}
            <Board.Point position={[vertex()[0] - 1, vertex()[1] + numbers().a]} name="A" fixed />
            <Board.Point position={[vertex()[0] + 1, vertex()[1] + numbers().a]} name="B" fixed />
            <Board.Point
              position={vertex()}
              name=""
              snapToGrid
              fixed={ctx.state.readOnly}
              onDrag={(P) => ctx.state.set('vertex', [Math.round(P.X()), Math.round(P.Y())])}
            />
          </Board>
        </Attempt>
      </>
    )
  },
  grade: (ctx) => {
    const a = () => ctx.data.expr.coeff('x', 2)
    const b = () => ctx.data.expr.coeff('x', 1)
    const xVertex = () => expr('-b / (2a)').subs({ a: a(), b: b() }).simplify()
    const yVertex = () => ctx.data.expr.subs({ x: xVertex() }).simplify()
    return [xVertex().isEqual(ctx.inputs.vertex[0]), yVertex().isEqual(ctx.inputs.vertex[1])]
  },
  feedback: (ctx) => {
    const a = () => ctx.data.expr.coeff('x', 2)
    const b = () => ctx.data.expr.coeff('x', 1)
    const xVertex = () => expr('-b / (2a)').subs({ a: a(), b: b() }).simplify()
    const yVertex = () => ctx.data.expr.subs({ x: xVertex() }).simplify()
    // Simplified apart, each side keeps its form: y - 4 = -(x + 3)^2.
    const leftSide = () => expr('y - q').subs({ q: yVertex() }).simplify()
    const rightSide = () => expr('a (x - p)^2').subs({ a: a(), p: xVertex() }).simplify()
    const aValue = createMemo(async () => (await a().apply()).N(), { name: 'a' })
    return (
      <Switch
        fallback={
          <>
            <Coach>
              Pas tout à fait. Le sommet de la parabole doit arriver en{' '}
              {tex`S = (${xVertex()}, ${yVertex()})`}. Réessaie :
            </Coach>
            <ctx.Self />
          </>
        }
      >
        <Match when={ctx.correct}>
          <Coach>
            <p>
              Correct ! En amenant le sommet de {tex`O`} en {tex`S`}, toute la parabole a glissé,
              sans changer de forme : son équation devient
            </p>
            {tex`
            ${leftSide()} = ${rightSide()}
            `}
            <p>
              qui, développée, redonne {tex`y = ${ctx.data.expr}`}. Depuis le sommet {tex`S`}, on
              avance donc de 1 et la parabole {aValue() > 0 ? 'monte' : 'descend'} de{' '}
              {tex`${Math.abs(aValue())}`}, comme depuis {tex`O`}.
            </p>
          </Coach>
        </Match>
      </Switch>
    )
  },
})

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
    // Both are read before the await: Solid can't follow what an async memo reads after it.
    const vertex = createMemo(
      async () => {
        const [x, y] = await Promise.all([xVertex().apply(), yVertex().apply()])
        return [x.N(), y.N()] as const
      },
      { name: 'vertex' },
    )
    // The drawn parabola has the right vertex when each point is k(x − xV)² above it, for one k ≠ 0.
    const drawnVertexIsRight = createMemo(
      () => {
        const [xV, yV] = vertex()
        const points = ctx.inputs.points
        const away = points.find(([x]) => x !== xV)
        if (new Set(points.map(([x]) => x)).size < 3 || !away) return false
        const k = (away[1] - yV) / (away[0] - xV) ** 2
        return k !== 0 && points.every(([x, y]) => Math.abs(y - yV - k * (x - xV) ** 2) < 1e-9)
      },
      { name: 'drawnVertexIsRight' },
    )
    return (
      <Switch
        fallback={
          <>
            <Coach>
              Pas tout à fait. Pour tracer une parabole, commence par trouver son sommet :
            </Coach>
            <ParabolaVertex expr={ctx.data.expr}>
              <Coach>Maintenant que tu connais son sommet, trace à nouveau la parabole :</Coach>
              <ctx.Self />
            </ParabolaVertex>
          </>
        }
      >
        <Match when={ctx.correct}>
          <Coach>
            Correct ! Le sommet de cette parabole est le point {tex`(${xVertex()}, ${yVertex()})`},
            et le coefficient {tex`${a()}`} de {tex`x^2`} donne son ouverture.
          </Coach>
        </Match>
        <Match when={drawnVertexIsRight()}>
          <Coach>
            Pas tout à fait. Ton sommet est correct, mais pas l’ouverture de ta parabole. Oublions
            d’abord la translation :
          </Coach>
          <CenteredParabola a={a()}>
            <Coach>
              Toute parabole a cette forme, déplacée jusqu’à son sommet. Déplace-la jusqu’au sommet
              de ta parabole :
            </Coach>
            {/* The translated parabola is the one asked for: what follows the drawing comes next. */}
            <TranslateParabola expr={ctx.data.expr}>{ctx.next}</TranslateParabola>
          </CenteredParabola>
        </Match>
      </Switch>
    )
  },
})
