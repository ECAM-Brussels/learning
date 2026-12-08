import { Attempt, Board, Coach } from '@learning/components'
import { createStep, expr, tex } from '@learning/core'
import { createMemo, createSignal, Match, Switch } from 'solid-js'
import * as v from 'valibot'
import { gridPosition, moveInPlace } from './_drag'

/**
 * The parabola y = ax², with a slider for a:
 * from the vertex O, one step to the right or to the left, the parabola goes up by a.
 */
export function OpeningFigure() {
  const [a, setA] = createSignal(1, { name: 'a' })
  const curve = createMemo(
    () => {
      const k = a()
      return (x: number) => k * x ** 2
    },
    { name: 'curve' },
  )
  return (
    <Board axis grid boundingBox={[-6, 8, 6, -8]} class="h-100 w-100">
      <Board.Slider
        from={[-5, -6.5]}
        to={[-1, -6.5]}
        min={-3}
        max={3}
        value={a()}
        snapWidth={0.5}
        onChange={setA}
        name="a"
      />
      <Board.Plot fn={curve()} strokeColor="#2563eb" strokeWidth={2} />
      <Board.Arrow from={[0, 0]} to={[1, 0]} strokeColor="#64748b" />
      <Board.Arrow from={[1, 0]} to={[1, a()]} strokeColor="#dc2626" />
      <Board.Point position={[0, 0]} name="O" fixed />
      <Board.Point position={[1, a()]} name="P" fixed />
      <Board.Point position={[-1, a()]} name="P'" fixed />
    </Board>
  )
}

/** Where A and B start. */
const start: [number, number][] = [
  [-1, 0],
  [1, 0],
]

/**
 * The opening of a parabola, without its translation: draw y = ax² around the origin.
 * O is fixed, and the student drags A and B, as in `DrawParabola`.
 */
export const CenteredParabola = createStep({
  name: 'MA1M/parabolas/centered-parabola',
  schema: {
    data: { a: 'expr' },
    inputs: {
      points: v.optional(v.array(v.tuple([v.number(), v.number()])), start),
    },
  },
  // Submitting the points where they start is an answer too: without them, it would save nothing.
  initialState: () => ({ points: start.map(([x, y]): [number, number] => [x, y]) }),
  prompt: (ctx) => {
    const points = () => ctx.state.current.points ?? start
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
              Pas tout à fait. Depuis le sommet {tex`O`}, avance de 1 vers la droite{'\u00a0'}:
              comme {tex`y = a \cdot 1^2 = a`}, la parabole {goesUp() ? 'monte' : 'descend'} de{' '}
              {tex`${Math.abs(a())}`}. Elle passe donc par {tex`(1, ${a()})`}, et par symétrie par{' '}
              {tex`(-1, ${a()})`}. Réessaie{'\u00a0'}:
            </Coach>
            <ctx.Self />
          </>
        }
      >
        <Match when={ctx.correct}>
          <Coach>
            Correct{'\u202f'}! Depuis le sommet {tex`O`}, quand on avance de 1, vers la droite ou
            vers la gauche, la parabole {goesUp() ? 'monte' : 'descend'} de {tex`${Math.abs(a())}`}
            {'\u00a0'}: c’est le rôle du coefficient {tex`a = ${a()}`}.
          </Coach>
        </Match>
        <Match when={drawnOpening() === -a()}>
          <Coach>
            Pas tout à fait. Ta parabole est tournée vers le {goesUp() ? 'bas' : 'haut'}, mais{' '}
            {tex`a = ${a()}`} est {goesUp() ? 'positif' : 'négatif'}
            {'\u00a0'}: elle est tournée vers le {goesUp() ? 'haut' : 'bas'}. Réessaie{'\u00a0'}:
          </Coach>
          <ctx.Self />
        </Match>
      </Switch>
    )
  },
})

/**
 * The reverse of `CenteredParabola`: the parabola y = ax² is drawn, and the student reads a.
 */
export const ReadOpening = createStep({
  name: 'MA1M/parabolas/read-opening',
  schema: {
    data: { a: 'expr' },
    inputs: { attempt: 'expr' },
  },
  prompt: (ctx) => {
    const curve = createMemo(
      () => {
        const k = ctx.data.a.N()
        return (x: number) => k * x ** 2
      },
      { name: 'curve' },
    )
    return (
      <>
        <p>
          La parabole ci-dessous a pour équation {tex`y = ax^2`}. Que vaut {tex`a`}
          {'\u202f'}?
        </p>
        <Board axis grid boundingBox={[-6, 8, 6, -8]} class="h-100 w-100">
          <Board.Plot fn={curve()} strokeColor="#2563eb" strokeWidth={2} />
          <Board.Point position={[0, 0]} name="O" fixed />
        </Board>
        <Attempt>
          {tex`a =`} {ctx.inputs.attempt}
        </Attempt>
      </>
    )
  },
  grade: (ctx) => ctx.inputs.attempt.isEqual(ctx.data.a),
  feedback: (ctx) => {
    const a = () => ctx.data.a.N()
    const isOpposite = createMemo(
      () => ctx.inputs.attempt.isEqual(expr('-a').subs({ a: ctx.data.a })),
      { name: 'isOpposite' },
    )
    return (
      <Switch
        fallback={
          <Coach>
            Pas tout à fait. Depuis le sommet {tex`O`}, avance de 1 vers la droite{'\u00a0'}: la
            parabole {a() > 0 ? 'monte' : 'descend'} de {tex`${Math.abs(a())}`}, donc{' '}
            {tex`a = ${a()}`}.
          </Coach>
        }
      >
        <Match when={ctx.correct}>
          <Coach>
            Correct{'\u202f'}! Depuis le sommet {tex`O`}, en avançant de 1, la parabole{' '}
            {a() > 0 ? 'monte' : 'descend'} de {tex`${Math.abs(a())}`}
            {'\u00a0'}: {tex`a = ${a()}`}.
          </Coach>
        </Match>
        <Match when={isOpposite()}>
          <Coach>
            Pas tout à fait. Attention au signe{'\u00a0'}: la parabole est tournée vers le{' '}
            {a() > 0 ? 'haut' : 'bas'}, donc {tex`a`} est {a() > 0 ? 'positif' : 'négatif'}.
            Réessaie{'\u00a0'}:
          </Coach>
          <ctx.Self />
        </Match>
      </Switch>
    )
  },
})
