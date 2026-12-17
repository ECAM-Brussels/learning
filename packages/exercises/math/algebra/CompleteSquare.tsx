import { Attempt, Coach } from '@learning/components'
import { createStep, expr, tex } from '@learning/core'
import { allKeyed } from 'es-toolkit/promise'
import { Match, Show, Switch } from 'solid-js'
import { Expand } from './Expand'
import { MakeSquaredBinomial } from './MakeSquaredBinomial'

/**
 * Asks to complete the square of a quadratic polynomial, shown expanded.
 * The answer must equal the polynomial and contain `x` only once, as in `2(x - 1)^2 + 3`.
 * Its skill is the monic case when the leading coefficient is 1, the general case otherwise.
 *
 * After a wrong answer, the coach looks at the answer's coefficients, from the highest:
 * an answer not of the form `a(x - α)^2 + β` is asked again with the goal recalled;
 * a wrong `a`, with a hint to factor it out first;
 * a wrong remarkable identity leads to `MakeSquaredBinomial` on `x^2 + (b/a)x`;
 * a wrong constant term leads to expanding the answer (`Expand`), to compare it.
 *
 * @example
 * <CompleteSquare id="carre" expr="2(x - 1)^2 + 3" />
 */
export const CompleteSquare = createStep({
  skill: async ({ expr }) =>
    (await expr.coefficients()).at(-1)?.N() === 1
      ? 'algebra/completing-the-square/monic'
      : 'algebra/completing-the-square/general',
  schema: {
    data: {
      /** The polynomial, in LaTeX, in any form: it is shown expanded. */
      expr: 'expr',
    },
    inputs: { attempt: 'expr' },
  },
  compute: {
    asked: async ({ data }) => {
      const [c, b, a] = await data.expr.coefficients('x')
      return {
        a: a!,
        b: b!,
        c: c!,
        monic: a!.N() === 1,
        /** `x^2 + (b/a)x`, which the remarkable identity completes. */
        partial: expr('x^2 + (b/a)x').subs({ a: a!, b: b! }).expand(),
        binomial: expr('(x + b/(2a))^2').subs({ a: a!, b: b! }).simplify(),
      }
    },
    answered: async ({ data, inputs, a, b, c }) => {
      const attempt = inputs.attempt
      // Not a polynomial in x, an answer has no coefficients: none of them is right.
      const coefficients = await attempt.coefficients('x').catch(() => [])
      const isRight = (n: number, expected: typeof a) =>
        coefficients[n] ? coefficients[n].isEqual(expected) : Promise.resolve(false)
      return allKeyed({
        equal: attempt.isEqual(data.expr),
        vertexForm: attempt.isVertexForm('x').catch(() => false),
        rightA: isRight(2, a),
        rightB: isRight(1, b),
        rightC: isRight(0, c),
      })
    },
  },
  prompt: (ctx) => (
    <>
      <p>Complétez le carré{' '}:</p>
      <Attempt>
        {tex`${ctx.data.expr.expand()} =`} {ctx.inputs.attempt}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.computed.vertexForm && ctx.computed.equal,
  feedback: (ctx) => (
    <Switch>
      <Match when={ctx.correct}>
        <Coach>Parfait{' '}!</Coach>
      </Match>
      <Match when={!ctx.computed.vertexForm}>
        <Coach>
          L'objectif de l'exercice est d'écrire l'expression donnée sous la forme
          {tex`
          a(x - \alpha)^2 + \beta`}
          Réessaie{' '}!
        </Coach>
        <ctx.Self />
      </Match>
      <Match when={!ctx.computed.rightA}>
        <Coach>
          Le coefficient de {tex`x^2`} n'est pas correct{' '}!{' '}
          <Show when={!ctx.computed.monic}>
            Indice{' '}: commence par mettre en évidence le coefficient de {tex`x^2`}.
          </Show>
        </Coach>
        <ctx.Self />
      </Match>
      <Match when={!ctx.computed.rightB}>
        <Coach>
          Ton produit remarquable n'est pas correct.
          <Show when={!ctx.computed.monic}>
            {' '}
            Indice{' '}: il faut d'abord mettre en évidence le facteur {tex`${ctx.computed.a}`}
            {' '}:
            {tex`
            ${ctx.data.expr.expand()} = ${ctx.computed.a.N() === -1 ? '-' : ctx.computed.a}( ${ctx.computed.partial} + \ldots )
            `}
          </Show>
        </Coach>
        <MakeSquaredBinomial expr={ctx.computed.partial}>
          <Coach>
            Super, tu as trouvé le bon produit remarquable{' '}: {tex`${ctx.computed.binomial}`}.
            Réessaie maintenant{' '}!
          </Coach>
          <ctx.Self />
        </MakeSquaredBinomial>
      </Match>
      <Match when={!ctx.computed.rightC}>
        <Coach>Ton produit remarquable est correct, mais pas le terme constant.</Coach>
        <Expand expr={ctx.inputs.attempt}>
          {(expanded) => (
            <>
              <Coach>
                On voit que le développement de ta réponse,{' '}
                {tex`${expanded.inputs.attempt.simplify()}`}, n'a pas le même terme constant que
                l'expression de départ. Réessaie{' '}!
              </Coach>
              <ctx.Self />
            </>
          )}
        </Expand>
      </Match>
    </Switch>
  ),
})
