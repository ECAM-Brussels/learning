import { Attempt, Coach } from '@learning/components'
import { createStep, expr, tex } from '@learning/core'
import { allKeyed } from 'es-toolkit/promise'
import { Match, Switch } from 'solid-js'
import { CompleteSquare } from '../algebra/CompleteSquare'

/**
 * Asks for the vertex of the parabola `y = ax^2 + bx + c`, as the translations of `y = ax^2` it shows.
 * After a wrong answer, the coach says which coordinate is wrong when the other is right;
 * when both are, the student completes the square (`CompleteSquare`),
 * then is asked the same question about the completed square, which shows both translations.
 *
 * @example
 * <ParabolaVertex id="sommet" expr="x^2 - 6x + 2" />
 */
export const ParabolaVertex = createStep({
  skill: 'algebra/completing-the-square',
  schema: {
    data: {
      /** The polynomial of degree 2, in LaTeX, in any form. */
      expr: 'expr',
    },
    inputs: { x: 'expr', y: 'expr' },
  },
  compute: {
    asked: async ({ data }) => {
      const [c, b, a] = await data.expr.coefficients('x')
      const h = expr('-b / (2a)').subs({ a: a!, b: b! }).simplify()
      const k = expr('c - b^2 / (4a)').subs({ a: a!, b: b!, c: c! }).simplify()
      return {
        h,
        k,
        completed: expr('a(x - h)^2 + k').subs({ a: a!, h, k }).simplify(),
        vertexForm: await data.expr.isVertexForm('x'),
      }
    },
    answered: ({ inputs, h, k }) =>
      allKeyed({ rightX: inputs.x.isEqual(h), rightY: inputs.y.isEqual(k) }),
  },
  prompt: (ctx) => (
    <>
      <p>Déterminez les coordonnées du sommet de la parabole d'équation{' '}:</p>
      {tex`
      y = ${ctx.data.expr}
      `}
      <Attempt>
        {tex`x =`} {ctx.inputs.x} et {tex`y =`} {ctx.inputs.y}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.computed.rightX && ctx.computed.rightY,
  feedback: (ctx) => (
    <Switch>
      <Match when={ctx.correct}>
        <Coach>
          Parfait{' '}! En effet, en complétant le carré, on voit que
          {tex`
          ${ctx.data.expr} = ${ctx.computed.completed},
          `}
          donc il y a bien une translation de {tex`${ctx.computed.h}`} en {tex`x`}, et de{' '}
          {tex`${ctx.computed.k}`} en {tex`y`}.
        </Coach>
      </Match>
      <Match when={ctx.computed.rightX}>
        <Coach>
          La translation en {tex`x`} est correcte, mais pas celle en {tex`y`}
          {' '}!
        </Coach>
        <ctx.Self />
      </Match>
      <Match when={ctx.computed.rightY}>
        <Coach>
          La translation en {tex`y`} est correcte, mais pas celle en {tex`x`}
          {' '}!
        </Coach>
        <ctx.Self />
      </Match>
      <Match when={ctx.computed.vertexForm}>
        <Coach>Les deux translations sont fausses{' '}!</Coach>
        <ctx.Self />
      </Match>
      <Match when={!ctx.computed.vertexForm}>
        <Coach>
          Pour faire apparaître les translations de la parabole, je te propose d'abord l'exercice
          suivant{' '}:
        </Coach>
        <CompleteSquare expr={ctx.data.expr}>
          {(completed) => (
            <>
              <Coach>
                Tu as bien complété le carré, ce qui fait apparaître les translations de la
                parabole. Réessaie maintenant{' '}!
              </Coach>
              {/* The same question, about the completed square: it keeps what follows it. */}
              <ctx.Self data={{ expr: completed.inputs.attempt }} />
            </>
          )}
        </CompleteSquare>
      </Match>
    </Switch>
  ),
})
