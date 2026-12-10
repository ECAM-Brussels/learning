import { Attempt, Coach } from '@learning/components'
import { createStep, expr, schemas, tex, type Vector } from '@learning/core'
import { createMemo, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { AxesFigure } from './AxesFigure'
import { Pythagoras } from './Pythagoras'

/** The coordinates of a point of the plane. */
export const point = v.pipe(
  schemas.vector,
  v.check((p) => p.dimension === 2, 'A point of the plane has two coordinates'),
)

/** Whether a point can be drawn: its coordinates are numbers. */
export const drawable = (p: Vector | undefined) => !p || p.N().every(Number.isFinite)

/** How much of the figure is shown: the scaffolding, saved with the data, so that an answer tells what the student saw. */
export const scaffoldingEntries = {
  /** Whether the points are drawn in a coordinate system; `true` by default. */
  figure: v.optional(v.boolean(), true),
  /** Whether the right triangle whose hypotenuse joins them is drawn, its sides parallel to the axes. */
  triangle: v.optional(v.boolean(), false),
  /** Whether the sides of its right angle are labelled with their lengths. */
  legs: v.optional(v.boolean(), false),
}

/** What is wrong with the scaffolding, given the points to draw, if anything. */
export function scaffoldingIssue(
  data: { figure: boolean; triangle: boolean; legs: boolean },
  points: (Vector | undefined)[],
) {
  if (data.legs && !data.triangle) return 'The legs are labelled on a triangle: add triangle'
  if (data.triangle && !data.figure) return 'A triangle is drawn on a figure: remove figure={false}'
  if (data.figure && !points.every(drawable))
    return 'A figure needs numbers as coordinates: add figure={false}'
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
    A: point,
    /** The coordinates of `B`. */
    B: point,
    ...scaffoldingEntries,
  }),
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
    const [AC, BC] = xy(data.B.subtract(data.A).abs())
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
    P: point,
    /** The coordinates of the second. */
    Q: point,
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

