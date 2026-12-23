import { Attempt, Coach } from '@learning/components'
import { createStep, schemas, tex, vector, type Expression } from '@learning/core'
import { Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { gives, remediation, type Mistake } from '../../remediation'
import {
  AxesFigure,
  distanceMistakes,
  drawable,
  RightTriangleScaffold,
  scaffoldingEntries,
  scaffoldingIssue,
  withFigure,
} from './CoordinatePythagoras'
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
    const from = data.A ?? vector(['0', '0'])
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

type Data = v.InferOutput<typeof VectorNormData>
type Inputs = { norm: Expression<'output'> }

/**
 * The frequent mistakes in the norm, from the most frequent:
 * those of the distance from `A` to `B`, or, given its components,
 * a side of the arrow's triangle wrong, the components added, or the square root.
 */
function normMistakes(data: Data): Mistake<Data, Inputs>[] {
  const distance = distanceMistakes<Data, Inputs>(data.from, data.to, ({ norm }) => norm, {
    name: `\\|${data.name}\\|`,
    quantity: 'Une norme',
  })
  if (!data.components) {
    return [
      distance.lengths,
      distance.square,
      distance.sum,
      distance.root,
      distance.originB,
      distance.originA,
      distance.negative,
    ].filter((mistake) => mistake !== undefined)
  }
  const [a, b] = data.components.components
  return [
    {
      when: ({ norm }) => gives(norm, [a!.abs().add(b!.abs()), a!.add(b!)], { except: data.norm }),
      label: "J'ai additionné les composantes au lieu de leurs carrés",
      tip: 'Dessine la flèche et son triangle rectangle, puis écris Pythagore avec ses côtés.',
    },
    ...(distance.square ? [distance.square] : []),
    distance.root,
    distance.negative,
  ]
}

/**
 * Asks for the exact norm of a vector of the plane,
 * given by its `components`, or as the vector from `A` to `B`, whose coordinates are given.
 * Its scaffolding is part of its data, as for `CoordinatePythagoras`:
 * the vector drawn in a coordinate system (by default when their coordinates are numbers, or `figure={false}`),
 * `triangle` the right triangle whose hypotenuse it is, `legs` the lengths of its sides.
 * After a near miss, the square root forgotten or negative, a hint, and the question again;
 * a second near miss goes to the scaffold.
 * After any other answer, the student places the tip of the arrow from the origin (`VectorArrow`)
 * when the vector, given by its components, isn't drawn,
 * then builds the right triangle whose hypotenuse is the arrow (`RightTriangleScaffold`), then the question again.
 * Once right, the student says which mistake the first answer came from, when one gives it, then reads a tip.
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
        {tex`\|${ctx.data.name}\| =`} <ctx.fields.norm />
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.inputs.norm.isEqual(ctx.data.norm),
  feedback: remediation({
    answer: (data) => ({ norm: data.norm }),
    mistakes: ({ data }) => normMistakes(data),
    ask: (props) => (
      <p>
        Tu avais d'abord trouvé {tex`\|${props.data.name}\| = ${props.first.norm}`}. D'où venait
        cette réponse
        {'\u202f'}?
      </p>
    ),
    scaffold: (props) => {
      const naming = () =>
        props.data.A ? undefined : "Appelons A l'origine et B l'extrémité de la flèche."
      return (
        <Show
          when={
            props.data.components && !props.data.figure && drawable(props.data.components)
              ? props.data.components
              : undefined
          }
          fallback={
            <RightTriangleScaffold
              A={props.data.from}
              B={props.data.to}
              triangle={props.data.triangle}
              legs={props.data.legs}
              lead={naming()}
            >
              <Coach>C'est la norme de {tex`${props.data.name}`}.</Coach>
              <props.Again />
            </RightTriangleScaffold>
          }
        >
          {(components) => (
            <>
              <Coach>Représentons {tex`\vec v`} dans un repère.</Coach>
              <VectorArrow components={components()}>
                <RightTriangleScaffold
                  A={props.data.from}
                  B={props.data.to}
                  triangle={false}
                  legs={false}
                  lead={naming()}
                >
                  <Coach>C'est la norme de {tex`\vec v`}.</Coach>
                  <props.Again />
                </RightTriangleScaffold>
              </VectorArrow>
            </>
          )}
        </Show>
      )
    },
  }),
  name: 'math/geometry/VectorNorm',
})
