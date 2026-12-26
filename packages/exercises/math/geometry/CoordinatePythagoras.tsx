import { Attempt, Board, Coach, Figure, type FigurePoint, PointInput } from '@learning/components'
import {
  createStep,
  expr,
  type Expression,
  feedback,
  fragment,
  gives,
  schemas,
  tex,
  vector,
  type Vector,
} from '@learning/core'
import { Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { NegativeHint, Pythagoras, sizeCheck, SquareHint } from './Pythagoras'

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

/**
 * The data of `CoordinatePythagoras`: two points and the scaffolding,
 * then, filled in once, the vertex `C` of the right angle and the lengths of the triangle.
 */
export const CoordinatePythagorasData = v.pipe(
  v.object({
    /** The coordinates of `A`, such as `['1', '-2']`. */
    A: schemas.point,
    /** The coordinates of `B`. */
    B: schemas.point,
    ...scaffoldingEntries,
  }),
  v.transform((data) => withFigure(data, [data.A, data.B])),
  v.rawCheck(({ dataset, addIssue }) => {
    const message =
      dataset.typed && scaffoldingIssue(dataset.value, [dataset.value.A, dataset.value.B])
    if (message) addIssue({ message })
  }),
  v.check(
    ({ A, B }) => A.N().every((a, i) => a !== B.N()[i]),
    'A and B on a parallel to an axis make no triangle: change a coordinate',
  ),
  v.transform((data) => {
    const [, yA] = xy(data.A)
    const [xB] = xy(data.B)
    // Only squared, by Pythagoras: c - a rather than |c - a| when the coordinates are letters.
    const [AC, BC] = xy(data.B.subtract(data.A).absWhereKnown())
    return { ...data, C: vector([xB, yA]), AC, BC, AB: data.B.subtract(data.A).norm() }
  }),
)

/** The names of the coordinate that changes along a segment parallel to an axis. */
const axes = [
  { coordinate: 'abscisses', axis: "l'axe des abscisses", letter: 'x' },
  { coordinate: 'ordonnées', axis: "l'axe des ordonnées", letter: 'y' },
] as const

/**
 * The data of `AxisLength`: the names of two points, such as `AC`, and their coordinates,
 * then, filled in once, the coordinate that differs and the length.
 */
export const AxisLengthData = v.pipe(
  v.object({
    /** The names of the two points, `AC`. */
    names: v.pipe(v.string(), v.regex(/^[A-Z]{2}$/, 'Name the two points, such as AC')),
    /** The coordinates of the first point. */
    P: schemas.point,
    /** The coordinates of the second. */
    Q: schemas.point,
  }),
  v.rawTransform(({ dataset: { value }, addIssue, NEVER }) => {
    const p = value.P.N()
    const q = value.Q.N()
    const differ = [0, 1].filter((i) => p[i] !== q[i])
    if (differ.length !== 1) {
      addIssue({ message: 'The two points of AxisLength are on a parallel to an axis' })
      return NEVER
    }
    const i = differ[0] as 0 | 1
    const [from, to] = [value.P.components[i]!, value.Q.components[i]!]
    const expected = value.Q.subtract(value.P).abs().components[i]!
    return { ...value, axis: i, from, to, expected }
  }),
)

/**
 * Asks for the length of a segment parallel to an axis, given the coordinates of its ends:
 * the difference of the coordinate that changes, the larger minus the smaller.
 * After the coordinates subtracted the wrong way, a hint, and the question again;
 * after any other answer, or a second near miss, the coach says where both points are on the axis,
 * then the question again, and, once right, which mistake the first answer came from, with a tip.
 * A step of `CoordinatePythagoras`'s remediation.
 *
 * @example
 * <AxisLength id="ac" names="AC" P={['1', '-2']} Q={['4', '-2']} />
 */
export const AxisLength = createStep({
  skill: 'geometry/distance',
  schema: {
    data: AxisLengthData,
    inputs: { length: 'exact' },
  },
  prompt: (ctx) => (
    <>
      <p>
        On donne {tex`${ctx.data.names[0]}${ctx.data.P.coordinates()}`} et{' '}
        {tex`${ctx.data.names[1]}${ctx.data.Q.coordinates()}`}. Calcule la longueur{' '}
        {tex`${ctx.data.names}`}.
      </p>
      <Attempt>
        {tex`${ctx.data.names} =`} {ctx.fields.length}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.inputs.length.isEqual(ctx.data.expected),
  feedback: feedback({
    answer: ({ expected }) => ({ length: expected }),
    mistakes: [
      {
        name: 'added',
        when: ({ length, from, to }) => length.isEqual(to.add(from).abs()),
        choice: ({ axis }) => `J'ai additionné les ${axes[axis].coordinate}`,
        tip: 'Compte les carreaux entre les deux points sur la figure.',
        examples: [{ names: 'AC', P: ['1', '-2'], Q: ['4', '-2'], length: '5' }],
      },
      {
        name: 'reversed',
        when: ({ length, expected }) => length.isEqual(expected.negate()),
        hint: () => <NegativeHint />,
        choice: "J'ai soustrait dans le mauvais ordre",
        tip: 'Soustrais toujours la plus petite coordonnée de la plus grande.',
        examples: [{ names: 'AC', P: ['1', '-2'], Q: ['4', '-2'], length: '-3' }],
      },
    ],
    ask: (props) => (
      <p>
        Tu avais d'abord trouvé {tex`${props.names} = ${props.length}`}. D'où venait cette réponse
        {'\u202f'}?
      </p>
    ),
    guides: [
      {
        name: 'on-the-axis',
        steps: (g) =>
          g.say(({ axis, names, from, to }) => (
            <>
              Sur {axes[axis].axis}, {tex`${names[0]}`} est en {tex`${from}`} et {tex`${names[1]}`}{' '}
              en {tex`${to}`}.
            </>
          )),
        examples: [{ names: 'AC', P: ['1', '-2'], Q: ['4', '-2'], length: '4' }],
      },
    ],
  }),
  name: 'math/geometry/CoordinatePythagoras/AxisLength',
})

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

/** The vertex of the right angle of the triangle whose hypotenuse joins `from` and `to`: the abscissa of `to`, the ordinate of `from`. */
const corner = (from: Vector, to: Vector) => [to.N()[0]!, from.N()[1]!]

/** The length of the side of the right angle from `P` to the vertex `C`, parallel to an axis. */
const leg = (P: Vector, C: number[]) =>
  String(Math.abs(P.N()[along(P.N(), C)]! - C[along(P.N(), C)]!))

/**
 * The sides of the right angle at `vertex.C`, each a step `AxisLength`, then `AB` by `Pythagoras`:
 * `vertex.C` is the student's when they placed it.
 */
const legsAndHypotenuse = fragment<{ from: Vector; to: Vector; vertex: { C: number[] } }>((g) =>
  g
    .ask(AxisLength, ({ from, vertex }) => ({ names: 'AC', P: from, Q: vertex.C.map(String) }))
    .say(() => "Puis l'autre côté de l'angle droit.")
    .ask(AxisLength, ({ to, vertex }) => ({ names: 'CB', P: vertex.C.map(String), Q: to }))
    .use(hypotenuse),
)

/** `AB` by `Pythagoras`, the sides of the right angle at `vertex.C` known. */
const hypotenuse = fragment<{ from: Vector; to: Vector; vertex: { C: number[] } }>((g) =>
  g
    .say(() => <>Reste l'hypoténuse {tex`AB`}.</>)
    .ask(Pythagoras, ({ from, to, vertex }) => ({
      a: leg(to, vertex.C),
      b: leg(from, vertex.C),
      vertices: 'ABC',
    })),
)

/**
 * The right triangle whose hypotenuse joins `from` (`A`) and `to` (`B`), built as far as the figure doesn't show it yet,
 * in the remediation of `CoordinatePythagoras` and `VectorNorm`:
 * the student places the vertex of the right angle (`RightAngleVertex`), unless the triangle is drawn,
 * finds the sides of the right angle (`AxisLength`), unless labelled, then `AB` by `Pythagoras`.
 * With letters as coordinates, nothing is drawn: the coach gives `C`, and `Pythagoras` follows.
 */
export const rightTriangleScaffold = fragment<{
  from: Vector
  to: Vector
  triangle: boolean
  legs: boolean
}>((g) =>
  g.choose([
    {
      name: 'letters',
      when: ({ from, to }) => !drawable(from) || !drawable(to),
      steps: (b) =>
        b
          .say(({ from, to }) => (
            <>
              Le triangle {tex`ABC`}, avec{' '}
              {tex`C\left(${to.components[0]}\,;\,${from.components[1]}\right)`}, est rectangle en{' '}
              {tex`C`}.
            </>
          ))
          .ask(Pythagoras, ({ from, to }) => ({
            a: to.subtract(from).absWhereKnown().components[1],
            b: to.subtract(from).absWhereKnown().components[0],
            vertices: 'ABC',
          })),
    },
    {
      name: 'place-vertex',
      when: ({ triangle }) => !triangle,
      steps: (b) =>
        b
          .say(() => <>Construisons le triangle rectangle d'hypoténuse {tex`AB`}.</>)
          .ask(RightAngleVertex, ({ from, to }) => ({ A: from, B: to }), 'vertex')
          .say(() => 'Calcule maintenant ses côtés.')
          .use(legsAndHypotenuse),
    },
    {
      name: 'legs',
      when: ({ legs }) => !legs,
      steps: (b) =>
        b
          .on('vertex', ({ from, to }) => ({ C: corner(from, to) }))
          .say(() => "Calculons les côtés de l'angle droit.")
          .use(legsAndHypotenuse),
    },
    {
      name: 'hypotenuse',
      steps: (b) => b.on('vertex', ({ from, to }) => ({ C: corner(from, to) })).use(hypotenuse),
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
 * A step lists those it needs, each with its examples: `{ ...distance.root, examples: […] }`.
 */
export function distanceMistakes<Data, Inputs>(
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
    choice: () => <>J'ai calculé la distance de l'origine à {tex`${point}`}</>,
    tip: () => (
      <>
        Place {tex`A`} et {tex`B`} sur une figure avant de calculer.
      </>
    ),
  })
  return {
    lengths: {
      name: 'lengths',
      when: is((_, A, B) => {
        const [AC, BC] = xy(B.subtract(A).absWhereKnown())
        return [AC.abs().add(BC.abs())]
      }),
      choice: "J'ai additionné les différences de coordonnées au lieu de leurs carrés",
      tip: 'Dessine le triangle rectangle, puis écris Pythagore avec ses côtés.',
    },
    square: {
      name: 'square',
      possible: (data: Data) => negativeSquare(data) !== undefined,
      when: is((data) => [negativeSquare(data)!.value]),
      choice: (data: Data) => {
        const { negative } = negativeSquare(data)!
        return <>J'ai calculé {tex`(${negative})^2 = ${-negative * negative}`}</>
      },
      tip: "Dessiner le triangle t'aidera à éviter les erreurs de signe.",
    },
    sum: {
      name: 'sum',
      when: is((_, A, B) => [
        A.add(B).norm(),
        length(A, B, 'x_B + x_A', 'y_B - y_A'),
        length(A, B, 'x_B - x_A', 'y_B + y_A'),
      ]),
      choice: "J'ai additionné des coordonnées au lieu de les soustraire",
      tip: 'Compte les carreaux de chaque côté du triangle sur la figure.',
    },
    root: {
      name: 'root',
      when: is((data) => [expr('x^2').subs({ x: AB(data) })]),
      hint: (data: Data) => <SquareHint name={name(data)} />,
      choice: "J'ai oublié la racine carrée",
      tip: sizeCheck,
    },
    originB: origin('B'),
    originA: origin('A'),
    negative: {
      name: 'negative',
      when: is((data) => [AB(data).negate()]),
      hint: () => <NegativeHint quantity={quantity} />,
      choice: "J'ai gardé la racine carrée négative",
      tip: sizeCheck,
    },
  }
}

const distance = distanceMistakes(
  ({ A, B }: { A: Vector; B: Vector }) => [A, B] as const,
  ({ length }: { length: Expression<'output'> }) => length,
)

/**
 * Asks for the exact length `AB` of the segment between two points given by their coordinates, `A` and `B`,
 * in Pythagoras's words: the hypotenuse of the right triangle `ABC` whose sides are parallel to the axes,
 * right-angled at `C`, which has the abscissa of `B` and the ordinate of `A`.
 * Its scaffolding is part of its data: the points drawn in a coordinate system (by default when their coordinates are numbers, or `figure={false}`),
 * `triangle` the right triangle, `legs` the lengths of its sides.
 * After a near miss, the square root forgotten or negative, a hint, and the question again;
 * a second near miss goes to the scaffold.
 * After any other answer, the student builds what the scaffolding doesn't show yet (`RightTriangleScaffold`):
 * places the vertex of the right angle (`RightAngleVertex`), unless the triangle is drawn,
 * then finds the length of each side of the right angle with that vertex (`AxisLength`), unless labelled,
 * then `AB` by `Pythagoras`, then the question again.
 * Once right, the student says which mistake the first answer came from, when one gives it,
 * named as they computed it (« J'ai calculé (−3)² = −9 »), then reads a tip to see the triangle instead.
 *
 * @example
 * <CoordinatePythagoras id="distance" A={['1', '-2']} B={['4', '2']} triangle />
 * <CoordinatePythagoras id="distance-coordonnees" A={['-3', '1']} B={['2', '-1']} figure={false} />
 * With letters as coordinates, nothing is drawn, and the remediation goes straight to `Pythagoras`.
 */
export const CoordinatePythagoras = createStep({
  skill: 'geometry/distance',
  schema: {
    data: CoordinatePythagorasData,
    inputs: { length: 'exact' },
  },
  prompt: (ctx) => (
    <>
      <p>
        Dans un repère orthonormé, on donne les points {tex`A${ctx.data.A.coordinates()}`} et{' '}
        {tex`B${ctx.data.B.coordinates()}`}. Calcule la valeur exacte de la longueur {tex`AB`}.
      </p>
      <Show when={ctx.data.figure}>
        <AxesFigure
          from={ctx.data.A.N()}
          to={ctx.data.B.N()}
          names="ABC"
          triangle={ctx.data.triangle}
          legs={ctx.data.legs}
        />
      </Show>
      <Attempt>
        {tex`AB =`} {ctx.fields.length}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.inputs.length.isEqual(ctx.data.AB),
  feedback: feedback({
    compute: (v) => v.answered('from', ({ A }) => A).answered('to', ({ B }) => B),
    answer: ({ AB }) => ({ length: AB }),
    correctExamples: [{ A: ['1', '-2'], B: ['4', '2'], length: '\\sqrt{25}' }],
    mistakes: [
      { ...distance.lengths, examples: [{ A: ['1', '-2'], B: ['4', '2'], length: '7' }] },
      { ...distance.square, examples: [{ A: ['1', '1'], B: ['-2', '5'], length: '\\sqrt{7}' }] },
      { ...distance.sum, examples: [{ A: ['1', '-2'], B: ['4', '2'], length: '\\sqrt{41}' }] },
      { ...distance.root, examples: [{ A: ['1', '-2'], B: ['4', '2'], length: '25' }] },
      { ...distance.originB, examples: [{ A: ['1', '-2'], B: ['4', '2'], length: '\\sqrt{20}' }] },
      { ...distance.originA, examples: [{ A: ['1', '-2'], B: ['4', '2'], length: '\\sqrt{5}' }] },
      { ...distance.negative, examples: [{ A: ['1', '-2'], B: ['4', '2'], length: '-5' }] },
    ],
    ask: (props) => (
      <p>
        Tu avais d'abord trouvé {tex`AB = ${props.length}`}. D'où venait cette réponse
        {'\u202f'}?
      </p>
    ),
    guides: [
      {
        name: 'right-triangle',
        steps: (g) =>
          g.use(rightTriangleScaffold).say(() => <>C'est la longueur {tex`AB`} demandée.</>),
        examples: [{ A: ['1', '-2'], B: ['4', '2'], length: '6' }],
      },
    ],
  }),
  name: 'math/geometry/CoordinatePythagoras',
})
