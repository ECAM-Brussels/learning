import { Attempt, Coach } from '@learning/components'
import { createStep, expr, schemas, tex, type Expression } from '@learning/core'
import { createMemo, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { GridFigure } from './GridFigure'
import { GridPythagoras } from './GridPythagoras'

/**
 * The data of `VectorNorm`: the coordinates of the vector, and how much of its figure is shown,
 * from the components alone to the vector drawn with its right triangle and the lengths of its legs.
 */
export const VectorNormData = v.pipe(
  v.object({
    /** The first coordinate. */
    x: schemas.expr,
    /** The second coordinate. */
    y: schemas.expr,
    /** Whether the vector is drawn on a grid, rather than given by its coordinates; `true` by default. */
    figure: v.optional(v.boolean(), true),
    /** Whether the right triangle whose hypotenuse is the vector is drawn. */
    triangle: v.optional(v.boolean(), false),
    /** Whether the sides of its right angle are labelled with their lengths. */
    legs: v.optional(v.boolean(), false),
  }),
  v.check(
    (data) => !data.legs || data.triangle,
    'The legs are labelled on a triangle: add triangle',
  ),
  v.check(
    (data) => !data.triangle || data.figure,
    'A triangle is drawn on a figure: remove figure={false}',
  ),
  v.check(
    (data) => !data.figure || (Number.isInteger(data.x.N()) && Number.isInteger(data.y.N())),
    'A grid needs whole coordinates: add figure={false}',
  ),
)

/** The norm of the vector, exact. */
const normOf = (data: { x: Expression<'output'>; y: Expression<'output'> }) =>
  expr('\\sqrt{x^2 + y^2}').subs({ x: data.x, y: data.y })

/**
 * Asks for the exact norm of a vector of the plane, given by its coordinates or drawn on a grid.
 * Its scaffolding is part of its data, so that the answer saved tells what the student saw:
 * the vector alone, `triangle` the right triangle whose hypotenuse it is, `legs` the lengths of its sides.
 * After a negative norm or its square, it says so and asks again.
 * After any other wrong answer, it asks again with more scaffolding:
 * the vector drawn, then its triangle, then the lengths of its legs,
 * and with all of it, the length of the arrow in the words of `Pythagoras` (`GridPythagoras`),
 * then the norm again.
 *
 * @example
 * <VectorNorm id="norme" x="-2" y="5" triangle />
 * <VectorNorm id="norme-coordonnees" x="6" y="2" figure={false} />
 */
export const VectorNorm = createStep({
  skill: 'geometry/vectors/norm',
  schema: {
    data: VectorNormData,
    inputs: { norm: 'exact' },
  },
  prompt: (ctx) => (
    <>
      <Show
        when={ctx.data.figure}
        fallback={
          <p>
            Calcule la valeur exacte de la norme du vecteur{' '}
            {tex`\vec v = \begin{pmatrix} ${ctx.data.x} \\ ${ctx.data.y} \end{pmatrix}`}.
          </p>
        }
      >
        <p>
          Calcule la valeur exacte de la norme du vecteur {tex`\vec v`} représenté sur le
          quadrillage.
        </p>
        <GridFigure
          x={ctx.data.x}
          y={ctx.data.y}
          triangle={ctx.data.triangle}
          legs={ctx.data.legs}
          vector="\vec v"
        />
      </Show>
      <Attempt>
        {tex`\|\vec v\| =`} {ctx.inputs.norm}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.inputs.norm.isEqual(normOf(ctx.data)),
  feedback: (ctx) => {
    const issue = createMemo(
      () => (ctx.correct ? undefined : ctx.inputs.norm.diagnose(normOf(ctx.data))),
      { name: 'vector-norm-diagnosis' },
    )
    const mistake = () => {
      const found = issue()
      if (found?.code === 'power' && found.exponent === 2) return 'square'
      return found?.code
    }
    return (
      <Show when={!ctx.correct}>
        <Switch
          fallback={
            <>
              <Coach>
                La norme de {tex`\vec v`} est la longueur de sa flèche, l'hypoténuse du triangle
                tracé{' '}: calculons-la avec le théorème de Pythagore.
              </Coach>
              <GridPythagoras x={ctx.data.x} y={ctx.data.y} legs>
                <Coach>
                  Cette longueur est la norme de {tex`\vec v`}
                  {' '}: utilise-la pour répondre.
                </Coach>
                <ctx.Self />
              </GridPythagoras>
            </>
          }
        >
          <Match when={mistake() === 'sign'}>
            <Coach>
              {tex`\|\vec v\|^2`} vaut bien le carré de ta réponse, mais une norme, une longueur,
              est positive.
            </Coach>
            <ctx.Self />
          </Match>
          <Match when={mistake() === 'square'}>
            <Coach>
              Tu as trouvé {tex`\|\vec v\|^2 = ${ctx.inputs.norm}`}. Que vaut alors{' '}
              {tex`\|\vec v\|`}
              {' '}?
            </Coach>
            <ctx.Self />
          </Match>
          <Match when={!ctx.data.figure}>
            <Coach>
              {tex`${ctx.inputs.norm}`} n'est pas la longueur de la flèche de {tex`\vec v`}.
              Représentons-le sur un quadrillage.
            </Coach>
            <ctx.Self data={{ ...ctx.data, figure: true }} />
          </Match>
          <Match when={!ctx.data.triangle}>
            <Coach>
              {tex`${ctx.inputs.norm}`} n'est pas la longueur de la flèche de {tex`\vec v`}. Traçons
              le triangle rectangle dont elle est l'hypoténuse.
            </Coach>
            <ctx.Self data={{ ...ctx.data, triangle: true }} />
          </Match>
          <Match when={!ctx.data.legs}>
            <Coach>Comptons les carreaux le long des côtés de l'angle droit.</Coach>
            <ctx.Self data={{ ...ctx.data, legs: true }} />
          </Match>
        </Switch>
      </Show>
    )
  },
})
