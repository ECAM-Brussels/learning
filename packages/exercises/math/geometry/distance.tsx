import { Attempt, Board, Coach, Figure, type FigurePoint, PointInput } from '@learning/components'
import {
  createStep,
  expr,
  type Expression,
  fragment,
  gives,
  schemas,
  tex,
  type Vector,
} from '@learning/core'
import { Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { AxisLength } from './AxisLength.step.tsx'
import { NegativeHint, Pythagoras, sizeCheck, SquareHint } from './Pythagoras.step.tsx'

/** Whether a point can be drawn: its coordinates are numbers. */
export const drawable = (p: Vector | undefined) => !p || p.N().every(Number.isFinite)

/**
 * Two points on axes and a light grid: joined by a segment, or by an arrow named `vector`, such as `\vec v`.
 * With `triangle`, the right triangle whose hypotenuse they join, its sides parallel to the axes,
 * its right angle at the point with the abscissa of the second and the ordinate of the first;
 * with `legs`, the lengths of those sides.
 * `names` names the first point, the second and the right angle, none when left out.
 */
export function AxesFigure(props: {
  from: number[]
  to: number[]
  vector?: string
  names?: string
  triangle?: boolean
  legs?: boolean
}) {
  const A = (): FigurePoint => [props.from[0] ?? 0, props.from[1] ?? 0]
  const B = (): FigurePoint => [props.to[0] ?? 0, props.to[1] ?? 0]
  const C = (): FigurePoint => [B()[0], A()[1]]
  const triangle = () => props.triangle && A()[0] !== B()[0] && A()[1] !== B()[1]
  const name = (i: number) => props.names?.[i]
  return (
    <Figure
      fit={[[0, 0], A(), B()]}
      margin={1}
      wholeUnits
      unit={28}
      size={420}
      label="Repère orthonormé"
    >
      <Figure.Grid />
      <Figure.Axes />
      <Show when={triangle()}>
        <Figure.Polygon
          points={[A(), C(), B()]}
          open
          dashed
          names={[name(0), name(2), name(1)]}
          sides={
            props.legs
              ? [String(Math.abs(B()[0] - A()[0])), String(Math.abs(B()[1] - A()[1]))]
              : undefined
          }
        />
        <Figure.RightAngle at={C()} towards={[A(), B()]} size={8} />
      </Show>
      <Show when={props.vector} fallback={<Figure.Segment from={A()} to={B()} thick />}>
        {(vector) => <Figure.Arrow from={A()} to={B()} label={vector()} labelAwayFrom={C()} />}
      </Show>
      <Figure.Point
        at={A()}
        dot={!props.vector}
        name={triangle() ? undefined : name(0)}
        nameAwayFrom={[B()]}
      />
      <Figure.Point
        at={B()}
        dot={!props.vector}
        name={triangle() ? undefined : name(1)}
        nameAwayFrom={[A()]}
      />
    </Figure>
  )
}

/** How much of the figure is shown: the scaffolding, saved with the data, so that an answer tells what the student saw. */
export const scaffoldingEntries = {
  /** Whether the points are drawn in a coordinate system: by default, when their coordinates are numbers. */
  figure: v.optional(v.boolean()),
  /** Whether the right triangle whose hypotenuse joins them is drawn, its sides parallel to the axes. */
  triangle: v.optional(v.boolean(), false),
  /** Whether the sides of its right angle are labelled with their lengths. */
  legs: v.optional(v.boolean(), false),
}

/** The scaffolding with `figure` filled in when left out: drawn when the points can be. */
export const withFigure = <T extends { figure?: boolean }>(
  data: T,
  points: (Vector | undefined)[],
) => ({
  ...data,
  figure: data.figure ?? points.every(drawable),
})

/** What is wrong with the scaffolding, given the points to draw, if anything. */
export function scaffoldingIssue(
  data: { figure: boolean; triangle: boolean; legs: boolean },
  points: (Vector | undefined)[],
) {
  if (data.legs && !data.triangle) return 'The legs are labelled on a triangle: add triangle'
  if ((data.figure || data.triangle) && !points.every(drawable))
    return 'A figure needs numbers as coordinates: remove figure and triangle'
  if (data.triangle && !data.figure) return 'A triangle is drawn on a figure: remove figure={false}'
}

/** The two coordinates of a point, as expressions. */
const xy = (p: Vector) => [p.components[0]!, p.components[1]!] as const

/** The data of `RightAngleVertex`: two points with numbers as coordinates, not on a parallel to an axis. */
export const RightAngleVertexData = v.pipe(
  v.object({
    /** The coordinates of `A`, such as `['1', '-2']`. */
    A: schemas.point,
    /** The coordinates of `B`. */
    B: schemas.point,
  }),
  v.check(
    ({ A, B }) => drawable(A) && drawable(B),
    'RightAngleVertex draws its points: give numbers as coordinates',
  ),
  v.check(
    ({ A, B }) => A.N().every((a, i) => a !== B.N()[i]),
    'A and B on a parallel to an axis make no triangle: change a coordinate',
  ),
)

/** Whether `C` is the vertex of a right angle of `ABC` whose sides are parallel to the axes. */
const isRightAngleVertex = (A: number[], B: number[], C: number[]) =>
  (C[0] === B[0] && C[1] === A[1]) || (C[0] === A[0] && C[1] === B[1])

/** Whether `C` and `P` are on a parallel to an axis. */
const parallel = (C: number[], P: number[]) => C[0] === P[0] || C[1] === P[1]

/**
 * Asks the student to place `C` on a grid where `A` and `B` are drawn,
 * so that `ABC` is a right triangle at `C`, its sides `AC` and `BC` parallel to the axes:
 * the student builds the triangle that `CoordinatePythagoras` is about.
 * Both vertices are right; a function as children receives the student's in `inputs.C`.
 * After another point, the coach names the side that is not parallel to an axis, then the question again.
 * A step of `CoordinatePythagoras`'s remediation.
 *
 * @example
 * <RightAngleVertex id="c" A={['-1', '2']} B={['2', '6']} />
 */
export const RightAngleVertex = createStep({
  skill: 'geometry/distance',
  schema: {
    data: RightAngleVertexData,
    inputs: { C: v.tuple([v.number(), v.number()]) },
  },
  prompt: (ctx) => {
    const A = () => ctx.data.A.N() as [number, number]
    const B = () => ctx.data.B.N() as [number, number]
    const bounds = (i: 0 | 1) => [Math.min(0, A()[i], B()[i]) - 1, Math.max(0, A()[i], B()[i]) + 1]
    const right = () => {
      const C = ctx.draft.current.C
      return C !== undefined && isRightAngleVertex(A(), B(), C)
    }
    return (
      <>
        <p>
          Place le point {tex`C`} pour que le triangle {tex`ABC`} soit rectangle en {tex`C`}, ses
          côtés {tex`AC`} et {tex`BC`} parallèles aux axes.
        </p>
        <Attempt>
          <PointInput
            name="C"
            boundingBox={[bounds(0)[0]!, bounds(1)[1]!, bounds(0)[1]!, bounds(1)[0]!]}
            start={[Math.round((A()[0] + B()[0]) / 2), Math.round((A()[1] + B()[1]) / 2)]}
            value={ctx.draft.current.C}
            onChange={(C) => ctx.draft.set('C', C)}
            readOnly={ctx.draft.readOnly}
          >
            {(C) => (
              <>
                <Board.Polygon points={[A(), C, B()]} fillOpacity={0.1} />
                <Board.Point position={A()} name="A" fixed showInfobox={false} />
                <Board.Point position={B()} name="B" fixed showInfobox={false} />
                <Show when={right()}>
                  <Board.Angle
                    points={
                      (A()[0] - C.X()) * (B()[1] - C.Y()) - (A()[1] - C.Y()) * (B()[0] - C.X()) > 0
                        ? [A(), C, B()]
                        : [B(), C, A()]
                    }
                    radius={0.4}
                  />
                </Show>
              </>
            )}
          </PointInput>
        </Attempt>
      </>
    )
  },
  grade: (ctx) => isRightAngleVertex(ctx.data.A.N(), ctx.data.B.N(), ctx.inputs.C),
  feedback: (ctx) => {
    const at = (P: Vector) => ctx.inputs.C.every((c, i) => c === P.N()[i])
    return (
      <Show when={!ctx.correct}>
        <Coach>
          <Switch>
            <Match when={at(ctx.data.A) || at(ctx.data.B)}>
              {tex`C`} est confondu avec {tex`${at(ctx.data.A) ? 'A' : 'B'}`}, et il n'y a plus de
              triangle.
            </Match>
            <Match
              when={
                !parallel(ctx.inputs.C, ctx.data.A.N()) && !parallel(ctx.inputs.C, ctx.data.B.N())
              }
            >
              Ni {tex`AC`} ni {tex`BC`} n'est parallèle à un axe.
            </Match>
            <Match when={!parallel(ctx.inputs.C, ctx.data.A.N())}>
              Le côté {tex`AC`} n'est parallèle à aucun axe.
            </Match>
            <Match when={!parallel(ctx.inputs.C, ctx.data.B.N())}>
              Le côté {tex`BC`} n'est parallèle à aucun axe.
            </Match>
          </Switch>
        </Coach>
        <ctx.Self />
      </Show>
    )
  },
  name: 'math/geometry/CoordinatePythagoras/RightAngleVertex',
})

/** Along which axis `P` and `Q`, on a parallel to one, differ: 0 for the abscissas, 1 for the ordinates. */
const along = (P: number[], Q: number[]) => (P[0] === Q[0] ? 1 : 0)

/** The vertex of the right angle of the triangle whose hypotenuse joins `start` and `end`: the abscissa of `end`, the ordinate of `start`. */
const corner = (start: Vector, end: Vector) => [end.N()[0]!, start.N()[1]!]

/** The length of the side of the right angle from `P` to the vertex `C`, parallel to an axis. */
const leg = (P: Vector, C: number[]) =>
  String(Math.abs(P.N()[along(P.N(), C)]! - C[along(P.N(), C)]!))

/**
 * The sides of the right angle at `vertex.C`, each a step `AxisLength`, then `AB` by `Pythagoras`:
 * `vertex.C` is the student's when they placed it.
 */
const legsAndHypotenuse = fragment<{ start: Vector; end: Vector; vertex: { C: number[] } }>((g) =>
  g
    .ask(AxisLength, ({ start, vertex }) => ({ names: 'AC', P: start, Q: vertex.C.map(String) }))
    .say(() => "Puis l'autre côté de l'angle droit.")
    .ask(AxisLength, ({ end, vertex }) => ({ names: 'CB', P: vertex.C.map(String), Q: end }))
    .use(hypotenuse),
)

/** `AB` by `Pythagoras`, the sides of the right angle at `vertex.C` known. */
const hypotenuse = fragment<{ start: Vector; end: Vector; vertex: { C: number[] } }>((g) =>
  g
    .say(() => <>Reste l'hypoténuse {tex`AB`}.</>)
    .ask(Pythagoras, ({ start, end, vertex }) => ({
      a: leg(end, vertex.C),
      b: leg(start, vertex.C),
      vertices: 'ABC',
    })),
)

/**
 * The right triangle whose hypotenuse joins `start` (`A`) and `end` (`B`), built as far as the figure doesn't show it yet,
 * in the remediation of `CoordinatePythagoras` and `VectorNorm`:
 * the student places the vertex of the right angle (`RightAngleVertex`), unless the triangle is drawn,
 * finds the sides of the right angle (`AxisLength`), unless labelled, then `AB` by `Pythagoras`.
 * With letters as coordinates, nothing is drawn: the coach gives `C`, and `Pythagoras` follows.
 */
export const buildRightTriangle = fragment<{
  start: Vector
  end: Vector
  triangle: boolean
  legs: boolean
}>((g) =>
  g.choose([
    {
      name: 'letters',
      when: ({ start, end }) => !drawable(start) || !drawable(end),
      steps: (b) =>
        b
          .say(({ start, end }) => (
            <>
              Le triangle {tex`ABC`}, avec{' '}
              {tex`C\left(${end.components[0]}\,;\,${start.components[1]}\right)`}, est rectangle en{' '}
              {tex`C`}.
            </>
          ))
          .ask(Pythagoras, ({ start, end }) => ({
            a: end.subtract(start).absWhereKnown().components[1],
            b: end.subtract(start).absWhereKnown().components[0],
            vertices: 'ABC',
          })),
    },
    {
      name: 'place-vertex',
      when: ({ triangle }) => !triangle,
      steps: (b) =>
        b
          .say(() => <>Construisons le triangle rectangle d'hypoténuse {tex`AB`}.</>)
          .ask(RightAngleVertex, ({ start, end }) => ({ A: start, B: end }), 'vertex')
          .say(() => 'Calcule maintenant ses côtés.')
          .use(legsAndHypotenuse),
    },
    {
      name: 'legs',
      when: ({ legs }) => !legs,
      steps: (b) =>
        b
          .on('vertex', ({ start, end }) => ({ C: corner(start, end) }))
          .say(() => "Calculons les côtés de l'angle droit.")
          .use(legsAndHypotenuse),
    },
    {
      name: 'hypotenuse',
      steps: (b) => b.on('vertex', ({ start, end }) => ({ C: corner(start, end) })).use(hypotenuse),
    },
  ]),
)

/** A formula in the coordinates of `A` and `B`, such as `x_B - x_A`, with their values. */
function withCoordinates(data: { A: Vector; B: Vector }, latex: string) {
  const [x_A, y_A] = xy(data.A)
  const [x_B, y_B] = xy(data.B)
  return expr(latex).subs({ x_A, y_A, x_B, y_B })
}

/**
 * The frequent mistakes in the distance between two points, by name, for `CoordinatePythagoras` and the norm of a vector:
 * `points` reads the two points from the data, `answer` the distance from the inputs, `name` the distance's name.
 * Each is offered as the student computed it, « J'ai calculé (−3)² = −9 »,
 * with a tip that has them see the triangle instead.
 * A step lists those it needs, each with its examples: `{ ...distanceMistakes.rootForgotten, examples: […] }`.
 */
export function makeDistanceMistakes<Data, Inputs>(
  points: (data: Data) => readonly [Vector, Vector],
  answer: (inputs: Inputs) => Expression<'output'>,
  { name = () => 'AB', quantity }: { name?: (data: Data) => string; quantity?: string } = {},
) {
  const AB = (data: Data) => {
    const [A, B] = points(data)
    return B.subtract(A).norm()
  }
  const is =
    (values: (data: Data, A: Vector, B: Vector) => Expression<'output'>[]) =>
    (scope: Data & Inputs) => {
      const [A, B] = points(scope)
      return gives(answer(scope), values(scope, A, B), { except: AB(scope) })
    }
  const length = (A: Vector, B: Vector, dx: string, dy: string) =>
    withCoordinates({ A, B }, `\\sqrt{(${dx})^2 + (${dy})^2}`)
  // The square of a negative difference taken as negative: only when a difference is a negative number.
  const signed = (d: number) => (d < 0 ? -d * d : d * d)
  const negativeSquare = (data: Data) => {
    const [A, B] = points(data)
    const [dx, dy] = B.subtract(A).N()
    const negative = [dx, dy].find((d) => d !== undefined && d < 0)
    return dx !== undefined &&
      dy !== undefined &&
      negative !== undefined &&
      signed(dx) + signed(dy) > 0
      ? { negative, value: expr(signed(dx) + signed(dy)).sqrt() }
      : undefined
  }
  const origin = (point: 'A' | 'B') => ({
    name: `origin-${point}`,
    when: is((_, A, B) => [(point === 'A' ? A : B).norm()]),
    description: () => <>J'ai calculé la distance de l'origine à {tex`${point}`}</>,
    tip: () => (
      <>
        Place {tex`A`} et {tex`B`} sur une figure avant de calculer.
      </>
    ),
  })
  return {
    lengthsAdded: {
      name: 'lengths',
      when: is((_, A, B) => {
        const [AC, BC] = xy(B.subtract(A).absWhereKnown())
        return [AC.abs().add(BC.abs())]
      }),
      description: "J'ai additionné les différences de coordonnées au lieu de leurs carrés",
      tip: 'Dessine le triangle rectangle, puis écris Pythagore avec ses côtés.',
    },
    negativeSquare: {
      name: 'square',
      possible: (data: Data) => negativeSquare(data) !== undefined,
      when: is((data) => [negativeSquare(data)!.value]),
      description: (data: Data) => {
        const { negative } = negativeSquare(data)!
        return <>J'ai calculé {tex`(${negative})^2 = ${-negative * negative}`}</>
      },
      tip: "Dessiner le triangle t'aidera à éviter les erreurs de signe.",
    },
    coordinatesAdded: {
      name: 'sum',
      when: is((_, A, B) => [
        A.add(B).norm(),
        length(A, B, 'x_B + x_A', 'y_B - y_A'),
        length(A, B, 'x_B - x_A', 'y_B + y_A'),
      ]),
      description: "J'ai additionné des coordonnées au lieu de les soustraire",
      tip: 'Compte les carreaux de chaque côté du triangle sur la figure.',
    },
    rootForgotten: {
      name: 'root',
      when: is((data) => [expr('x^2').subs({ x: AB(data) })]),
      hint: (data: Data) => <SquareHint name={name(data)} />,
      description: "J'ai oublié la racine carrée",
      tip: sizeCheck,
    },
    originToB: origin('B'),
    originToA: origin('A'),
    negativeRoot: {
      name: 'negative',
      when: is((data) => [AB(data).negate()]),
      hint: () => <NegativeHint quantity={quantity} />,
      description: "J'ai gardé la racine carrée négative",
      tip: sizeCheck,
    },
  }
}
