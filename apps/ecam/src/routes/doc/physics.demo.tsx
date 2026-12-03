import { Attempt } from '@learning/components'
import {
  createStep,
  describeDimensionIssue,
  describeNumericIssue,
  expr,
  type Expression,
  tex,
} from '@learning/core'
import { For, Show } from 'solid-js'

const symbols = { g: 'm/s^2', h: 'm', m: 'kg' }

export const FallSpeed = createStep({
  schema: { data: {}, inputs: { attempt: 'expr' } },
  prompt: (ctx) => (
    <>
      <p>
        Une pierre de masse {tex`m`} tombe sans vitesse initiale d'une hauteur {tex`h`}. Exprimez sa
        vitesse au sol en fonction de {tex`g`}, {tex`h`} et {tex`m`} s'il le faut :
      </p>
      <Attempt>
        {tex`v =`} {ctx.inputs.attempt}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.inputs.attempt.isEqual('\\sqrt{2gh}'),
  feedback: (ctx) => {
    const issues = () => ctx.inputs.attempt.dimension(symbols).issues
    return (
      <Show when={!ctx.correct}>
        <Show
          when={issues().length > 0}
          fallback={
            <p>
              {ctx.inputs.attempt.hasDimension('m/s', symbols)
                ? "Votre expression est bien une vitesse, mais ce n'est pas la bonne."
                : `Votre expression ne se mesure pas en m/s, mais en ${ctx.inputs.attempt.dimension(symbols).dimension?.text}.`}
            </p>
          }
        >
          <For each={issues()}>{(issue) => <p>{describeDimensionIssue(issue)}</p>}</For>
        </Show>
        <ctx.Self />
      </Show>
    )
  },
})

const suspects = {
  'km/h': 'Votre résultat est en km/h : convertissez-le en m/s.',
  '1.3 h': '1 h 30 ne fait pas 1,3 h, mais 1,5 h.',
}

/** The answer, typed in a math field as LaTeX, in m/s. */
const speed = (attempt: Expression<'output'>) => expr(attempt.rawInput as string, 'm/s')

export const AverageSpeed = createStep({
  schema: { data: {}, inputs: { attempt: 'expr' } },
  prompt: (ctx) => (
    <>
      <p>Une voiture parcourt 120 km en 1 h 30. Quelle est sa vitesse moyenne, en m/s ?</p>
      <Attempt>
        {tex`v =`} {ctx.inputs.attempt} {tex`\mathrm{m/s}`}
      </Attempt>
    </>
  ),
  grade: async (ctx) =>
    (await speed(ctx.inputs.attempt).isEqual(['22.22', 'm/s'], { tolerance: '1%' })) ?? false,
  feedback: (ctx) => {
    const issue = () =>
      speed(ctx.inputs.attempt).diagnose(['22.22', 'm/s'], {
        suspects: { 'km/h': ['80', 'm/s'], '1.3 h': ['25.64', 'm/s'] },
      })
    return (
      <Show when={!ctx.correct}>
        <Show when={issue()}>{(found) => <p>{describeNumericIssue(found(), suspects)}</p>}</Show>
        <ctx.Self />
      </Show>
    )
  },
})

export const TrainDistance = createStep({
  schema: { data: {}, inputs: { attempt: 'quantity' } },
  prompt: (ctx) => (
    <>
      <p>Un train roule à 90 km/h pendant 20 minutes. Quelle distance parcourt-il ?</p>
      <Attempt>
        {tex`d =`} {ctx.inputs.attempt}
      </Attempt>
    </>
  ),
  grade: async (ctx) =>
    (await ctx.inputs.attempt.isEqual(['30', 'km'], { tolerance: '1%' })) ?? false,
  feedback: (ctx) => (
    <Show when={!ctx.correct}>
      <Show when={ctx.inputs.attempt.diagnose(['30', 'km'])}>
        {(found) => <p>{describeNumericIssue(found())}</p>}
      </Show>
      <ctx.Self />
    </Show>
  ),
})
