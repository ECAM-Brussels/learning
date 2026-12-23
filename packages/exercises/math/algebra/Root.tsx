import { Attempt, Coach } from '@learning/components'
import { createStep, schemas, tex, type Expression } from '@learning/core'
import { createMemo, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'

/**
 * The data of `Root`, its variable filled in:
 * the one given, or the expression's only unknown, so that the variable is found once.
 */
const RootData = v.pipe(
  v.object({
    /** The expression, in LaTeX. */
    expr: schemas.expr,
    /** Its variable, needed when it has other symbols. */
    variable: v.optional(v.string()),
  }),
  v.rawTransform(({ dataset: { value }, addIssue, NEVER }) => {
    const variable = value.expr.variable(value.variable)
    if (variable === undefined) {
      addIssue({
        message: `Name the variable of ${value.expr.toString()}: it has the unknowns ${value.expr.unknowns().join(', ')}`,
      })
      return NEVER
    }
    return { ...value, variable }
  }),
)

/**
 * The constant term and leading coefficient of a polynomial, and where to look for its roots,
 * by the rational root theorem:
 * `zero` when its constant term is 0, so that 0 is a root;
 * `divisors` of the constant term when its leading coefficient is ±1;
 * `fractions` `p/q` otherwise, `p` dividing the constant term and `q` the leading coefficient;
 * `null` when its coefficients aren't all integers, which gives no such lead.
 */
async function rootFacts(polynomial: Expression<'output'>, variable: string) {
  const coefficients = await polynomial.coefficients(variable)
  const constant = coefficients[0]!
  const leading = coefficients.at(-1)!
  const [integers, constantIsZero, monic] = await Promise.all([
    Promise.all(coefficients.map((c) => c.in('\\mathbb{Z}'))).then((all) => all.every(Boolean)),
    constant.isEqual(0),
    leading.abs().isEqual(1),
  ])
  const hint = !integers ? null : constantIsZero ? 'zero' : monic ? 'divisors' : 'fractions'
  return { constant, leading, hint }
}

/**
 * Asks for a root of an expression in one variable: any value that makes it 0 is right.
 * The variable is the one given, or the expression's only unknown.
 * After a wrong answer, the expression's value there is calculated step by step (`steps`),
 * with where to look for a root of a polynomial with integer coefficients (`rootFacts`),
 * and the question is asked again.
 * `Factor` uses it in its remediation, and passes the root found to the next step.
 *
 * @example
 * <Root id="racine" expr="x^2 - 5x + 6" />
 * <Root id="racine-parametre" expr="x^2 - (a + 1)x + a" variable="x" />
 */
export const Root = createStep({
  skill: 'algebra/polynomial-roots',
  schema: {
    data: RootData,
    inputs: { root: 'expr' },
  },
  grade: (ctx) => ctx.data.expr.checkRoot(ctx.inputs.root, ctx.data.variable),
  prompt: (ctx) => (
    <>
      <p>Détermine une racine de {tex`${ctx.data.expr}`}.</p>
      <Attempt>
        {tex`${ctx.data.variable} =`} <ctx.fields.root />
      </Attempt>
    </>
  ),
  feedback: (root) => {
    const variable = () => root.data.variable
    const facts = createMemo(
      async () => {
        const polynomial = root.data.expr
        const x = variable()
        try {
          return await rootFacts(polynomial, x)
        } catch {
          // Not a polynomial in its variable: no lead to give.
          return null
        }
      },
      { name: 'root-facts' },
    )
    return (
      <Show when={!root.correct}>
        <Coach>
          <p>
            En remplaçant {tex`${variable()}`} par {tex`${root.inputs.root}`} dans{' '}
            {tex`${root.data.expr}`}, on obtient
          </p>
          {tex.steps(root.data.expr.subs({ [variable()]: root.inputs.root }).steps(), '\\neq 0')}
          <Switch>
            <Match when={facts()?.hint === 'zero'}>
              <p>
                Son terme constant est nul{'\u00a0'}: que vaut-elle en {tex`${variable()} = 0`}
                {'\u202f'}?
              </p>
            </Match>
            <Match when={facts()?.hint === 'divisors'}>
              <p>
                Ses racines entières divisent son terme constant, {tex`${facts()!.constant}`}
                {'\u00a0'}: essaie ses diviseurs, positifs et négatifs.
              </p>
            </Match>
            <Match when={facts()?.hint === 'fractions'}>
              <p>
                Ses racines rationnelles s'écrivent {tex`\frac{p}{q}`}, où {tex`p`} divise{' '}
                {tex`${facts()!.constant}`} et {tex`q`} divise {tex`${facts()!.leading}`}.
              </p>
            </Match>
          </Switch>
        </Coach>
        <root.Self />
      </Show>
    )
  },
  name: 'math/algebra/Root',
})
