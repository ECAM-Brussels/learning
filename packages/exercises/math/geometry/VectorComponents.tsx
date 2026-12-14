import { Attempt, Board, Coach, PointInput } from '@learning/components'
import { createStep, expr, schemas, tex } from '@learning/core'
import { createMemo, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { findMistakes, WhichMistake, type Mistake } from '../../WhichMistake'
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
    },
    sum: {
      said: "J'ai additionné les coordonnées de A et de B",
      doing: 'en additionnant les coordonnées de A et de B',
      gives: [data.A.add(data.B)],
    },
    copied: {
      said: "J'ai recopié les coordonnées de B",
      doing: 'en recopiant les coordonnées de B',
      gives: [data.B],
    },
  }
}

/** What the components of `AB` mean, for the coach of `VectorFromPoints`. */
const ComponentsMeaning = () => (
  <>
    Les composantes de {tex`\overrightarrow{AB}`} disent comment aller de {tex`A`} à {tex`B`}
    {'\u00a0'}: de combien se déplacer le long de l'axe des abscisses, puis de l'axe des ordonnées.
  </>
)

/**
 * Asks for the components of the vector from `A` to `B`, given their coordinates:
 * those of `B` minus those of `A`, how far to go from `A` to `B` along each axis.
 * After the coordinates subtracted the wrong way, added, or those of `B` copied,
 * the student says which mistake it was (`WhichMistake`);
 * the order of the subtraction is corrected at once,
 * otherwise the coach says what the components mean, and the question comes back with the arrow drawn.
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
    const found = () => mistakes().found
    const drawn = () => drawable(ctx.data.A) && drawable(ctx.data.B)
    return (
      <Show when={!ctx.correct}>
        <Show
          when={found().length > 0}
          fallback={
            <>
              <Coach>
                Pas tout à fait. <ComponentsMeaning />
              </Coach>
              <ctx.Self data={{ ...ctx.data, figure: drawn() }} />
            </>
          }
        >
          <Coach>
            {found().includes('reversed') ? <>Presque{'\u202f'}!</> : 'Pas tout à fait.'}
          </Coach>
          <WhichMistake name="\overrightarrow{AB}" mistakes={mistakes().offered} found={found()}>
            <Show
              when={found().includes('reversed')}
              fallback={
                <>
                  <Coach>
                    <ComponentsMeaning />
                  </Coach>
                  <ctx.Self data={{ ...ctx.data, figure: drawn() }} />
                </>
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
