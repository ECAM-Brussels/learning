import { Attempt, Coach } from '@learning/components'
import { createStep, expr, schemas, tex } from '@learning/core'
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
import {
  AxesFigure,
  distanceMistakes,
  drawable,
  RightTriangleScaffold,
  scaffoldingEntries,
  scaffoldingIssue,
  withFigure,
} from './CoordinatePythagoras'
import { LengthHint } from './Pythagoras'
import { VectorArrow } from './VectorComponents'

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
    lengths: {
      said: "J'ai additionné les composantes au lieu de leurs carrés",
      doing: 'en additionnant les composantes',
      gives: [a!.abs().add(b!.abs()), a!.add(b!)],
      tip: "Conseil\u00a0: dessine le triangle rectangle dont la flèche est l'hypoténuse\u00a0: Pythagore additionne les carrés de ses côtés, pas ses côtés.",
    },
    ...(distance.square && {
      square: {
        ...distance.square,
        tip: "Conseil\u00a0: les composantes sont les côtés de l'angle droit du triangle dont la flèche est l'hypoténuse\u00a0: lis leur longueur sur la figure, elle est toujours positive.",
      },
    }),
    root: {
      ...distance.root!,
      tip: "Conseil\u00a0: Pythagore donne l'aire du carré construit sur la flèche\u00a0: sa longueur en est la racine carrée.",
    },
    negative: {
      ...distance.negative!,
      tip: 'Conseil\u00a0: une norme est une longueur, toujours positive.',
    },
  }
}

/**
 * Asks for the exact norm of a vector of the plane,
 * given by its `components`, or as the vector from `A` to `B`, whose coordinates are given.
 * Its scaffolding is part of its data, as for `CoordinatePythagoras`:
 * the vector drawn in a coordinate system (by default when their coordinates are numbers, or `figure={false}`),
 * `triangle` the right triangle whose hypotenuse it is, `legs` the lengths of its sides.
 * After a near miss, the square root forgotten or negative, « Presque ! » with a hint, and the question again;
 * a second near miss goes to the scaffold.
 * After any other answer, the student places the tip of the arrow from the origin (`VectorArrow`)
 * when the vector, given by its components, isn't drawn,
 * then builds the right triangle whose hypotenuse is the arrow (`RightTriangleScaffold`), then the question again.
 * Once right, the student says which mistake the first answer came from (`Reflect`), when one gives it, then reads a tip.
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
    const hinted = useHinted('VectorNorm')
    const near = () =>
      !hinted &&
      mistakes().found.length > 0 &&
      mistakes().found.every((key) => key === 'root' || key === 'negative')
    const naming = () =>
      ctx.data.A ? undefined : "Appelons A l'origine et B l'extrémité de la flèche."
    return (
      <Show when={!ctx.correct}>
        <Scaffold>
          <Switch
            fallback={
              <RightTriangleScaffold
                A={ctx.data.from}
                B={ctx.data.to}
                triangle={ctx.data.triangle}
                legs={ctx.data.legs}
                lead={<>Pas tout à fait. {naming()}</>}
              >
                <Coach>C'est la norme de {tex`${ctx.data.name}`}.</Coach>
                <ctx.Self>
                  <Reflect
                    name={`\\|${ctx.data.name}\\|`}
                    answer={ctx.inputs.norm}
                    mistakes={mistakes()}
                  >
                    {ctx.next}
                  </Reflect>
                </ctx.Self>
              </RightTriangleScaffold>
            }
          >
            <Match when={near()}>
              <LengthHint
                slip={mistakes().found[0]}
                name={`\\|${ctx.data.name}\\|`}
                quantity="Une norme"
              />
              <AfterHint step="VectorNorm">
                <ctx.Self />
              </AfterHint>
            </Match>
            <Match when={ctx.data.components && !ctx.data.figure && drawable(ctx.data.components)}>
              <Coach>Pas tout à fait. Représentons {tex`\vec v`} dans un repère.</Coach>
              <VectorArrow components={ctx.data.components!}>
                <RightTriangleScaffold
                  A={ctx.data.from}
                  B={ctx.data.to}
                  triangle={false}
                  legs={false}
                  lead={naming()}
                >
                  <Coach>C'est la norme de {tex`\vec v`}.</Coach>
                  <ctx.Self>
                    <Reflect name="\|\vec v\|" answer={ctx.inputs.norm} mistakes={mistakes()}>
                      {ctx.next}
                    </Reflect>
                  </ctx.Self>
                </RightTriangleScaffold>
              </VectorArrow>
            </Match>
          </Switch>
        </Scaffold>
      </Show>
    )
  },
})
