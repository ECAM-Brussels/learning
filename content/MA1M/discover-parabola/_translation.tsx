import { Attempt, Board, Coach } from '@learning/components'
import { createStep, expr, tex } from '@learning/core'
import { createMemo, createSignal, Match, Switch } from 'solid-js'
import * as v from 'valibot'
import { gridPosition, moveInPlace } from './_drag'

/**
 * y = a(x − p)² + q beside y = ax²: sliders move the vertex from O to S = (p, q),
 * and the shape of the parabola doesn't change.
 */
export function TranslationFigure() {
  const [a, setA] = createSignal(1, { name: 'a' })
  const [p, setP] = createSignal(2, { name: 'p' })
  const [q, setQ] = createSignal(-3, { name: 'q' })
  const centered = createMemo(
    () => {
      const k = a()
      return (x: number) => k * x ** 2
    },
    { name: 'centered' },
  )
  const translated = createMemo(
    () => {
      const [k, h, v] = [a(), p(), q()]
      return (x: number) => k * (x - h) ** 2 + v
    },
    { name: 'translated' },
  )
  return (
    <Board axis grid boundingBox={[-8, 8, 8, -10]} class="size-100">
      <Board.Slider
        from={[-7, -7.5]}
        to={[-2, -7.5]}
        min={-3}
        max={3}
        value={a()}
        snapWidth={0.5}
        onChange={setA}
        name="a"
      />
      <Board.Slider
        from={[-7, -8.5]}
        to={[-2, -8.5]}
        min={-5}
        max={5}
        value={p()}
        snapWidth={1}
        onChange={setP}
        name="p"
      />
      <Board.Slider
        from={[-7, -9.5]}
        to={[-2, -9.5]}
        min={-5}
        max={5}
        value={q()}
        snapWidth={1}
        onChange={setQ}
        name="q"
      />
      <Board.Plot fn={centered()} strokeColor="#94a3b8" strokeWidth={2} dash={2} />
      <Board.Plot fn={translated()} strokeColor="#2563eb" strokeWidth={2} />
      <Board.Arrow from={[0, 0]} to={[p(), q()]} strokeColor="#64748b" dash={1} />
      <Board.Point position={[0, 0]} name="O" fixed />
      <Board.Point position={[p(), q()]} name="S" fixed />
    </Board>
  )
}

/**
 * The translation of a parabola: the student drags the vertex of y = ax² onto the vertex S
 * of the parabola of the equation, and the whole curve follows.
 */
export const TranslateParabola = createStep({
  schema: {
    data: { expr: 'expr' },
    inputs: { vertex: v.optional(v.tuple([v.number(), v.number()]), [0, 0]) },
  },
  compute: {
    asked: async ({ data }) => {
      const [, b, a] = await data.expr.coefficients('x')
      const h = expr('-b / (2a)').subs({ a: a!, b: b! }).simplify()
      const k = data.expr.subs({ x: h }).simplify()
      // The board needs numbers.
      const [aValue, hValue, kValue] = await Promise.all([a!.apply(), h.apply(), k.apply()])
      return { a: a!, h, k, numbers: { a: aValue.N(), h: hValue.N(), k: kValue.N() } }
    },
  },
  // Submitting the vertex where it starts is an answer too: without it, it would save nothing.
  initialState: () => ({ vertex: [0, 0] as [number, number] }),
  prompt: (ctx) => {
    const vertex = () => ctx.state.current.vertex ?? [0, 0]
    const curve = createMemo(
      () => {
        const [p, q] = vertex()
        const k = ctx.computed.numbers.a
        return (x: number) => k * (x - p) ** 2 + q
      },
      { name: 'curve' },
    )
    return (
      <>
        <p>
          Faites glisser la parabole d’équation{' '}
          {tex`y = ${expr('a x^2').subs({ a: ctx.computed.a }).simplify()}`} par son sommet,
          jusqu’au point {tex`S = (${ctx.computed.h}, ${ctx.computed.k})`}, sommet de la parabole{' '}
          {tex`y = ${ctx.data.expr}`}.
        </p>
        <Attempt>
          <Board axis grid boundingBox={[-8, 8, 8, -8]} class="size-100">
            <Board.Plot fn={curve()} strokeColor="#2563eb" strokeWidth={2} />
            <Board.Point
              position={[ctx.computed.numbers.h, ctx.computed.numbers.k]}
              name="S"
              fixed
            />
            {/* A and B of the centered parabola, a step left and right of the vertex: they move with it. */}
            <Board.Point
              position={[vertex()[0] - 1, vertex()[1] + ctx.computed.numbers.a]}
              name="A"
              fixed
            />
            <Board.Point
              position={[vertex()[0] + 1, vertex()[1] + ctx.computed.numbers.a]}
              name="B"
              fixed
            />
            <Board.Point
              position={vertex()}
              name=""
              snapToGrid
              fixed={ctx.state.readOnly}
              onDrag={(P) =>
                ctx.state.set('vertex', (previous) =>
                  previous ? moveInPlace(previous, gridPosition(P)) : gridPosition(P),
                )
              }
            />
          </Board>
        </Attempt>
      </>
    )
  },
  grade: (ctx) => [
    ctx.computed.h.isEqual(ctx.inputs.vertex[0]),
    ctx.computed.k.isEqual(ctx.inputs.vertex[1]),
  ],
  feedback: (ctx) => {
    // Simplified apart, each side keeps its form: y - 4 = -(x + 3)^2.
    const leftSide = () => expr('y - q').subs({ q: ctx.computed.k }).simplify()
    const rightSide = () =>
      expr('a (x - p)^2').subs({ a: ctx.computed.a, p: ctx.computed.h }).simplify()
    return (
      <Switch
        fallback={
          <>
            <Coach>
              Pas tout à fait. Le sommet de la parabole doit arriver en{' '}
              {tex`S = (${ctx.computed.h}, ${ctx.computed.k})`}. Réessaie{'\u00a0'}:
            </Coach>
            <ctx.Self />
          </>
        }
      >
        <Match when={ctx.correct}>
          <Coach>
            <p>
              Correct{'\u202f'}! En amenant le sommet de {tex`O`} en {tex`S`}, toute la parabole a
              glissé, sans changer de forme{'\u00a0'}: son équation devient
            </p>
            {tex`
            ${leftSide()} = ${rightSide()}
            `}
            <p>
              qui, développée, redonne {tex`y = ${ctx.data.expr}`}. Depuis le sommet {tex`S`}, on
              avance donc de 1 et la parabole {ctx.computed.numbers.a > 0 ? 'monte' : 'descend'} de{' '}
              {tex`${Math.abs(ctx.computed.numbers.a)}`}, comme depuis {tex`O`}.
            </p>
          </Coach>
        </Match>
      </Switch>
    )
  },
})

