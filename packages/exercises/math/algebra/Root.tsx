import { Attempt, Coach } from '@learning/components'
import { createStep, expr, schemas, tex, type Expression } from '@learning/core'
import { createMemo, Match, Show, Switch } from 'solid-js'
import * as v from 'valibot'

/**
 * Where to look for a root of a polynomial with integer coefficients, by the rational root theorem:
 * `zero` when its constant term is 0, so that 0 is a root;
 * `divisors` of the constant term when its leading coefficient is ±1;
 * `fractions` `p/q` otherwise, `p` dividing the constant term and `q` the leading coefficient;
 * `null` when its coefficients aren't all integers, which gives no such lead.
 *
 * @example
 * rootHint({ integers: true, constantIsZero: false, monic: true }) // 'divisors'
 */
export function rootHint(facts: { integers: boolean; constantIsZero: boolean; monic: boolean }) {
  if (!facts.integers) return null
  if (facts.constantIsZero) return 'zero'
  return facts.monic ? 'divisors' : 'fractions'
}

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
    const unknowns = value.expr.unknowns()
    const variable = value.variable ?? (unknowns.length === 1 ? unknowns[0] : undefined)
    if (variable === undefined) {
      addIssue({
        message: `Name the variable of ${value.expr.toString()}: it has the unknowns ${unknowns.join(', ')}`,
      })
      return NEVER
    }
    return { ...value, variable }
  }),
)

/** The coefficients of a polynomial and what they tell of where its roots are, from the CAS. */
async function rootFacts(polynomial: Expression<'output'>, variable: string) {
  const coefficients = await polynomial.coefficients(variable)
  const constant = coefficients[0]!
  const leading = coefficients.at(-1)!
  const [integers, constantIsZero, monic] = await Promise.all([
    Promise.all(coefficients.map((c) => c.in('\\mathbb{Z}'))).then((all) => all.every(Boolean)),
    constant.isEqual(0),
    leading.abs().isEqual(1),
  ])
  return { constant, leading, hint: rootHint({ integers, constantIsZero, monic }) }
}

/**
 * Asks for a root of an expression in one variable: any value that makes it 0 is right.
 * The variable is the one given, or the expression's only unknown.
 * After a wrong answer, the expression's value there is shown,
 * with where to look for a root of a polynomial with integer coefficients (`rootHint`),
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
        {tex`${ctx.data.variable} =`} {ctx.inputs.root}
      </Attempt>
    </>
  ),
  feedback: (root) => {
    const variable = () => root.data.variable
    const facts = createMemo(
      async () => {
        const polynomial = expr(root.data.expr)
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
            En {tex`${variable()} = ${root.inputs.root}`}, l'expression vaut{' '}
            {tex`${root.data.expr.subs({ [variable()]: root.inputs.root }).simplify()}`}, et non{' '}
            {tex`0`}.
          </p>
          <Show when={facts()}>
            {(f) => (
              <Switch>
                <Match when={f().hint === 'zero'}>
                  <p>
                    Son terme constant est nul{' '}: que vaut-elle en {tex`${variable()} = 0`}
                    {' '}?
                  </p>
                </Match>
                <Match when={f().hint === 'divisors'}>
                  <p>
                    Ses racines entières divisent son terme constant, {tex`${f().constant}`}
                    {' '}: essaie ses diviseurs, positifs et négatifs.
                  </p>
                </Match>
                <Match when={f().hint === 'fractions'}>
                  <p>
                    Ses racines rationnelles s'écrivent {tex`\frac{p}{q}`}, où {tex`p`} divise{' '}
                    {tex`${f().constant}`} et {tex`q`} divise {tex`${f().leading}`}.
                  </p>
                </Match>
              </Switch>
            )}
          </Show>
        </Coach>
        <root.Self />
      </Show>
    )
  },
})
