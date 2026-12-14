import { Attempt, Coach } from '@learning/components'
import { createStep, expr, schemas, tex } from '@learning/core'
import { type JSX } from '@solidjs/web'
import { createMemo, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { findMistakes, WhichMistake, type Mistake } from '../../WhichMistake'
import {
  AxesFigure,
  CoordinatePythagoras,
  distanceMistakes,
  drawable,
  Legs,
  scaffoldingEntries,
  scaffoldingIssue,
  withFigure,
} from './CoordinatePythagoras'
import { VectorArrow, VectorFromPoints } from './VectorComponents'

/**
 * The data of `VectorNorm`: the vector, by its `components` or as the vector from `A` to `B`, and the scaffolding,
 * then, filled in once, the points its arrow joins, from the origin when given by its components.
 */
export const VectorNormData = v.pipe(
  v.object({
    /** The components of the vector, such as `['3', '4']`. */
    components: v.optional(schemas.point),
    /** The coordinates of `A`, for the vector from `A` to `B`. */
    A: v.optional(schemas.point),
    /** The coordinates of `B`. */
    B: v.optional(schemas.point),
    ...scaffoldingEntries,
  }),
  v.check(
    (data) => (data.components ? !data.A && !data.B : !!data.A && !!data.B),
    'Give the components of the vector, or the points A and B',
  ),
  v.transform((data) => withFigure(data, [data.components, data.A, data.B])),
  v.rawCheck(({ dataset, addIssue }) => {
    const { components, A, B } = dataset.typed ? dataset.value : {}
    const message = dataset.typed && scaffoldingIssue(dataset.value, [components, A, B])
    if (message) addIssue({ message })
  }),
  v.transform((data) => {
    const from = data.A ?? expr(['0', '0'], 'vector')
    const to = data.B ?? data.components ?? from
    return {
      ...data,
      from,
      to,
      norm: to.subtract(from).norm(),
      name: data.A ? '\\overrightarrow{AB}' : '\\vec v',
    }
  }),
)

/**
 * The frequent mistakes in the norm, from the most frequent, and the norms each gives:
 * those of the distance from `A` to `B`, or, given its components,
 * a side of the arrow's triangle wrong, the components added, or the square root.
 */
function normMistakes(data: v.InferOutput<typeof VectorNormData>): Record<string, Mistake> {
  const distance = distanceMistakes(data.from, data.to)
  if (!data.components) return distance
  const [a, b] = data.components.components
  return {
    side: distance.side!,
    lengths: {
      said: "J'ai additionné les composantes au lieu de leurs carrés",
      doing: 'en additionnant les composantes',
      gives: [a!.abs().add(b!.abs()), a!.add(b!)],
    },
    root: distance.root!,
    negative: distance.negative!,
  }
}

/** The keys of `normMistakes` that take a point for the vector `AB`: its components, which `VectorFromPoints` asks for. */
const misreadComponents = ['originA', 'originB']

/**
 * The norm as the length of the arrow, in `VectorNorm`'s remediation: `AB` by `CoordinatePythagoras`,
 * the arrow drawn from the origin when the vector is given by its components, then what follows, its children.
 * `lead` opens the coach's message, such as « Pas tout à fait. ».
 */
function NormAsLength(props: {
  data: v.InferOutput<typeof VectorNormData>
  lead?: string
  children: JSX.Element
}) {
  return (
    <>
      <Coach>
        {props.lead}{' '}
        <Show
          when={props.data.A}
          fallback={
            <>
              Tracée depuis l'origine, la flèche de {tex`\vec v`} va de{' '}
              {tex`A${props.data.from.coordinates()}`} à {tex`B${props.data.to.coordinates()}`}
              {'\u00a0'}: sa norme est la longueur {tex`AB`}.
            </>
          }
        >
          La norme de {tex`\overrightarrow{AB}`} est la longueur {tex`AB`}.
        </Show>
      </Coach>
      <CoordinatePythagoras A={props.data.from} B={props.data.to}>
        <Coach>Cette longueur est la norme de {tex`${props.data.name}`}.</Coach>
        {props.children}
      </CoordinatePythagoras>
    </>
  )
}

/**
 * Asks for the exact norm of a vector of the plane,
 * given by its `components`, or as the vector from `A` to `B`, whose coordinates are given.
 * Its scaffolding is part of its data, as for `CoordinatePythagoras`:
 * the vector drawn in a coordinate system (by default when their coordinates are numbers, or `figure={false}`),
 * `triangle` the right triangle whose hypotenuse it is, `legs` the lengths of its sides.
 * After an answer that a frequent mistake gives, the student says which one it was (`WhichMistake`):
 * a side of the arrow's triangle wrong (coordinates added, a difference squared as a negative number),
 * then the sides (`AxisLength`) and the question again;
 * the norm of `A` or `B`, a point taken for the vector, then the components of `AB` (`VectorFromPoints`);
 * the components or sides added rather than their squares, then the length of the arrow (`CoordinatePythagoras`);
 * the square root forgotten or negative, then the question again.
 * After any other answer, the student places the tip of the arrow from the origin (`VectorArrow`)
 * when the vector, given by its components, isn't drawn, then finds the length of the arrow.
 *
 * @example
 * <VectorNorm id="norme" components={['-2', '5']} triangle />
 * <VectorNorm id="norme-ab" A={['1', '-2']} B={['4', '2']} />
 * <VectorNorm id="norme-coordonnees" components={['6', '2']} figure={false} />
 * With letters as components or coordinates, nothing is drawn, and the remediation skips the figure.
 */
export const VectorNorm = createStep({
  skill: 'geometry/vectors/norm',
  schema: {
    data: VectorNormData,
    inputs: { norm: 'exact' },
  },
  prompt: (ctx) => (
    <>
      <Switch>
        <Match when={ctx.data.A}>
          <p>
            Dans un repère orthonormé, on donne les points {tex`A${ctx.data.from.coordinates()}`} et{' '}
            {tex`B${ctx.data.to.coordinates()}`}. Calcule la valeur exacte de la norme du vecteur{' '}
            {tex`\overrightarrow{AB}`}.
          </p>
        </Match>
        <Match when={ctx.data.figure}>
          <p>
            Calcule la valeur exacte de la norme du vecteur {tex`\vec v`} représenté ci-dessous.
          </p>
        </Match>
        <Match when={ctx.data.components}>
          {(components) => (
            <p>
              Calcule la valeur exacte de la norme du vecteur{' '}
              {tex`\vec v${components().coordinates()}`}.
            </p>
          )}
        </Match>
      </Switch>
      <Show when={ctx.data.figure}>
        <AxesFigure
          from={ctx.data.from.N()}
          to={ctx.data.to.N()}
          vector={ctx.data.name}
          names={ctx.data.A ? 'ABC' : undefined}
          triangle={ctx.data.triangle}
          legs={ctx.data.legs}
        />
      </Show>
      <Attempt>
        {tex`\|${ctx.data.name}\| =`} {ctx.inputs.norm}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.inputs.norm.isEqual(ctx.data.norm),
  feedback: (ctx) => {
    const mistakes = createMemo(
      () =>
        ctx.correct
          ? { found: [], offered: {} }
          : findMistakes(ctx.inputs.norm, ctx.data.norm, normMistakes(ctx.data)),
      { name: 'vector-norm-mistakes' },
    )
    const found = () => mistakes().found
    const among = (keys: string[]) => found().some((key) => keys.includes(key))
    const near = () => found().every((key) => key === 'root' || key === 'negative')
    return (
      <Show when={!ctx.correct}>
        <Show
          when={found().length > 0}
          fallback={
            <Show
              when={ctx.data.components && !ctx.data.figure && drawable(ctx.data.components)}
              fallback={
                <NormAsLength data={ctx.data} lead="Pas tout à fait.">
                  <ctx.Self />
                </NormAsLength>
              }
            >
              <Coach>Pas tout à fait. Représentons {tex`\vec v`} dans un repère.</Coach>
              <VectorArrow components={ctx.data.components!}>
                <NormAsLength data={ctx.data}>
                  <ctx.Self />
                </NormAsLength>
              </VectorArrow>
            </Show>
          }
        >
          <Coach>{near() ? <>Presque{'\u202f'}!</> : 'Pas tout à fait.'}</Coach>
          <WhichMistake
            name={`\\|${ctx.data.name}\\|`}
            mistakes={mistakes().offered}
            found={found()}
          >
            <Switch
              fallback={
                <>
                  <Coach>Corrige alors ta réponse.</Coach>
                  <ctx.Self />
                </>
              }
            >
              <Match when={ctx.data.A && among(misreadComponents)}>
                <Coach>Calculons d'abord les composantes de {tex`\overrightarrow{AB}`}.</Coach>
                <VectorFromPoints A={ctx.data.from} B={ctx.data.to}>
                  <Coach>
                    Calcule maintenant la norme de {tex`\overrightarrow{AB}`} à partir de ses
                    composantes.
                  </Coach>
                  <ctx.Self />
                </VectorFromPoints>
              </Match>
              <Match when={found().includes('lengths')}>
                <NormAsLength data={ctx.data}>
                  <ctx.Self />
                </NormAsLength>
              </Match>
              <Match
                when={found().includes('side') && drawable(ctx.data.from) && drawable(ctx.data.to)}
              >
                <Legs
                  A={ctx.data.from}
                  B={ctx.data.to}
                  C={[ctx.data.to.N()[0]!, ctx.data.from.N()[1]!]}
                  lead={
                    <>
                      <Show
                        when={ctx.data.A}
                        fallback={
                          <>
                            Tracée depuis l'origine, la flèche de {tex`\vec v`} va de{' '}
                            {tex`A${ctx.data.from.coordinates()}`} à{' '}
                            {tex`B${ctx.data.to.coordinates()}`}
                            {'\u00a0'}: c'est
                          </>
                        }
                      >
                        La flèche de {tex`\overrightarrow{AB}`} est
                      </Show>{' '}
                      l'hypoténuse du triangle {tex`ABC`}, avec{' '}
                      {tex`C\left(${ctx.data.to.components[0]}\,;\,${ctx.data.from.components[1]}\right)`}
                      . Mesurons les côtés de son angle droit.
                    </>
                  }
                >
                  <Coach>
                    Avec ces côtés, calcule à nouveau la norme de {tex`${ctx.data.name}`}.
                  </Coach>
                  <ctx.Self />
                </Legs>
              </Match>
            </Switch>
          </WhichMistake>
        </Show>
      </Show>
    )
  },
})
