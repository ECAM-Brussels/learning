import { Attempt, Coach, Figure, type FigurePoint } from '@learning/components'
import { createStep, expr, schemas, tex, type Vector } from '@learning/core'
import { type JSX } from '@solidjs/web'
import { createMemo, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { findMistakes, WhichMistake, type Mistake } from '../../WhichMistake'
import { Pythagoras } from './Pythagoras'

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

/**
 * The distances that frequent mistakes give for `AB`, for `diagnose`:
 * the coordinates of `A` and `B` added rather than subtracted, and the distance from the origin to either.
 */
export const distanceSuspects = (A: Vector, B: Vector) => ({
  sum: A.add(B).norm(),
  originB: B.norm(),
  originA: A.norm(),
})

/** After the coordinates of `A` and `B` added, a `sum` of `distanceSuspects`. */
export const AddedCoordinates = () => (
  <>
    Ta réponse vient de la somme des coordonnées de {tex`A`} et de {tex`B`}, et non de leur
    différence.
  </>
)

/** After the distance from the origin to `point`, an `originA` or `originB` of `distanceSuspects`. */
export const FromOrigin = (props: { point: string }) => (
  <>
    Ta réponse est la distance de l'origine à {tex`${props.point}`}, et non de {tex`A`} à {tex`B`}.
  </>
)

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
      gives: data.to.add(data.from).abs(),
    },
    negative: {
      said: "J'ai soustrait dans le mauvais ordre",
      doing: 'en soustrayant dans le mauvais ordre',
      gives: expr('-x').subs({ x: data.length }),
    },
  }
}

/**
 * Asks for the length of a segment parallel to an axis, given the coordinates of its ends:
 * the difference of the coordinate that changes, the larger minus the smaller.
 * After the coordinates added, or subtracted the wrong way, the student says which mistake it was (`WhichMistake`);
 * otherwise, the coach asks how many units separate them on the axis. Then the question again.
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
    const found = () => mistakes().found
    const names = () => axes[ctx.data.axis]
    return (
      <Show when={!ctx.correct}>
        <Show
          when={found().length > 0}
          fallback={
            <>
              <Coach>
                Pas tout à fait. Sur {names().axis}, {tex`${ctx.data.names[0]}`} est en{' '}
                {tex`${ctx.data.from}`} et {tex`${ctx.data.names[1]}`} en {tex`${ctx.data.to}`}
                {'\u00a0'}: combien d'unités les séparent{'\u202f'}?
              </Coach>
              <ctx.Self />
            </>
          }
        >
          <Coach>
            {found().includes('negative') ? <>Presque{'\u202f'}!</> : 'Pas tout à fait.'}
          </Coach>
          <WhichMistake name={ctx.data.names} mistakes={mistakes().offered} found={found()}>
            <Coach>Corrige alors ta réponse.</Coach>
            <ctx.Self />
          </WhichMistake>
        </Show>
      </Show>
    )
  },
})

/** A formula in the coordinates of `A` and `B`, such as `x_B - x_A`, with their values. */
function withCoordinates(data: { A: Vector; B: Vector }, latex: string) {
  const [x_A, y_A] = xy(data.A)
  const [x_B, y_B] = xy(data.B)
  return expr(latex).subs({ x_A, y_A, x_B, y_B })
}

/** The frequent mistakes of `CoordinatePythagoras`, from the most frequent, and the length each gives. */
function distanceMistakes(
  data: v.InferOutput<typeof CoordinatePythagorasData>,
): Record<string, Mistake> {
  const length = (dx: string, dy: string) => withCoordinates(data, `\\sqrt{(${dx})^2 + (${dy})^2}`)
  return {
    sum: {
      said: "J'ai additionné les coordonnées de A et de B au lieu de les soustraire",
      doing: 'en additionnant les coordonnées',
      gives: data.A.add(data.B).norm(),
    },
    lengths: {
      said: "J'ai additionné les côtés de l'angle droit au lieu de leurs carrés",
      doing: "en additionnant les côtés de l'angle droit",
      gives: data.AC.abs().add(data.BC.abs()),
    },
    abscissa: {
      said: "J'ai additionné les abscisses au lieu de les soustraire",
      doing: 'en additionnant les abscisses',
      gives: length('x_B + x_A', 'y_B - y_A'),
    },
    ordinate: {
      said: "J'ai additionné les ordonnées au lieu de les soustraire",
      doing: 'en additionnant les ordonnées',
      gives: length('x_B - x_A', 'y_B + y_A'),
    },
    root: {
      said: "J'ai oublié la racine carrée",
      doing: 'en oubliant la racine carrée',
      gives: expr('x^2').subs({ x: data.AB }),
    },
    originB: {
      said: "J'ai calculé la distance de l'origine à B",
      doing: "en calculant la distance de l'origine à B",
      gives: data.B.norm(),
    },
    originA: {
      said: "J'ai calculé la distance de l'origine à A",
      doing: "en calculant la distance de l'origine à A",
      gives: data.A.norm(),
    },
    negative: {
      said: "J'ai gardé la racine carrée négative",
      doing: 'en gardant la racine carrée négative',
      gives: expr('-x').subs({ x: data.AB }),
    },
  }
}

