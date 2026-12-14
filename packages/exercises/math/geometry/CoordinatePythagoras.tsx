import { Attempt, Board, Coach, Figure, PointInput, type FigurePoint } from '@learning/components'
import { createStep, expr, schemas, tex, type Vector } from '@learning/core'
import { type JSX } from '@solidjs/web'
import { createMemo, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import {
  AfterHint,
  findMistakes,
  Reflect,
  Scaffold,
  useHinted,
  type Mistake,
} from '../../WhichMistake'
import { LengthHint, Pythagoras } from './Pythagoras'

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
    return { ...data, C: expr([xB, yA], 'vector'), AC, BC, AB: data.B.subtract(data.A).norm() }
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
    const length = value.Q.subtract(value.P).abs().components[i]!
    return { ...value, axis: i, from, to, length }
  }),
)

/** The frequent mistakes of `AxisLength`, and the length each gives. */
function axisMistakes(data: v.InferOutput<typeof AxisLengthData>): Record<string, Mistake> {
  const coordinate = axes[data.axis].coordinate
  return {
    sum: {
      said: `J'ai additionné les ${coordinate}`,
      doing: `en additionnant les ${coordinate}`,
      gives: [data.to.add(data.from).abs()],
      tip: "Conseil\u00a0: sur la figure, compte les carreaux entre les deux points\u00a0: c'est la différence de leurs coordonnées.",
    },
    negative: {
      said: "J'ai soustrait dans le mauvais ordre",
      doing: 'en soustrayant dans le mauvais ordre',
      gives: [data.length.negate()],
      tip: 'Conseil\u00a0: une longueur est toujours positive\u00a0: soustrais la plus petite coordonnée de la plus grande.',
    },
  }
}

/**
 * Asks for the length of a segment parallel to an axis, given the coordinates of its ends:
 * the difference of the coordinate that changes, the larger minus the smaller.
 * After the coordinates subtracted the wrong way, « Presque ! » with a hint, and the question again;
 * after any other answer, or a second near miss, the coach says where both points are on the axis,
 * then the question again, and, once right, which mistake the first answer came from (`Reflect`), with a tip.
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
        {tex`${ctx.data.names} =`} {ctx.inputs.length}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.inputs.length.isEqual(ctx.data.length),
  feedback: (ctx) => {
    const mistakes = createMemo(
      () =>
        ctx.correct
          ? { found: [], offered: {} }
          : findMistakes(ctx.inputs.length, ctx.data.length, axisMistakes(ctx.data)),
      { name: 'axis-length-mistakes' },
    )
    const names = () => axes[ctx.data.axis]
    const hinted = useHinted('AxisLength')
    const near = () => !hinted && mistakes().found.includes('negative')
    return (
      <Show when={!ctx.correct}>
        <Show
          when={near()}
          fallback={
            <Scaffold>
              <Coach>
                Pas tout à fait. Sur {names().axis}, {tex`${ctx.data.names[0]}`} est en{' '}
                {tex`${ctx.data.from}`} et {tex`${ctx.data.names[1]}`} en {tex`${ctx.data.to}`}.
              </Coach>
              <ctx.Self>
                <Reflect name={ctx.data.names} answer={ctx.inputs.length} mistakes={mistakes()}>
                  {ctx.next}
                </Reflect>
              </ctx.Self>
            </Scaffold>
          }
        >
          <LengthHint slip="negative" name={ctx.data.names} />
          <AfterHint step="AxisLength">
            <ctx.Self />
          </AfterHint>
        </Show>
      </Show>
    )
  },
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
      const C = ctx.state.current.C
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
            value={ctx.state.current.C}
            onChange={(C) => ctx.state.set('C', C)}
            readOnly={ctx.state.readOnly}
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
          Pas tout à fait{'\u00a0'}:{' '}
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
              ni {tex`AC`} ni {tex`BC`} n'est parallèle à un axe.
            </Match>
            <Match when={!parallel(ctx.inputs.C, ctx.data.A.N())}>
              le côté {tex`AC`} n'est parallèle à aucun axe.
            </Match>
            <Match when={!parallel(ctx.inputs.C, ctx.data.B.N())}>
              le côté {tex`BC`} n'est parallèle à aucun axe.
            </Match>
          </Switch>
        </Coach>
        <ctx.Self />
      </Show>
    )
  },
})

/** Along which axis `P` and `Q`, on a parallel to one, differ: 0 for the abscissas, 1 for the ordinates. */
const along = (P: number[], Q: number[]) => (P[0] === Q[0] ? 1 : 0)

/**
 * The sides of the right angle of `ABC`, each a step `AxisLength`, then what follows, its children:
 * `C` is the vertex of the right angle, the student's when they placed it,
 * and `lead` is the coach's message before the first.
 */
export function Legs(props: {
  A: Vector
  B: Vector
  C: number[]
  lead: JSX.Element
  children: JSX.Element
}) {
  const C = () => props.C.map(String)
  return (
    <>
      <Coach>{props.lead}</Coach>
      <AxisLength names="AC" P={props.A} Q={C()}>
        <Coach>Puis l'autre côté de l'angle droit.</Coach>
        <AxisLength names="CB" P={C()} Q={props.B}>
          {props.children}
        </AxisLength>
      </AxisLength>
    </>
  )
}

