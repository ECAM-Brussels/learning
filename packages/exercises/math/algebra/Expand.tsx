import { Attempt, Coach } from '@learning/components'
import { createStep, tex } from '@learning/core'
import { allKeyed } from 'es-toolkit'
import { Match, Switch } from 'solid-js'

/**
 * Asks to expand an expression completely.
 * The answer must equal the expression and be expanded, however its terms are ordered.
 * After a wrong answer, the coach says whether it isn't equal to the expression or not fully expanded,
 * and the question is asked again.
 *
 * @example
 * <Expand id="developpement" expr="(x + 2)^2" />
 * // With a hint of your own after a wrong answer:
 * <Expand
 *   id="identite"
 *   expr="(x + 2)^2"
 *   feedback={(ctx) => (
 *     <Show when={!ctx.correct}>
 *       <p>Rappelez-vous que {tex`(a + b)^2 = a^2 + 2ab + b^2`}.</p>
 *       <ctx.Self />
 *     </Show>
 *   )}
 * />
 */
export const Expand = createStep({
  skill: 'algebra/expanding',
  schema: {
    data: {
      /** The expression to expand, in LaTeX, such as `'(x + 2)^2'`. */
      expr: 'expr',
    },
    inputs: { attempt: 'expr' },
  },
  compute: {
    answered: ({ data, inputs }) =>
      allKeyed({
        equal: inputs.attempt.isEqual(data.expr),
        expanded: inputs.attempt.isExpanded(),
      }),
  },
  prompt: (ctx) => (
    <>
      <p>
        Développe <strong>complètement</strong> l'expression suivante:
      </p>
      <Attempt>
        {tex`${ctx.data.expr} =`} {ctx.inputs.attempt}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.computed.equal && ctx.computed.expanded,
  feedback: (ctx) => (
    <Switch>
      <Match when={!ctx.computed.equal}>
        <Coach>Ton développement n'est pas correct.</Coach>
        <ctx.Self />
      </Match>
      <Match when={!ctx.computed.expanded}>
        <Coach>Tu n'as pas entièrement développé ta réponse.</Coach>
        <ctx.Self />
      </Match>
    </Switch>
  ),
})
