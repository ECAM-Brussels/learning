import { Attempt, Board, Coach, PointInput } from '@learning/components'
import { createStep, schemas, tex, vector, type Expression } from '@learning/core'
import { Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { remediation, type Mistake } from '../../remediation'
import { AxesFigure, drawable } from './CoordinatePythagoras'

/** The data of `VectorFromPoints`: the points `A` and `B`, then, filled in once, the components of `AB`. */
export const VectorFromPointsData = v.pipe(
  v.object({
    /** The coordinates of `A`, such as `['1', '-2']`. */
    A: schemas.point,
    /** The coordinates of `B`. */
    B: schemas.point,
    /** Whether the arrow from `A` to `B` is drawn on a grid. */
    figure: v.optional(v.boolean(), false),
  }),
  v.check(
    ({ A, B, figure }) => !figure || (drawable(A) && drawable(B)),
    'A figure needs numbers as coordinates: remove figure',
  ),
  v.transform((data) => ({ ...data, AB: data.B.subtract(data.A) })),
)

type Data = v.InferOutput<typeof VectorFromPointsData>
type Inputs = { x: Expression<'output'>; y: Expression<'output'> }

const makeVector = ({ x, y }: Inputs) => vector([x, y])

/** The tip after the coordinates of `A` and `B` added, or `B`'s copied. */
const followArrow = () => (
  <>
    Suis la flèche de {tex`A`} à {tex`B`} sur le quadrillage.
  </>
)

/** The frequent mistakes in the components of `AB`, from the most frequent. */
function componentMistakes(data: Data): Mistake<Data, Inputs>[] {
  return [
    {
      when: (inputs) => makeVector(inputs).isEqual(data.A.subtract(data.B)),
      hint: () => (
        <>
          Pour aller de {tex`A`} à {tex`B`}, dans quel sens avance-t-on{'\u202f'}?
        </>
      ),
      label: () => (
        <>
          J'ai soustrait les coordonnées de {tex`B`} de celles de {tex`A`}
        </>
      ),
      tip: () => (
        <>
          Dis-toi «{'\u00a0'}arrivée moins départ{'\u00a0'}»{'\u00a0'}: les coordonnées de {tex`B`}{' '}
          moins celles de {tex`A`}.
        </>
      ),
    },
    {
      when: (inputs) => makeVector(inputs).isEqual(data.A.add(data.B)),
      label: () => (
        <>
          J'ai additionné les coordonnées de {tex`A`} et de {tex`B`}
        </>
      ),
      tip: followArrow,
    },
    {
      when: (inputs) => makeVector(inputs).isEqual(data.B),
      label: () => <>J'ai recopié les coordonnées de {tex`B`}</>,
      tip: followArrow,
    },
  ]
}

/**
 * Asks for the components of the vector from `A` to `B`, given their coordinates:
 * those of `B` minus those of `A`, how far to go from `A` to `B` along each axis.
 * After the coordinates subtracted the wrong way, a hint, and the question again;
 * after any other answer, the question comes back with the arrow drawn, the coach asking to follow it from `A` to `B`,
 * or, with letters as coordinates, saying that they are those of `B` minus those of `A`.
 * Once right, the student says which mistake the first answer came from, when one gives it, then reads a tip.
 * Also a step of `VectorNorm`'s remediation.
 *
 * @example
 * <VectorFromPoints id="ab" A={['1', '-2']} B={['4', '2']} />
 * <VectorFromPoints id="ab-repere" A={['1', '-2']} B={['4', '2']} figure />
 */
export const VectorFromPoints = createStep({
  skill: 'geometry/vectors/components',
  schema: {
    data: VectorFromPointsData,
    inputs: { x: 'expr', y: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>
        Dans un repère orthonormé, on donne les points {tex`A${ctx.data.A.coordinates()}`} et{' '}
        {tex`B${ctx.data.B.coordinates()}`}. Calcule les composantes du vecteur{' '}
        {tex`\overrightarrow{AB}`}.
      </p>
      <Show when={ctx.data.figure}>
        <AxesFigure
          from={ctx.data.A.N()}
          to={ctx.data.B.N()}
          vector="\overrightarrow{AB}"
          names="AB"
        />
      </Show>
      <Attempt>
        {tex`\overrightarrow{AB}`} ( <ctx.fields.x /> ; <ctx.fields.y /> )
      </Attempt>
    </>
  ),
  grade: (ctx) => [
    ctx.inputs.x.isEqual(ctx.data.AB.components[0]!),
    ctx.inputs.y.isEqual(ctx.data.AB.components[1]!),
  ],
  feedback: remediation({
    answer: (data) => ({ x: data.AB.components[0]!, y: data.AB.components[1]! }),
    mistakes: ({ data }) => componentMistakes(data),
    ask: (props) => (
      <p>
        Tu avais d'abord trouvé {tex`\overrightarrow{AB}${makeVector(props.first).coordinates()}`}.
        D'où venait cette réponse{'\u202f'}?
      </p>
    ),
    scaffold: (props) => {
      const drawn = () => drawable(props.data.A) && drawable(props.data.B)
      return (
        <>
          <Coach>
            <Show
              when={drawn()}
              fallback={
                <>
                  Les composantes de {tex`\overrightarrow{AB}`} sont les coordonnées de {tex`B`}{' '}
                  moins celles de {tex`A`}.
                </>
              }
            >
              Suis la flèche de {tex`A`} à {tex`B`}
              {'\u00a0'}: de combien avance-t-elle le long de chaque axe{'\u202f'}?
            </Show>
          </Coach>
          <props.Again data={{ ...props.data, figure: drawn() }} />
        </>
      )
    },
  }),
  name: 'math/geometry/VectorComponents/VectorFromPoints',
})

/** The data of `VectorArrow`: the components of a vector, numbers. */
export const VectorArrowData = v.pipe(
  v.object({
    /** The components of the vector, such as `['-2', '5']`. */
    components: schemas.point,
  }),
  v.check(({ components }) => drawable(components), 'VectorArrow draws its vector: give numbers'),
)

/**
 * Asks the student to place the tip of the arrow of `\vec v`, given its components, drawn from the origin:
 * the components are how far it goes along each axis.
 * After another point, the coach names the component that doesn't match, then the question again.
 * A step of `VectorNorm`'s remediation.
 *
 * @example
 * <VectorArrow id="fleche" components={['-2', '5']} />
 */
export const VectorArrow = createStep({
  skill: 'geometry/vectors/components',
  schema: {
    data: VectorArrowData,
    inputs: { tip: v.tuple([v.number(), v.number()]) },
  },
  prompt: (ctx) => {
    const v = () => ctx.data.components.N() as [number, number]
    const bounds = (i: 0 | 1) => [Math.min(0, v()[i]) - 2, Math.max(0, v()[i]) + 2]
    return (
      <>
        <p>
          Trace la flèche du vecteur {tex`\vec v${ctx.data.components.coordinates()}`} depuis
          l'origine{' '}: place son extrémité.
        </p>
        <Attempt>
          <PointInput
            name="B"
            boundingBox={[bounds(0)[0]!, bounds(1)[1]!, bounds(0)[1]!, bounds(1)[0]!]}
            start={[1, 1]}
            value={ctx.draft.current.tip}
            onChange={(tip) => ctx.draft.set('tip', tip)}
            readOnly={ctx.draft.readOnly}
          >
            {(tip) => <Board.Arrow from={[0, 0]} to={tip} fixed />}
          </PointInput>
        </Attempt>
      </>
    )
  },
  grade: (ctx) => ctx.inputs.tip.every((c, i) => c === ctx.data.components.N()[i]),
  feedback: (ctx) => {
    const wrong = (i: 0 | 1) => ctx.inputs.tip[i] !== ctx.data.components.N()[i]
    return (
      <Show when={!ctx.correct}>
        <Coach>
          <Switch>
            <Match when={wrong(0) && wrong(1)}>
              Ni l'abscisse ni l'ordonnée de l'extrémité ne correspondent aux composantes de{' '}
              {tex`\vec v`}.
            </Match>
            <Match when={wrong(0)}>
              L'abscisse de l'extrémité ne correspond pas à la première composante de {tex`\vec v`}.
            </Match>
            <Match when={wrong(1)}>
              L'ordonnée de l'extrémité ne correspond pas à la seconde composante de {tex`\vec v`}.
            </Match>
          </Switch>
        </Coach>
        <ctx.Self />
      </Show>
    )
  },
  name: 'math/geometry/VectorComponents/VectorArrow',
})