/**
 * The reverse of `TranslateParabola`: a parabola is drawn, and the student writes its equation,
 * from its vertex and the step that follows it.
 */
export const ParabolaEquation = createStep({
  schema: {
    data: { a: 'expr', p: 'expr', q: 'expr' },
    inputs: { attempt: 'expr' },
  },
  prompt: (ctx) => {
    const curve = createMemo(
      () => {
        const [a, p, q] = [ctx.data.a.N(), ctx.data.p.N(), ctx.data.q.N()]
        return (x: number) => a * (x - p) ** 2 + q
      },
      { name: 'curve' },
    )
    return (
      <>
        <p>Donnez une équation de la parabole ci-dessous.</p>
        <Board axis grid boundingBox={[-8, 8, 8, -8]} class="size-100">
          <Board.Plot fn={curve()} strokeColor="#2563eb" strokeWidth={2} />
        </Board>
        <Attempt>
          {tex`y =`} {ctx.inputs.attempt}
        </Attempt>
      </>
    )
  },
  grade: (ctx) =>
    ctx.inputs.attempt.isEqual(
      expr('a (x - p)^2 + q').subs({ a: ctx.data.a, p: ctx.data.p, q: ctx.data.q }),
    ),
  feedback: (ctx) => {
    const a = () => ctx.data.a.N()
    const p = () => ctx.data.p.N()
    const q = () => ctx.data.q.N()
    // Simplified apart, each side keeps its form: y - 4 = -(x + 3)^2.
    const leftSide = () => expr('y - q').subs({ q: ctx.data.q }).simplify()
    const rightSide = () => expr('a (x - p)^2').subs({ a: ctx.data.a, p: ctx.data.p }).simplify()
    const wrongSignOfP = createMemo(
      () =>
        ctx.inputs.attempt.isEqual(
          expr('a (x + p)^2 + q').subs({ a: ctx.data.a, p: ctx.data.p, q: ctx.data.q }),
        ),
      { name: 'wrongSignOfP' },
    )
    const wrongSignOfA = createMemo(
      () =>
        ctx.inputs.attempt.isEqual(
          expr('-a (x - p)^2 + q').subs({ a: ctx.data.a, p: ctx.data.p, q: ctx.data.q }),
        ),
      { name: 'wrongSignOfA' },
    )
    return (
      <Switch
        fallback={
          <Coach>
            <p>
              Pas tout à fait. Le sommet de cette parabole est {tex`S = (${p()}, ${q()})`}, et
              depuis {tex`S`}, en avançant de 1, elle {a() > 0 ? 'monte' : 'descend'} de{' '}
              {tex`${Math.abs(a())}`}
              {'\u00a0'}: {tex`a = ${a()}`}. Son équation est donc{'\u00a0'}:
            </p>
            {tex`
            ${leftSide()} = ${rightSide()}
            `}
          </Coach>
        }
      >
        <Match when={ctx.correct}>
          <Coach>
            <p>
              Correct{'\u202f'}! Le sommet est {tex`S = (${p()}, ${q()})`} et {tex`a = ${a()}`}, ce
              qui donne{'\u00a0'}:
            </p>
            {tex`
            ${leftSide()} = ${rightSide()}
            `}
          </Coach>
        </Match>
        <Match when={p() !== 0 && wrongSignOfP()}>
          <Coach>
            Pas tout à fait. Ta parabole a son sommet en {tex`x = ${-p()}`}
            {'\u00a0'}: pour un sommet en {tex`x = ${p()}`}, il faut{' '}
            {tex`${expr('(x - p)^2').subs({ p: ctx.data.p }).simplify()}`}, qui s'annule en{' '}
            {tex`x = ${p()}`}. Réessaie{'\u00a0'}:
          </Coach>
          <ctx.Self />
        </Match>
        <Match when={wrongSignOfA()}>
          <Coach>
            Pas tout à fait. Ta parabole est tournée vers le {a() > 0 ? 'bas' : 'haut'}, mais
            celle-ci est tournée vers le {a() > 0 ? 'haut' : 'bas'}
            {'\u00a0'}: le signe de {tex`a`} est à revoir. Réessaie{'\u00a0'}:
          </Coach>
          <ctx.Self />
        </Match>
      </Switch>
    )
  },
})
