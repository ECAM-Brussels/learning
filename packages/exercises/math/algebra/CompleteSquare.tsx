import { Attempt, Coach, Scope } from '@learning/components'
import { createStep, expr, tex } from '@learning/core'
import { Expand } from '@learning/exercises/math/algebra/Expand'
import { MakeSquaredBinomial } from '@learning/exercises/math/algebra/MakeSquaredBinomial'
import { allKeyed } from 'es-toolkit/promise'
import { createMemo, Match, Show, Switch } from 'solid-js'

/**
 * Asks to complete the square of a quadratic polynomial, shown expanded.
 * The answer must equal the polynomial and contain `x` only once, as in `2(x - 1)^2 + 3`.
 *
 * @example
 * <CompleteSquare id="carre" expr="2(x - 1)^2 + 3" />
 */
export const CompleteSquare = createStep({
  name: 'math/algebra/complete-square',
  schema: {
    data: {
      /** The polynomial, in LaTeX, in any form: it is shown expanded. */
      expr: 'expr',
    },
    inputs: { attempt: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>Complétez le carré{'\u00a0'}:</p>
      <Attempt>
        {tex`${ctx.data.expr.expand()} =`} {ctx.inputs.attempt}
      </Attempt>
    </>
  ),
  async grade(ctx) {
    const { hasOneX, equal } = await allKeyed({
      hasOneX: ctx.inputs.attempt.count('x') === 1,
      equal: ctx.inputs.attempt.isEqual(ctx.data.expr),
    })
    return hasOneX && equal
  },
  feedback: (ctx) => {
    const attempt = () => ctx.inputs.attempt
    const hasOneX = createMemo(() => attempt().count('x') === 1)
    const degree = createMemo(() => attempt().degree())
    const isExpanded = createMemo(() => attempt().isExpanded())

    return (
      <Switch>
        <Match when={degree() !== 2 || !hasOneX() || isExpanded()}>
          <Coach>
            L'objectif de l'exercice est d'écrire l'expression donnée sous la forme
            {tex`
            a(x - \alpha)^2 + \beta`}
            Réessaie{'\u202f'}!
          </Coach>
          <ctx.Self />
        </Match>
        <Match when={degree() === 2}>
          <Scope>
            {() => {
              const coeff = (n: number) => ctx.data.expr.coeff('x', n)
              const correctCoeff = (n: number) => attempt().coeff('x', n).isEqual(coeff(n))
              const a = () => coeff(2)
              const b = () => coeff(1)
              const correctA = createMemo(() => correctCoeff(2))
              const correctB = createMemo(() => correctCoeff(1))
              const correctC = createMemo(() => correctCoeff(0))
              const partialPoly = () => expr('x^2 + (b/a)x').subs({ a: a(), b: b() }).expand()
              const isMonic = createMemo(() => a().isEqual(1))
              const isAntiMonic = createMemo(() => a().isEqual(-1))
              return (
                <Switch fallback={<Coach>Parfait{'\u202f'}!</Coach>}>
                  <Match when={!correctA()}>
                    <>
                      <Coach>
                        Le coefficient de {tex`x^2`} n'est pas correct{'\u202f'}!{' '}
                        <Show when={!isMonic()}>
                          Indice{'\u00a0'}: commence par mettre en évidence le coefficient de{' '}
                          {tex`x^2`}.
                        </Show>
                      </Coach>
                      <ctx.Self />
                    </>
                  </Match>
                  <Match when={!correctB() && isMonic()}>
                    <>
                      <Coach>Ton produit remarquable n'est pas correct.</Coach>
                      <MakeSquaredBinomial expr={partialPoly()}>
                        {() => (
                          <>
                            <Coach>
                              Super, tu as trouvé le bon produit remarquable:{' '}
                              {tex`${expr('(x + b/2)^2').subs({ b: b() }).simplify()}`}. Réessaie
                              maintenant{'\u202f'}!
                            </Coach>
                            <ctx.Self />
                          </>
                        )}
                      </MakeSquaredBinomial>
                    </>
                  </Match>
                  <Match when={!correctB()}>
                    <>
                      <Coach>
                        Ton produit remarquable n'est pas correct. Indice{'\u00a0'}: il faut d'abord
                        mettre en évidence le facteur {tex`${a()}:`}
                        <Show when={!isAntiMonic()}>
                          {tex`
                          ${ctx.data.expr.expand()} = ${a()}( ${partialPoly()} + \ldots )
                          `}
                        </Show>
                        <Show when={isAntiMonic()}>
                          {tex`
                          ${ctx.data.expr.expand()} = -( ${partialPoly()} + \ldots )
                          `}
                        </Show>
                      </Coach>
                      <MakeSquaredBinomial expr={partialPoly()}>
                        {() => (
                          <>
                            <Coach>
                              Super, tu as trouvé le bon produit remarquable:{' '}
                              {tex`${expr('(x + b/(2a))^2').subs({ a: a(), b: b() }).simplify()}`}.
                              Réessaie maintenant{'\u202f'}!
                            </Coach>
                            <ctx.Self />
                          </>
                        )}
                      </MakeSquaredBinomial>
                    </>
                  </Match>
                  <Match when={!correctC()}>
                    <>
                      <Coach>
                        Ton produit remarquable est correct, mais pas le terme constant.
                      </Coach>
                      <Expand expr={attempt()}>
                        {(expandCtx) => (
                          <>
                            <Coach>
                              On voit que le développement de ta réponse{' '}
                              {tex`${expandCtx.inputs.attempt.simplify()}`} n'a pas le même terme
                              constant que l'expression de départ. Réessaie{'\u202f'}!
                            </Coach>
                            <ctx.Self />
                          </>
                        )}
                      </Expand>
                    </>
                  </Match>
                </Switch>
              )
            }}
          </Scope>
        </Match>
      </Switch>
    )
  },
})
