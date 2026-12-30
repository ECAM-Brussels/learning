import { type MathJsonExpression } from '@cortex-js/compute-engine'
import stringify from 'safe-stable-stringify'
import * as v from 'valibot'
import type { Context } from '.'
import { expression, node } from '.'
import { ce, MathInput, readJson } from '../input'
import symapi from '../symapi'

/** The variable and its expression in a substitution written `{ u: 'x^2' }`, which names one. */
function readSubstitution(substitution: Record<string, MathInput>) {
  const entries = Object.entries(substitution)
  if (entries.length !== 1)
    throw new Error(`A substitution names one variable: ${JSON.stringify(substitution)}`)
  const [[name, value]] = entries as [[string, MathInput]]
  return [name, expression({ json: readJson(value) })] as const
}

function missingVariable(e: { toString: () => string; unknowns: () => string[] }): never {
  throw new Error(
    `Name the variable of ${e.toString()}: it has the unknowns ${e.unknowns().join(', ')}`,
  )
}

const integrateParams = v.union([
  v.strictTuple([v.string()]),
  v.pipe(
    v.strictTuple([v.string(), MathInput, MathInput]),
    v.transform(([x, a, b]) => [['Tuple', x, a.json, b.json]] as const),
  ),
])

export function buildCalculus({ json, variable }: Context) {
  /** The variable of an antiderivative left unnamed: a constant's antiderivative depends on it, `5x` or `5t`. */
  const variableToIntegrate = () => {
    if (ce.expr(json, { form: 'raw' }).unknowns.length === 0)
      throw new Error(`Name the variable to integrate the constant ${stringify(json)}`)
    return variable()
  }

  return {
    /**
     * The derivative with respect to the variable given, or else the only unknown, as a new expression;
     * with `at`, its value at that point.
     * It is computed when displayed or compared, or with `apply`.
     *
     * @example
     * expr('x^3').diff() // 3x^2
     * expr('t^2').diff('t') // 2t
     * expr('x^3').diff('x', 2) // 12
     */
    diff: (x?: string, at?: MathInput) => {
      const name = variable(x)
      const derivative: MathJsonExpression = ['Derivative', json, name]
      if (at === undefined) return node(derivative)
      return node(['Subs', derivative, name, readJson(at)])
    },
    /**
     * The technique that integrating the expression with respect to `x`, or its only unknown, calls for, as taught,
     * and what it needs: `at`, the term of a sum that needs it; `u`, what to substitute, for a substitution;
     * `u` and `dv` for integration by parts (its first step when cyclic);
     * `rewritten`, the function rewritten by partial fractions or a trigonometric formula;
     * `x`, what the variable becomes in a trigonometric substitution, a function of `angle`, when it is given;
     * in the cyclic case, `remainder` A and `coefficient` k, such that two integrations by parts give `I = A + kI`.
     * `null` when sympy finds no steps. SymAPI decides, hence the promise.
     *
     * @example
     * await expr('x\\cos(x^2)').findIntegrationTechnique() // { technique: 'substitution', u: x^2, … }
     * await expr('\\sqrt{4 - x^2}').findIntegrationTechnique('x', 'theta') // { technique: 'trigonometric-substitution', x: 2\\sin\\theta, … }
     */
    findIntegrationTechnique: async (x?: string, angle?: string) => {
      const found = await symapi.expr.integrationTechnique({ expr: json, x: variable(x), angle })
      if (!found) return null
      const read = (value?: MathJsonExpression | null) =>
        value === undefined || value === null ? undefined : node(value)
      return {
        technique: found.technique,
        at: node(found.at),
        u: read(found.u),
        dv: read(found.dv),
        rewritten: read(found.rewritten),
        x: read(found.x),
        remainder: read(found.remainder),
        coefficient: read(found.coefficient),
      }
    },
    /**
     * What `f(x)\\,\\mathrm dx` becomes with the trigonometric substitution `{ x: h }`, `x = h(θ)`,
     * `θ` the only unknown of `h`, or `angle`: `f(h(θ))\\,h'(θ)`, θ taken where the substitution is taught,
     * so that `\\sqrt{1 - \\sin^2θ}` is `\\cos θ`;
     * `null` when the variable remains or θ doesn't appear. SymAPI decides, hence the promise.
     *
     * @example
     * await expr('\\sqrt{1 - x^2}').substituteTrigonometric({ x: '\\sin\\theta' }) // \\cos^2θ
     */
    substituteTrigonometric: async (substitution: Record<string, MathInput>, angle?: string) => {
      const [x, h] = readSubstitution(substitution)
      const result = await symapi.expr.trigonometricSubstitution({
        expr: json,
        substitution: h.json,
        x,
        angle: h.variable(angle) ?? missingVariable(h),
      })
      return result === null ? null : node(result)
    },
    /**
     * What `f(x)\\,\\mathrm dx` becomes with the change of variable `{ u: g }`, a new variable `u = g(x)`,
     * `x` given or the expression's only unknown:
     * the integrand as a function of `u`, `f(x) / g'(x)` written with `u` alone, or `null` when `x` remains.
     * Any `g` that can be solved for `x` fits, even one that makes the integral harder:
     * compare the techniques of both. SymAPI decides, hence the promise.
     *
     * @example
     * await expr('x\\cos(x^2)').changeVariable({ u: 'x^2' }) // \\frac{\\cos u}{2}
     * await expr('t\\cos(t^2)').changeVariable({ v: 't^2' }) // \\frac{\\cos v}{2}
     * await expr('x\\cos(x^2)').changeVariable({ u: 'x + \\sin x' }) // null
     */
    changeVariable: async (substitution: Record<string, MathInput>, x?: string) => {
      const [u, g] = readSubstitution(substitution)
      const result = await symapi.expr.substitution({
        expr: json,
        x: variable(x),
        variable: u,
        value: g.json,
      })
      return result === null ? null : node(result)
    },
    /**
     * For integration by parts with `u` given, `du`, its derivative, and `v`, an antiderivative of the rest, `f / u`,
     * or `null` when the rest has no antiderivative students know. SymAPI decides, hence the promise.
     *
     * @example
     * await expr('x e^x').findPartsFactors('x') // { du: 1, v: e^x }
     */
    findPartsFactors: async (u: MathInput, x?: string) => {
      const result = await symapi.expr.parts({ expr: json, u: readJson(u), x: variable(x) })
      return result && { du: node(result.du), v: node(result.v) }
    },
    /**
     * For a multiple choice of what to substitute, or to differentiate in an integration by parts:
     * `right`, what SymAPI would take, or `null` when the integral calls for another technique,
     * and at most three `others` a student might take, the parts of the function, none equal to another.
     *
     * @example
     * await expr('x\\cos(x^2)').listCandidates('substitution') // { right: x^2, others: [\\cos(x^2)] }
     */
    listCandidates: async (technique: 'substitution' | 'parts', x?: string) => {
      const result = await symapi.expr.candidates({ expr: json, technique, x: variable(x) })
      return {
        right: result.right === null ? null : node(result.right),
        others: result.others.map(node),
      }
    },
    /**
     * An antiderivative with respect to the variable given, or else the expression's only unknown, as a new expression;
     * with bounds, the definite integral.
     * It is computed when displayed or compared, or with `apply`.
     *
     * @example
     * expr('x^2').integrate() // x^3/3
     * expr('x^2').integrate('x', 0, 1) // 1/3
     */
    integrate: (...params: [] | v.InferInput<typeof integrateParams>) =>
      node([
        'Integrate',
        json,
        ...v.parse(integrateParams, params.length > 0 ? params : [variableToIntegrate()]),
      ]),
    /**
     * The limit as `x` tends to `a`, as a new expression:
     * from both sides, or from the `'left'` or the `'right'` only.
     * `a` and the result may be infinite, written `\\infty`.
     * It is computed when displayed or compared, or with `apply`.
     *
     * @example
     * await expr('\\frac{\\sin x}{x}').limit('x', 0).isEqual(1) // true
     * await expr('\\frac{1}{x}').limit('x', 0, 'right').isEqual('\\infty') // true
     * await expr('\\frac{2x + 1}{x}').limit('x', '\\infty').isEqual(2) // true
     */
    limit: (x: string, a: MathInput, side?: 'left' | 'right') =>
      node([
        'Limit',
        json,
        x,
        readJson(a),
        ...(side === undefined ? [] : [side === 'left' ? 'Left' : 'Right']),
      ]),
    /**
     * The Taylor polynomial of order `n` around `a`, in the variable `x`, as a new expression.
     * Compare it with `isEqual`: it isn't displayed as a polynomial.
     *
     * @example
     * await expr('e^x').taylor('x', 0, 3).isEqual('1 + x + \\frac{x^2}{2} + \\frac{x^3}{6}') // true
     */
    taylor: (x: MathInput, a: MathInput, n: number) =>
      node(['Normal', ['Series', json, readJson(x), readJson(a), n]]),
  }
}