/**
 * The right triangle whose hypotenuse joins `A` and `B`, built as far as the figure doesn't show it yet,
 * in the remediation of `CoordinatePythagoras` and `VectorNorm`:
 * the student places the vertex of the right angle (`RightAngleVertex`), unless the triangle is drawn,
 * finds the sides of the right angle (`Legs`), unless labelled, then `AB` by `Pythagoras`,
 * then what follows, its children.
 * With letters as coordinates, nothing is drawn: the coach gives `C`, and `Pythagoras` follows.
 * `lead` opens the coach's first message, « Pas tout à fait. » by default.
 */
export function RightTriangleScaffold(props: {
  A: Vector
  B: Vector
  triangle: boolean
  legs: boolean
  lead?: JSX.Element
  children: JSX.Element
}) {
  const lead = () => props.lead ?? 'Pas tout à fait.'
  const drawn = () => drawable(props.A) && drawable(props.B)
  const corner = () => [props.B.N()[0]!, props.A.N()[1]!]
  return (
    <Switch
      fallback={
        <>
          <Coach>{lead()}</Coach>
          <Hypotenuse A={props.A} B={props.B} C={corner()}>
            {props.children}
          </Hypotenuse>
        </>
      }
    >
      <Match when={!drawn()}>
        <Coach>
          {lead()} Le triangle {tex`ABC`}, avec{' '}
          {tex`C\left(${props.B.components[0]}\,;\,${props.A.components[1]}\right)`}, est rectangle
          en {tex`C`}.
        </Coach>
        <Pythagoras
          a={props.B.subtract(props.A).absWhereKnown().components[1]}
          b={props.B.subtract(props.A).absWhereKnown().components[0]}
          vertices="ABC"
        >
          {props.children}
        </Pythagoras>
      </Match>
      <Match when={!props.triangle}>
        <Coach>
          {lead()} Construisons le triangle rectangle d'hypoténuse {tex`AB`}.
        </Coach>
        <RightAngleVertex A={props.A} B={props.B}>
          {(vertex) => (
            <Legs A={props.A} B={props.B} C={vertex.inputs.C} lead="Calcule maintenant ses côtés.">
              <Hypotenuse A={props.A} B={props.B} C={vertex.inputs.C}>
                {props.children}
              </Hypotenuse>
            </Legs>
          )}
        </RightAngleVertex>
      </Match>
      <Match when={!props.legs}>
        <Legs
          A={props.A}
          B={props.B}
          C={corner()}
          lead={<>{lead()} Calculons les côtés de l'angle droit.</>}
        >
          <Hypotenuse A={props.A} B={props.B} C={corner()}>
            {props.children}
          </Hypotenuse>
        </Legs>
      </Match>
    </Switch>
  )
}

/** `AB` by `Pythagoras`, the sides of the right angle at `C` known, then what follows, its children. */
function Hypotenuse(props: { A: Vector; B: Vector; C: number[]; children: JSX.Element }) {
  const length = (P: Vector) =>
    String(Math.abs(P.N()[along(P.N(), props.C)]! - props.C[along(P.N(), props.C)]!))
  return (
    <>
      <Coach>Reste l'hypoténuse {tex`AB`}.</Coach>
      <Pythagoras a={length(props.B)} b={length(props.A)} vertices="ABC">
        {props.children}
      </Pythagoras>
    </>
  )
}

/** A formula in the coordinates of `A` and `B`, such as `x_B - x_A`, with their values. */
function withCoordinates(data: { A: Vector; B: Vector }, latex: string) {
  const [x_A, y_A] = xy(data.A)
  const [x_B, y_B] = xy(data.B)
  return expr(latex).subs({ x_A, y_A, x_B, y_B })
}

/** A number as a student writes it, with a true minus sign: `−3`. */
const written = (n: number) => String(n).replace('-', '\u2212')

/**
 * The frequent mistakes in the distance from `A` to `B`, from the most frequent, and the lengths each gives,
 * for `CoordinatePythagoras` and the norm of a vector:
 * named as the student computed them, « J'ai calculé (−3)² = −9 »,
 * each with a tip that has them see the triangle instead.
 */
export function distanceMistakes(A: Vector, B: Vector): Record<string, Mistake> {
  const difference = B.subtract(A)
  const AB = difference.norm()
  const [AC, BC] = xy(difference.absWhereKnown())
  const length = (dx: string, dy: string) =>
    withCoordinates({ A, B }, `\\sqrt{(${dx})^2 + (${dy})^2}`)
  // The square of a negative difference taken as negative: only when a difference is a negative number.
  const [dx, dy] = difference.N()
  const signed = (d: number) => (d < 0 ? -d * d : d * d)
  const negative = [dx, dy].find((d) => d !== undefined && d < 0)
  const square: Record<string, Mistake> =
    dx !== undefined && dy !== undefined && negative !== undefined && signed(dx) + signed(dy) > 0
      ? {
          square: {
            said: `J'ai calculé (${written(negative)})² = ${written(-negative * negative)}`,
            doing: `en calculant (${written(negative)})² = ${written(-negative * negative)}`,
            gives: [expr(signed(dx) + signed(dy)).sqrt()],
            tip: "Conseil\u00a0: les différences de coordonnées sont les côtés de l'angle droit\u00a0: lis leur longueur sur la figure, elle est toujours positive.",
          },
        }
      : {}
  return {
    lengths: {
      said: "J'ai additionné les différences de coordonnées au lieu de leurs carrés",
      doing: 'en additionnant les différences de coordonnées sans les élever au carré',
      gives: [AC.abs().add(BC.abs())],
      tip: "Conseil\u00a0: dessine le triangle rectangle d'hypoténuse AB\u00a0: Pythagore additionne les carrés de ses côtés, pas ses côtés.",
    },
    ...square,
    sum: {
      said: "J'ai additionné des coordonnées au lieu de les soustraire",
      doing: 'en additionnant des coordonnées au lieu de les soustraire',
      gives: [A.add(B).norm(), length('x_B + x_A', 'y_B - y_A'), length('x_B - x_A', 'y_B + y_A')],
      tip: "Conseil\u00a0: un côté du triangle va d'un point à l'autre\u00a0: sa longueur est le nombre de carreaux entre eux, la différence de leurs coordonnées.",
    },
    root: {
      said: "J'ai oublié la racine carrée",
      doing: 'en oubliant la racine carrée',
      gives: [expr('x^2').subs({ x: AB })],
      tip: "Conseil\u00a0: Pythagore donne l'aire du carré construit sur AB\u00a0: sa longueur en est la racine carrée.",
    },
    originB: {
      said: "J'ai calculé la distance de l'origine à B",
      doing: "en calculant la distance de l'origine à B",
      gives: [B.norm()],
      tip: "Conseil\u00a0: place A et B sur la figure\u00a0: AB est l'hypoténuse du triangle rectangle qui les relie, sans l'origine.",
    },
    originA: {
      said: "J'ai calculé la distance de l'origine à A",
      doing: "en calculant la distance de l'origine à A",
      gives: [A.norm()],
      tip: "Conseil\u00a0: place A et B sur la figure\u00a0: AB est l'hypoténuse du triangle rectangle qui les relie, sans l'origine.",
    },
    negative: {
      said: "J'ai gardé la racine carrée négative",
      doing: 'en gardant la racine carrée négative',
      gives: [AB.negate()],
      tip: 'Conseil\u00a0: une longueur est toujours positive.',
    },
  }
}

/**
 * Asks for the exact length `AB` of the segment between two points given by their coordinates, `A` and `B`,
 * in Pythagoras's words: the hypotenuse of the right triangle `ABC` whose sides are parallel to the axes,
 * right-angled at `C`, which has the abscissa of `B` and the ordinate of `A`.
 * Its scaffolding is part of its data: the points drawn in a coordinate system (by default when their coordinates are numbers, or `figure={false}`),
 * `triangle` the right triangle, `legs` the lengths of its sides.
 * After a near miss, the square root forgotten or negative, « Presque ! » with a hint, and the question again;
 * a second near miss goes to the scaffold.
 * After any other answer, the student builds what the scaffolding doesn't show yet (`RightTriangleScaffold`):
 * places the vertex of the right angle (`RightAngleVertex`), unless the triangle is drawn,
 * then finds the length of each side of the right angle with that vertex (`AxisLength`), unless labelled,
 * then `AB` by `Pythagoras`, then the question again.
 * Once right, the student says which mistake the first answer came from (`Reflect`), when one gives it,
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
        {tex`AB =`} {ctx.inputs.length}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.inputs.length.isEqual(ctx.data.AB),
  feedback: (ctx) => {
    const mistakes = createMemo(
      () =>
        ctx.correct
          ? { found: [], offered: {} }
          : findMistakes(ctx.inputs.length, ctx.data.AB, distanceMistakes(ctx.data.A, ctx.data.B)),
      { name: 'coordinate-pythagoras-mistakes' },
    )
    const hinted = useHinted('CoordinatePythagoras')
    const near = () =>
      !hinted &&
      mistakes().found.length > 0 &&
      mistakes().found.every((key) => key === 'root' || key === 'negative')
    return (
      <Show when={!ctx.correct}>
        <Show
          when={near()}
          fallback={
            <Scaffold>
              <RightTriangleScaffold
                A={ctx.data.A}
                B={ctx.data.B}
                triangle={ctx.data.triangle}
                legs={ctx.data.legs}
              >
                <Coach>C'est la longueur {tex`AB`} demandée.</Coach>
                <ctx.Self>
                  <Reflect name="AB" answer={ctx.inputs.length} mistakes={mistakes()}>
                    {ctx.next}
                  </Reflect>
                </ctx.Self>
              </RightTriangleScaffold>
            </Scaffold>
          }
        >
          <LengthHint slip={mistakes().found[0]} name="AB" />
          <AfterHint step="CoordinatePythagoras">
            <ctx.Self />
          </AfterHint>
        </Show>
      </Show>
    )
  },
})