/**
 * The triangle `ABC` handed to `Pythagoras`, in `CoordinatePythagoras`'s remediation,
 * `C` given by its coordinates when it isn't drawn, then what follows, its children.
 */
function ToPythagoras(props: {
  data: v.InferOutput<typeof CoordinatePythagorasData>
  children: JSX.Element
}) {
  return (
    <>
      <Coach>
        <Show
          when={props.data.triangle}
          fallback={
            <>
              Soit {tex`C${props.data.C.coordinates()}`}, qui a l'abscisse de {tex`B`} et l'ordonnée
              de {tex`A`}
              {'\u00a0'}: le triangle
            </>
          }
        >
          Le triangle
        </Show>{' '}
        {tex`ABC`} est rectangle en {tex`C`}, et {tex`AB`} est son hypoténuse.
      </Coach>
      <Pythagoras a={props.data.BC} b={props.data.AC} vertices="ABC">
        <Coach>C'est la longueur {tex`AB`} demandée.</Coach>
        {props.children}
      </Pythagoras>
    </>
  )
}

/**
 * Asks for the exact length `AB` of the segment between two points given by their coordinates, `A` and `B`,
 * in Pythagoras's words: the hypotenuse of the right triangle `ABC` whose sides are parallel to the axes,
 * right-angled at `C`, which has the abscissa of `B` and the ordinate of `A`.
 * Its scaffolding is part of its data: the points drawn in a coordinate system (by default when their coordinates are numbers, or `figure={false}`),
 * `triangle` the right triangle, `legs` the lengths of its sides.
 * After an answer that a frequent mistake gives, the student says which one it was (`WhichMistake`):
 * the coordinates, abscissas or ordinates added, the distance from the origin, the square root forgotten or negative,
 * then the question again; the sides of the right angle added rather than their squares, then `Pythagoras`.
 * After any other answer, the question again with more scaffolding:
 * the figure, then the triangle, then the length of each side of the right angle (`AxisLength`),
 * and with all of it, `AB` by `Pythagoras`, then the question again.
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
    /** Whether the points can be drawn: otherwise, the remediation skips the figure, the triangle and its sides. */
    const drawn = () => drawable(ctx.data.A) && drawable(ctx.data.B)
    const mistakes = createMemo(
      () =>
        ctx.correct
          ? { found: [], offered: {} }
          : findMistakes(ctx.inputs.length, ctx.data.AB, distanceMistakes(ctx.data)),
      { name: 'coordinate-pythagoras-mistakes' },
    )
    const found = () => mistakes().found
    // Adding the legs misreads Pythagoras: back to it. The other mistakes are fixed at once.
    const slip = () => !found().includes('lengths')
    const near = () => found().every((key) => key === 'root' || key === 'negative')
    return (
      <Show when={!ctx.correct}>
        <Show
          when={found().length > 0}
          fallback={
            <Switch
              fallback={
                <>
                  <Coach>Pas tout à fait.</Coach>
                  <ToPythagoras data={ctx.data}>
                    <ctx.Self />
                  </ToPythagoras>
                </>
              }
            >
              <Match when={!ctx.data.figure && drawn()}>
                <Coach>
                  Pas tout à fait. Plaçons {tex`A`} et {tex`B`} dans le repère.
                </Coach>
                <ctx.Self data={{ ...ctx.data, figure: true }} />
              </Match>
              <Match when={!ctx.data.triangle && drawn()}>
                <Coach>
                  Pas tout à fait. Traçons le triangle rectangle {tex`ABC`} d'hypoténuse {tex`AB`},
                  ses autres côtés parallèles aux axes{'\u00a0'}: {tex`C`} a l'abscisse de {tex`B`}{' '}
                  et l'ordonnée de {tex`A`}.
                </Coach>
                <ctx.Self data={{ ...ctx.data, triangle: true }} />
              </Match>
              <Match when={!ctx.data.legs && drawn()}>
                <Coach>
                  Pas tout à fait. Calculons d'abord les côtés de l'angle droit. Le côté {tex`AC`}{' '}
                  est parallèle à l'axe des abscisses{'\u00a0'}: seule l'abscisse change de {tex`A`}{' '}
                  à {tex`C`}.
                </Coach>
                <AxisLength names="AC" P={ctx.data.A} Q={ctx.data.C}>
                  <Coach>
                    Le côté {tex`CB`} est parallèle à l'axe des ordonnées{'\u00a0'}: seule
                    l'ordonnée change.
                  </Coach>
                  <AxisLength names="CB" P={ctx.data.C} Q={ctx.data.B}>
                    <Coach>Ce sont les côtés de l'angle droit du triangle {tex`ABC`}.</Coach>
                    <ctx.Self data={{ ...ctx.data, legs: true }} />
                  </AxisLength>
                </AxisLength>
              </Match>
            </Switch>
          }
        >
          <Coach>{near() ? <>Presque{'\u202f'}!</> : 'Pas tout à fait.'}</Coach>
          <WhichMistake name="AB" mistakes={mistakes().offered} found={found()}>
            <Show
              when={slip()}
              fallback={
                <ToPythagoras data={ctx.data}>
                  <ctx.Self />
                </ToPythagoras>
              }
            >
              <Coach>Corrige alors ta réponse.</Coach>
              <ctx.Self />
            </Show>
          </WhichMistake>
        </Show>
      </Show>
    )
  },
})
