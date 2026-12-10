import { Attempt, Coach } from '@learning/components'
import { createStep, expr, tex } from '@learning/core'
import { createMemo, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'
import { AxesFigure } from './AxesFigure'
import {
  CoordinatePythagoras,
  point,
  scaffoldingEntries,
  scaffoldingIssue,
} from './CoordinatePythagoras'

/**
 * The data of `VectorNorm`: the vector, by its `components` or as the vector from `A` to `B`, and the scaffolding,
 * then, filled in once, the points its arrow joins, from the origin when given by its components.
 */
export const VectorNormData = v.pipe(
  v.object({
    /** The components of the vector, such as `['3', '4']`. */
    components: v.optional(point),
    /** The coordinates of `A`, for the vector from `A` to `B`. */
    A: v.optional(point),
    /** The coordinates of `B`. */
    B: v.optional(point),
    ...scaffoldingEntries,
  }),
  v.check(
    (data) => (data.components ? !data.A && !data.B : !!data.A && !!data.B),
    'Give the components of the vector, or the points A and B',
  ),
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
 * Asks for the exact norm of a vector of the plane,
 * given by its `components`, or as the vector from `A` to `B`, whose coordinates are given.
 * Its scaffolding is part of its data, as for `CoordinatePythagoras`:
 * the vector drawn in a coordinate system (by default, or `figure={false}`),
 * `triangle` the right triangle whose hypotenuse it is, `legs` the lengths of its sides.
 * After a negative norm or its square, it says so and asks again.
 * After another wrong answer, it says what it comes from when it is a frequent mistake
 * (the coordinates of `A` and `B` added, or the norm of one of them),
 * then asks again with more scaffolding:
 * the figure, then the triangle, then the lengths of its sides,
 * and with all of it, the length of the arrow in Pythagoras's words (`CoordinatePythagoras`),
 * then the norm again.
 *
 * @example
 * <VectorNorm id="norme" components={['-2', '5']} triangle />
 * <VectorNorm id="norme-ab" A={['1', '-2']} B={['4', '2']} />
 * <VectorNorm id="norme-coordonnees" components={['6', '2']} figure={false} />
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
            <p>Calcule la valeur exacte de la norme du vecteur {tex`\vec v = ${components()}`}.</p>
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
    const issue = createMemo(
      () =>
        ctx.correct
          ? undefined
          : ctx.inputs.norm.diagnose(ctx.data.norm, {
              suspects: ctx.data.A
                ? {
                    sum: ctx.data.from.add(ctx.data.to).norm(),
                    originB: ctx.data.to.norm(),
                    originA: ctx.data.from.norm(),
                  }
                : undefined,
            }),
      { name: 'vector-norm-diagnosis' },
    )
    const mistake = () => {
      const found = issue()
      if (found?.code === 'suspect') return found.name
      if (found?.code === 'power' && found.exponent === 2) return 'square'
      return found?.code
    }
    const norm = () => `\\|${ctx.data.name}\\|`
    const origin = () => (mistake() === 'originA' ? 'A' : 'B')
    return (
      <Show when={!ctx.correct}>
        <Switch>
          <Match when={mistake() === 'sign'}>
            <Coach>
              {tex`${norm()}^2`} vaut bien le carré de ta réponse, mais une norme, une longueur, est
              positive.
            </Coach>
          </Match>
          <Match when={mistake() === 'square'}>
            <Coach>
              Tu as trouvé {tex`${norm()}^2 = ${ctx.inputs.norm}`}. Que vaut alors {tex`${norm()}`}
              {' '}?
            </Coach>
          </Match>
          <Match when={mistake() === 'sum'}>
            <Coach>
              Ta réponse vient de la somme des coordonnées de {tex`A`} et de {tex`B`}, et non de
              leur différence.
            </Coach>
          </Match>
          <Match when={mistake() === 'originA' || mistake() === 'originB'}>
            <Coach>
              Ta réponse est la norme de {tex`\overrightarrow{O${origin()}}`}, de l'origine à{' '}
              {tex`${origin()}`}, et non celle de {tex`\overrightarrow{AB}`}.
            </Coach>
          </Match>
        </Switch>
        <Switch
          fallback={
            <>
              <Coach>
                <Show
                  when={ctx.data.A}
                  fallback={
                    <>
                      Tracée depuis l'origine, la flèche de {tex`\vec v`} va de{' '}
                      {tex`A${ctx.data.from.coordinates()}`} à {tex`B${ctx.data.to.coordinates()}`}
                      {' '}: sa norme est la longueur {tex`AB`}.
                    </>
                  }
                >
                  La norme de {tex`\overrightarrow{AB}`} est la longueur {tex`AB`}.
                </Show>
              </Coach>
              <CoordinatePythagoras A={ctx.data.from} B={ctx.data.to} triangle legs>
                <Coach>
                  Cette longueur est la norme de {tex`${ctx.data.name}`}
                  {' '}: utilise-la pour répondre.
                </Coach>
                <ctx.Self />
              </CoordinatePythagoras>
            </>
          }
        >
          <Match when={mistake() === 'sign' || mistake() === 'square'}>
            <ctx.Self />
          </Match>
          <Match when={!ctx.data.figure}>
            <Coach>Représentons {tex`${ctx.data.name}`} dans un repère.</Coach>
            <ctx.Self data={{ ...ctx.data, figure: true }} />
          </Match>
          <Match when={!ctx.data.triangle}>
            <Coach>
              Traçons le triangle rectangle dont la flèche de {tex`${ctx.data.name}`} est
              l'hypoténuse, ses autres côtés parallèles aux axes.
            </Coach>
            <ctx.Self data={{ ...ctx.data, triangle: true }} />
          </Match>
          <Match when={!ctx.data.legs}>
            <Coach>Mesurons les côtés de l'angle droit, le long des axes.</Coach>
            <ctx.Self data={{ ...ctx.data, legs: true }} />
          </Match>
        </Switch>
      </Show>
    )
  },
})
