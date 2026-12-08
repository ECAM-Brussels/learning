import { Attempt } from '@learning/components'
import { createStep, expr, tex } from '@learning/core'
import type { SkillId } from '@learning/skills'
import { Show } from 'solid-js'
import { Root } from './Root'

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))

/**
 * The technique a polynomial calls for, from its coefficients, constant first:
 * taking out a common factor comes first, then the remarkable identities, otherwise its roots.
 * Coefficients that aren't numbers, such as parameters, leave it to factoring in general.
 *
 * @example
 * factoringSkill([-9, 0, 1]) // 'algebra/factoring/difference-of-squares', for x^2 - 9
 */
export function factoringSkill(coefficients: readonly number[]): SkillId {
  const nonzero = coefficients.filter((c) => c !== 0)
  if (nonzero.length < 2 || nonzero.some((c) => !Number.isFinite(c))) return 'algebra/factoring'
  const integers = nonzero.every(Number.isInteger)
  if (coefficients[0] === 0 || (integers && nonzero.map(Math.abs).reduce(gcd) > 1)) {
    return 'algebra/factoring/common-factor'
  }
  if (coefficients.length === 3) {
    const [c, b, a] = coefficients as [number, number, number]
    if (b === 0 && a * c < 0) return 'algebra/factoring/difference-of-squares'
    if (b * b === 4 * a * c) return 'algebra/factoring/perfect-square'
  }
  return 'algebra/factoring/from-roots'
}

/**
 * Asks to factor a polynomial completely.
 * The answer must equal the polynomial and be factored, however it is written:
 * `(x - 2)(x - 3)` and `(3 - x)(2 - x)` are both right.
 * After a wrong answer, the student is guided:
 * find a root, then the factor of that root, then factor again.
 * A video on factoring is shown beside it.
 * Its skill is the technique the polynomial calls for, as `factoringSkill` finds it.
 *
 * @example
 * <Factor id="factorisation" expr="x^2 - 5x + 6" />
 * // In a series:
 * <Sequence id="factorisations">
 *   <Factor expr="x^2 - 9" />
 *   <Factor expr="2x^2 + 4x + 2" />
 * </Sequence>
 */
export const Factor = createStep({
  skill: async ({ expr }) => factoringSkill((await expr.coefficients()).map((c) => c.N())),
  schema: {
    data: {
      /** The polynomial to factor, in LaTeX, such as `'x^2 - 5x + 6'`. */
      expr: 'expr',
    },
    inputs: { attempt: 'expr' },
  },
  options: {
    video: 'https://youtube.com/embed/32u4Pr0-XDk',
  },
  prompt: (ctx) => (
    <>
      <p>
        Factorise <strong>complètement</strong> l'expression suivante:
      </p>
      <Attempt>
        {tex`${ctx.data.expr} =`} {ctx.inputs.attempt}
      </Attempt>
    </>
  ),
  grade: ({ inputs: { attempt }, data: { expr } }) => [attempt.isEqual(expr), attempt.isFactored()],
  feedback: (ctx) => (
    <Show when={!ctx.correct}>
      <Root expr={ctx.data.expr}>
        {(rootCtx) => (
          <FactorFromRoot root={rootCtx.inputs.root}>
            <ctx.Self />
          </FactorFromRoot>
        )}
      </Root>
    </Show>
  ),
})

const FactorFromRoot = createStep({
  skill: 'algebra/factoring/factor-of-root',
  schema: {
    data: { root: 'expr' },
    inputs: { factor: 'expr' },
  },
  grade: (ctx) => ctx.inputs.factor.isEqual(expr(`x - a`).subs({ a: ctx.data.root })),
  prompt: (ctx) => (
    <>
      <p>
        Quel facteur est associé à la racine <strong>{tex`${ctx.data.root}`}</strong> ?
      </p>
      <Attempt>
        {tex`y =`} {ctx.inputs.factor}
      </Attempt>
    </>
  ),
  feedback: (ctx) => {
    function factor(subs?: boolean) {
      const expr = ctx.inputs.factor
      return subs ? expr.subs({ x: ctx.data.root }).simplify() : expr
    }
    return (
      <Show when={!ctx.correct}>
        <p>
          N'oubliez pas que le facteur {tex`${factor()}`} doit également avoir comme racine{' '}
          {tex`${ctx.data.root}`}. Cependant, dans ce cas-ci, on a
        </p>
        {tex`
          ${factor()}
          = ${factor(true)}
          = ${factor(true).simplify()}
        `}
        <ctx.Self />
      </Show>
    )
  },
})