/**
 * Asks for the length of a segment parallel to an axis, given the coordinates of its ends:
 * the difference of the coordinate that changes, the larger minus the smaller.
 * After their sum or a negative length, it says so; otherwise it asks how many units separate them on the axis.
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
    const issue = createMemo(
      () =>
        ctx.correct
          ? undefined
          : ctx.inputs.length.diagnose(ctx.data.length, {
              suspects: { sum: ctx.data.to.add(ctx.data.from).abs() },
            }),
      { name: 'axis-length-diagnosis' },
    )
    const mistake = () => {
      const found = issue()
      return found?.code === 'suspect' ? found.name : found?.code
    }
    const names = () => axes[ctx.data.axis]
    return (
      <Show when={!ctx.correct}>
        <Coach>
          <Switch
            fallback={
              <p>
                Sur {names().axis}, {tex`${ctx.data.names[0]}`} est en {tex`${ctx.data.from}`} et{' '}
                {tex`${ctx.data.names[1]}`} en {tex`${ctx.data.to}`}
                {' '}: combien d'unités les séparent{' '}?
              </p>
            }
          >
            <Match when={mistake() === 'sign'}>
              <p>Une longueur est positive{' '}: la plus grande coordonnée moins la plus petite.</p>
            </Match>
            <Match when={mistake() === 'sum'}>
              <p>
                Ta réponse est la somme des {names().coordinate} de {tex`${ctx.data.names[0]}`} et{' '}
                {tex`${ctx.data.names[1]}`}. Sur {names().axis}, quel écart les sépare{' '}?
              </p>
            </Match>
          </Switch>
        </Coach>
        <ctx.Self />
      </Show>
    )
  },
})

/**
 * Asks for the exact length `AB` of the segment between two points given by their coordinates, `A` and `B`,
 * in Pythagoras's words: the hypotenuse of the right triangle `ABC` whose sides are parallel to the axes,
 * right-angled at `C`, which has the abscissa of `B` and the ordinate of `A`.
 * Its scaffolding is part of its data: the points drawn in a coordinate system (by default, or `figure={false}`),
 * `triangle` the right triangle, `legs` the lengths of its sides.
 * After a negative length or its square, it says so and asks again.
 * After another wrong answer, it says what it comes from when it is a frequent mistake
 * (the coordinates added, a sign lost, the distance from the origin, the sides added rather than their squares),
 * then asks again with more scaffolding:
 * the figure, then the triangle, then the length of each side of the right angle (`AxisLength`),
 * and with all of it, `AB` by `Pythagoras`, then the question again.
 *
 * @example
 * <CoordinatePythagoras id="distance" A={['1', '-2']} B={['4', '2']} triangle />
 * <CoordinatePythagoras id="distance-coordonnees" A={['-3', '1']} B={['2', '-1']} figure={false} />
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
    /** A formula in the coordinates of `A` and `B`, such as `x_B - x_A`, with their values. */
    const coordinates = (latex: string) => {
      const [x_A, y_A] = xy(ctx.data.A)
      const [x_B, y_B] = xy(ctx.data.B)
      return expr(latex).subs({ x_A, y_A, x_B, y_B })
    }
    const issue = createMemo(
      () => {
        if (ctx.correct) return undefined
        const length = (dx: string, dy: string) => coordinates(`\\sqrt{(${dx})^2 + (${dy})^2}`)
        return ctx.inputs.length.diagnose(ctx.data.AB, {
          suspects: {
            sum: ctx.data.A.add(ctx.data.B).norm(),
            abscissa: length('x_B + x_A', 'y_B - y_A'),
            ordinate: length('x_B - x_A', 'y_B + y_A'),
            originB: ctx.data.B.norm(),
            originA: ctx.data.A.norm(),
            lengths: ctx.data.AC.add(ctx.data.BC),
          },
        })
      },
      { name: 'coordinate-pythagoras-diagnosis' },
    )
    const mistake = () => {
      const found = issue()
      if (found?.code === 'suspect') return found.name
      if (found?.code === 'power' && found.exponent === 2) return 'square'
      return found?.code
    }
    return (
      <Show when={!ctx.correct}>
        <Switch>
          <Match when={mistake() === 'sign'}>
            <Coach>
              {tex`AB^2`} vaut bien le carré de ta réponse, mais une longueur est positive.
            </Coach>
          </Match>
          <Match when={mistake() === 'square'}>
            <Coach>
              Tu as trouvé {tex`AB^2 = ${ctx.inputs.length}`}. Que vaut alors {tex`AB`}
              {'\u202f'}?
            </Coach>
          </Match>
          <Match when={mistake() === 'sum'}>
            <Coach>
              Ta réponse vient de la somme des coordonnées de {tex`A`} et de {tex`B`}, et non de
              leur différence.
            </Coach>
          </Match>
          <Match when={mistake() === 'abscissa'}>
            <Coach>
              Ta réponse vient de {tex`${coordinates('x_B + x_A')}`} plutôt que de{' '}
              {tex`x_B - x_A = ${coordinates('x_B - x_A')}`}.
            </Coach>
          </Match>
          <Match when={mistake() === 'ordinate'}>
            <Coach>
              Ta réponse vient de {tex`${coordinates('y_B + y_A')}`} plutôt que de{' '}
              {tex`y_B - y_A = ${coordinates('y_B - y_A')}`}.
            </Coach>
          </Match>
          <Match when={mistake() === 'originA' || mistake() === 'originB'}>
            <Coach>
              Ta réponse est la distance de l'origine à{' '}
              {tex`${mistake() === 'originA' ? 'A' : 'B'}`}, et non de {tex`A`} à {tex`B`}.
            </Coach>
          </Match>
          <Match when={mistake() === 'lengths'}>
            <Coach>
              Ta réponse est la somme des côtés de l'angle droit{'\u00a0'}: le théorème de Pythagore
              relie leurs carrés, et non leurs longueurs.
            </Coach>
          </Match>
        </Switch>
        <Switch
          fallback={
            <>
              <Coach>
                Le triangle {tex`ABC`} est rectangle en {tex`C`}, et {tex`[AB]`} est son hypoténuse.
              </Coach>
              <Pythagoras a={ctx.data.BC} b={ctx.data.AC}>
                <Coach>C'est la longueur {tex`AB`} demandée.</Coach>
                <ctx.Self />
              </Pythagoras>
            </>
          }
        >
          <Match when={mistake() === 'sign' || mistake() === 'square'}>
            <ctx.Self />
          </Match>
          <Match when={!ctx.data.figure}>
            <Coach>
              Plaçons {tex`A`} et {tex`B`} dans le repère.
            </Coach>
            <ctx.Self data={{ ...ctx.data, figure: true }} />
          </Match>
          <Match when={!ctx.data.triangle}>
            <Coach>
              Traçons le triangle rectangle {tex`ABC`} dont {tex`[AB]`} est l'hypoténuse et dont les
              autres côtés sont parallèles aux axes{'\u00a0'}: {tex`C`} a l'abscisse de {tex`B`} et
              l'ordonnée de {tex`A`}.
            </Coach>
            <ctx.Self data={{ ...ctx.data, triangle: true }} />
          </Match>
          <Match when={!ctx.data.legs}>
            <Coach>
              {tex`[AC]`} est parallèle à l'axe des abscisses{'\u00a0'}: seule l'abscisse change de{' '}
              {tex`A`} à {tex`C`}.
            </Coach>
            <AxisLength names="AC" P={ctx.data.A} Q={ctx.data.C}>
              <Coach>
                {tex`[CB]`} est parallèle à l'axe des ordonnées{'\u00a0'}: seule l'ordonnée change.
              </Coach>
              <AxisLength names="CB" P={ctx.data.C} Q={ctx.data.B}>
                <Coach>Ce sont les côtés de l'angle droit du triangle {tex`ABC`}.</Coach>
                <ctx.Self data={{ ...ctx.data, legs: true }} />
              </AxisLength>
            </AxisLength>
          </Match>
        </Switch>
      </Show>
    )
  },
})
