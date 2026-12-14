import { Attempt, Board, Coach, PointInput } from '@learning/components'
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

/** The frequent mistakes in the components of `AB`, from the most frequent, and the vector each gives. */
function componentMistakes(
  data: v.InferOutput<typeof VectorFromPointsData>,
): Record<string, Mistake> {
  return {
    reversed: {
      said: "J'ai soustrait les coordonnées de B de celles de A",
      doing: 'en soustrayant les coordonnées de B de celles de A',
      gives: [data.A.subtract(data.B)],
      tip: "Conseil\u00a0: la flèche part de A et arrive en B\u00a0: ses composantes sont l'arrivée moins le départ.",
    },
    sum: {
      said: "J'ai additionné les coordonnées de A et de B",
      doing: 'en additionnant les coordonnées de A et de B',
      gives: [data.A.add(data.B)],
      tip: 'Conseil\u00a0: suis la flèche de A à B sur le quadrillage\u00a0: ses composantes sont les carreaux parcourus le long de chaque axe.',
    },
    copied: {
      said: "J'ai recopié les coordonnées de B",
      doing: 'en recopiant les coordonnées de B',
      gives: [data.B],
      tip: "Conseil\u00a0: un vecteur n'est pas un point, mais un déplacement, de A jusqu'à B.",
    },
  }
}

/**
 * Asks for the components of the vector from `A` to `B`, given their coordinates:
 * those of `B` minus those of `A`, how far to go from `A` to `B` along each axis.
 * After the coordinates subtracted the wrong way, « Presque ! » with a hint, and the question again;
 * after any other answer, the question comes back with the arrow drawn, the coach asking to follow it from `A` to `B`,
 * or, with letters as coordinates, saying that they are those of `B` minus those of `A`.
 * Once right, the student says which mistake the first answer came from (`Reflect`), when one gives it, then reads a tip.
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
        {tex`\overrightarrow{AB}`} ( {ctx.inputs.x} ; {ctx.inputs.y} )
      </Attempt>
    </>
  ),
  grade: (ctx) => [
    ctx.inputs.x.isEqual(ctx.data.AB.components[0]!),
    ctx.inputs.y.isEqual(ctx.data.AB.components[1]!),
  ],
  feedback: (ctx) => {
    const mistakes = createMemo(
      () =>
        ctx.correct
          ? { found: [], offered: {} }
          : findMistakes(
              expr([ctx.inputs.x, ctx.inputs.y], 'vector'),
              ctx.data.AB,
              componentMistakes(ctx.data),
            ),
      { name: 'vector-from-points-mistakes' },
    )
    const drawn = () => drawable(ctx.data.A) && drawable(ctx.data.B)
    const hinted = useHinted('VectorFromPoints')
    return (
      <Show when={!ctx.correct}>
        <Show
          when={!hinted && mistakes().found.includes('reversed')}
          fallback={
            <Scaffold>
              <Coach>
                <Show
                  when={drawn()}
                  fallback={
                    <>
                      Pas tout à fait. Les composantes de {tex`\overrightarrow{AB}`} sont les
                      coordonnées de {tex`B`} moins celles de {tex`A`}.
                    </>
                  }
                >
                  Pas tout à fait. Suis la flèche de {tex`A`} à {tex`B`}
                  {'\u00a0'}: de combien avance-t-elle le long de chaque axe{'\u202f'}?
                </Show>
              </Coach>
              <ctx.Self data={{ ...ctx.data, figure: drawn() }}>
                <Reflect
                  name="\overrightarrow{AB}"
                  answer={expr([ctx.inputs.x, ctx.inputs.y], 'vector')}
                  mistakes={mistakes()}
                >
                  {ctx.next}
                </Reflect>
              </ctx.Self>
            </Scaffold>
          }
        >
          <Coach>
            Presque{'\u202f'}! Pour aller de {tex`A`} à {tex`B`}, dans quel sens avance-t-on
            {'\u202f'}?
          </Coach>
          <AfterHint step="VectorFromPoints">
            <ctx.Self />
          </AfterHint>
        </Show>
      </Show>
    )
  },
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
            value={ctx.state.current.tip}
            onChange={(tip) => ctx.state.set('tip', tip)}
            readOnly={ctx.state.readOnly}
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
          Pas tout à fait{' '}:{' '}
          <Switch>
            <Match when={wrong(0) && wrong(1)}>
              ni l'abscisse ni l'ordonnée de l'extrémité ne correspondent aux composantes de{' '}
              {tex`\vec v`}.
            </Match>
            <Match when={wrong(0)}>
              l'abscisse de l'extrémité ne correspond pas à la première composante de {tex`\vec v`}.
            </Match>
            <Match when={wrong(1)}>
              l'ordonnée de l'extrémité ne correspond pas à la seconde composante de {tex`\vec v`}.
            </Match>
          </Switch>
        </Coach>
        <ctx.Self />
      </Show>
    )
  },
})
