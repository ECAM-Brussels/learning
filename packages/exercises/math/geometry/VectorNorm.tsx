import { Attempt } from '@learning/components'
import {
  createStep,
  type Expression,
  feedback,
  gives,
  schemas,
  tex,
  vector,
  type Vector,
} from '@learning/core'
import { Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import {
  AxesFigure,
  distanceMistakes,
  drawable,
  rightTriangleScaffold,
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
      expected: to.subtract(from).norm(),
      name: data.A ? '\\overrightarrow{AB}' : '\\vec v',
    }
  }),
)

const distance = distanceMistakes(
  ({ from, to }: { from: Vector; to: Vector; name: string }) => [from, to] as const,
  ({ norm }: { norm: Expression<'output'> }) => norm,
  { name: ({ name }) => `\\|${name}\\|`, quantity: 'Une norme' },
)

/** Whether the vector is given by its components, whose mistakes differ from those of a distance between points. */
const byPoints = ({ components }: { components?: Vector }) => components === undefined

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
 * then builds the right triangle whose hypotenuse is the arrow (`rightTriangleScaffold`), then the question again.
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
        {tex`\|${ctx.data.name}\| =`} {ctx.fields.norm}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.inputs.norm.isEqual(ctx.data.expected),
  feedback: feedback({
    answer: ({ expected }) => ({ norm: expected }),
    correctExamples: [{ components: ['3', '4'], norm: '\\sqrt{25}' }],
    mistakes: [
      {
        name: 'components-added',
        possible: (data) => !byPoints(data),
        when: ({ norm, components, expected }) => {
          const [a, b] = components!.components
          return gives(norm, [a!.abs().add(b!.abs()), a!.add(b!)], { except: expected })
        },
        choice: "J'ai additionné les composantes au lieu de leurs carrés",
        tip: 'Dessine la flèche et son triangle rectangle, puis écris Pythagore avec ses côtés.',
        examples: [{ components: ['3', '4'], norm: '7' }],
      },
      {
        ...distance.lengths,
        possible: byPoints,
        examples: [{ A: ['1', '-2'], B: ['4', '2'], norm: '7' }],
      },
      { ...distance.square, examples: [{ components: ['-3', '4'], norm: '\\sqrt{7}' }] },
      {
        ...distance.sum,
        possible: byPoints,
        examples: [{ A: ['1', '-2'], B: ['4', '2'], norm: '\\sqrt{41}' }],
      },
      { ...distance.root, examples: [{ components: ['3', '4'], norm: '25' }] },
      {
        ...distance.originB,
        possible: byPoints,
        examples: [{ A: ['1', '-2'], B: ['4', '2'], norm: '\\sqrt{20}' }],
      },
      {
        ...distance.originA,
        possible: byPoints,
        examples: [{ A: ['1', '-2'], B: ['4', '2'], norm: '\\sqrt{5}' }],
      },
      { ...distance.negative, examples: [{ components: ['3', '4'], norm: '-5' }] },
    ],
    ask: (props) => (
      <p>
        Tu avais d'abord trouvé {tex`\|${props.name}\| = ${props.norm}`}. D'où venait cette réponse
        {'\u202f'}?
      </p>
    ),
    guides: [
      {
        name: 'right-triangle',
        steps: (g) =>
          g
            .choose([
              {
                name: 'arrow',
                steps: (b) =>
                  b
                    .on('arrow', ({ components, figure }) =>
                      components && !figure && drawable(components) ? components : null,
                    )
                    .say(() => <>Représentons {tex`\vec v`} dans un repère.</>)
                    .ask(VectorArrow, ({ arrow }) => ({ components: arrow })),
              },
            ])
            .choose([
              {
                name: 'naming',
                when: ({ A }) => A === undefined,
                steps: (b) => b.say(() => "Appelons A l'origine et B l'extrémité de la flèche."),
              },
            ])
            .use(rightTriangleScaffold)
            .say(({ name }) => <>C'est la norme de {tex`${name}`}.</>),
        examples: [
          { components: ['3', '4'], norm: '6' },
          { A: ['1', '-2'], B: ['4', '2'], norm: '6' },
        ],
      },
    ],
  }),
  name: 'math/geometry/VectorNorm',
})
