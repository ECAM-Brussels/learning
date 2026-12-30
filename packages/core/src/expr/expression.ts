import { isNumber, type MathJsonExpression, N, PythonTarget } from '@cortex-js/compute-engine'
import { isEqual, mapValues, round } from 'es-toolkit'
import stringify from 'safe-stable-stringify'
import * as v from 'valibot'
import { encrypt } from '../crypto'
import {
  fractionParts,
  hasDecimal,
  hasDecimalNumber,
  isSimplified,
  significantFigures,
  writtenDecimals,
} from './form'
import {
  brand,
  ce,
  type ExprInput,
  MathInput,
  type MaybeAsync,
  parseValid,
  readJson,
  sanitize,
} from './input'
import { isMathJsonFunction } from './mathjson'
import {
  computeDimension,
  diagnoseNumber,
  type NumericIssue,
  type NumericTolerance,
  sameDimension,
} from './physics'
import { createQuantity, describeDimension, Unit, unitDimension } from './quantity'
import { set } from './set'
import symapi from './symapi'
import {
  calculationSteps,
  expansionSteps,
  type Line,
  writeCoefficients,
  writtenLatex,
} from './written'

const python = new PythonTarget()

/**
 * Whether a number belongs to ℤ, ℕ, ℚ or ℝ, as Compute Engine decides it in the browser;
 * `undefined` for anything else, which SymAPI decides.
 * Compute Engine takes a decimal such as 2.5 for an irrational: it only answers `true` for ℚ.
 */
function numberIn(json: MathJsonExpression, set: MathJsonExpression): boolean | undefined {
  const value = ce.expr(json).evaluate()
  if (!isNumber(value)) return undefined
  if (set === 'Integers') return value.isInteger
  if (set === 'NonNegativeIntegers')
    return value.isInteger === false || value.isNonNegative === false
      ? false
      : value.isInteger && value.isNonNegative
  if (set === 'RealNumbers') return value.isReal
  if (set === 'RationalNumbers') return value.isRational ? true : undefined
  return undefined
}

/** The factors of a product as written in MathJSON, parentheses, signs and exponents left out. */
function writtenFactors(json: MathJsonExpression): MathJsonExpression[] {
  if (!isMathJsonFunction(json)) return [json]
  const [head, ...args] = json as [string, ...MathJsonExpression[]]
  if (head === 'Multiply' || head === 'InvisibleOperator') return args.flatMap(writtenFactors)
  if (head === 'Delimiter' || head === 'Negate' || head === 'Power') return writtenFactors(args[0]!)
  return [json]
}

const undecided = <T>(result: Promise<T | null>) => result.then((r) => r ?? undefined)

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

/** Operations Compute Engine leaves to SymAPI, which carries them out. */
const instructionOps = new Set([
  'Simplify',
  'Expand',
  'Factor',
  'Derivative',
  'Integrate',
  'Subs',
  'Limit',
])

const relations = new Set(['Equal', 'NotEqual', 'Less', 'LessEqual', 'Greater', 'GreaterEqual'])

function hasInstructionOp(value: MathJsonExpression): boolean {
  if (!isMathJsonFunction(value)) return false
  const [head, ...tail] = value
  if (typeof head === 'string' && instructionOps.has(head)) return true
  return tail.some(hasInstructionOp)
}

/**
 * Compute Engine evaluates Mod with the sign of the dividend (-7 mod 3 = -1),
 * while sympy floors (-7 mod 3 = 2). Rewrite Mod as a - b floor(a / b) before
 * evaluating so both sides agree on the floored convention.
 */
function floorMod(json: MathJsonExpression): MathJsonExpression {
  if (!isMathJsonFunction(json)) return json
  const [head, ...args] = json as [string, ...MathJsonExpression[]]
  const mapped = args.map(floorMod)
  if (head === 'Mod' && mapped.length === 2) {
    const [a, b] = mapped as [MathJsonExpression, MathJsonExpression]
    return ['Subtract', a, ['Multiply', b, ['Floor', ['Divide', a, b]]]]
  }
  return [head, ...mapped] as MathJsonExpression
}

const integrateParams = v.union([
  v.strictTuple([v.string()]),
  v.pipe(
    v.strictTuple([v.string(), MathInput, MathInput]),
    v.transform(([x, a, b]) => [['Tuple', x, a.json, b.json]] as const),
  ),
])

export const Expression: v.GenericSchema<ExprInput, Expr> = v.union([
  v.pipe(
    MathInput,
    v.transform((s) => expression(s)),
  ),
  v.custom<Expr>(
    (value): value is Expr => typeof value === 'object' && value !== null && brand in value,
  ),
])

/**
 * A mathematical expression.
 * `Expression<'input'>` is what can be given where an expression is expected:
 * LaTeX such as `'x^2 - 1'`, a number, MathJSON, or an expression.
 * `Expression<'output'>` is what `expr` makes:
 * an object with the operations of computer algebra, such as `diff`, `isEqual` or `factor`.
 * In a step's schema, `'expr'` declares data or an input of this kind.
 */
export type Expression<T extends 'input' | 'output' = 'input'> = T extends 'input'
  ? v.InferInput<typeof Expression>
  : Expr

/** What `expr` makes, named so that an editor shows its name rather than its 90 operations. */
// An interface, which TypeScript names where a type alias of it is written out.
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions, @typescript-eslint/no-empty-object-type
export interface Expr extends ReturnType<typeof buildExpression> {}

export function expression(input: MathInput): Expr {
  return build(v.parse(MathInput, input))
}

/** An expression from MathJSON already sanitized, as operations make, without parsing it again. */
export const node = (json: MathJsonExpression) => build({ rawInput: json, json })

/** An expression displayed as it is written, its arithmetic left undone (`writtenLatex`). */
export const writtenNode = (json: MathJsonExpression) =>
  build({ rawInput: json, json }, () => writtenLatex(json, ce))

/** A line of a calculation, displayed as `steps` writes it. */
const lineNode = ({ json, latex }: Line) => build({ rawInput: json, json }, () => latex)

export function build(input: v.InferOutput<typeof MathInput>, display?: () => string): Expr {
  return buildExpression(input, display)
}

function buildExpression(
  { rawInput, json }: v.InferOutput<typeof MathInput>,
  display?: () => string,
) {
  const compare = (comparison: 'gt' | 'geq' | 'lt' | 'leq') => (other: MathInput) =>
    undecided(symapi.expr.compare({ expr1: json, expr2: readJson(other), comparison }))

  /** The result of Compute Engine, when it can carry out every pending operation itself. */
  const evaluateLocally = () => {
    if (stringify(json).includes('"Limit"')) return undefined
    try {
      const evaluated = ce.expr(json, { form: 'raw' }).evaluate()
      return hasInstructionOp(evaluated.json) ? undefined : evaluated
    } catch {
      return undefined
    }
  }

  const written =
    typeof rawInput === 'string' || typeof rawInput === 'number' ? String(rawInput) : undefined

  /**
   * The variable an operation is about: the one given, or else the expression's only unknown.
   * A constant has none, and any variable gives the same result.
   * With several unknowns, guessing would silently compute something else: it must be named.
   */
  const variable = (given?: string) => {
    if (given !== undefined) return given
    const unknowns = ce.expr(json, { form: 'raw' }).unknowns
    if (unknowns.length > 1) {
      throw new Error(
        `Name the variable of ${stringify(json)}: it has the unknowns ${unknowns.join(', ')}`,
      )
    }
    return unknowns[0] ?? 'x'
  }

  /** The variable of an antiderivative left unnamed: a constant's antiderivative depends on it, `5x` or `5t`. */
  const variableToIntegrate = () => {
    if (ce.expr(json, { form: 'raw' }).unknowns.length === 0)
      throw new Error(`Name the variable to integrate the constant ${stringify(json)}`)
    return variable()
  }

  const side = (index: 1 | 2) => {
    if (!isMathJsonFunction(json, 2, [...relations]))
      throw new Error(`Only equations and inequalities have sides: ${stringify(json)}`)
    return node(json[index])
  }

  // The LaTeX or number as written; MathJSON otherwise, and for a symbol given as MathJSON
  // that would read back as LaTeX as something else, such as 'Pi', P times i.
  // A symbol such as 'x' reads back as itself, so it is saved as LaTeX: a field shows it as typed.
  const saved =
    typeof rawInput === 'number' ||
    (typeof rawInput === 'string' && (rawInput !== json || parseValid(rawInput) === json))
      ? rawInput
      : { json }

  function toPython(sympy?: false): string
  function toPython(sympy: true): Promise<string>
  function toPython(sympy: boolean): string | Promise<string>
  function toPython(sympy = false): string | Promise<string> {
    if (!sympy) return python.compile(ce.expr(json)).code
    return node(json)
      .apply()
      .then((e) => e.python())
  }

  return {
    [brand]: true as const,
    /**
     * The input as it was given: the LaTeX string, or the MathJSON.
     */
    rawInput,
    /**
     * The expression in MathJSON, the form Compute Engine and SymAPI read:
     * `x + 1` is `['Add', 'x', 1]`.
     */
    json,
    /**
     * The expression as it is written, bracketed if it is a sum, to write it as a factor of a product:
     * `\\left(x - 2\\right)` for `x - 2`, but `2x` for `2x`.
     *
     * @example
     * {tex`${polynomial} = ${factor.asFactor()} \\cdot (x - 3)`}
     */
    asFactor: () => {
      const inner = written ?? writtenLatex(json, ce)
      const sum = isMathJsonFunction(json) && ['Add', 'Subtract'].includes(json[0])
      // Not the typed LaTeX, which `tex` would write as it is, without the brackets.
      return build({ rawInput: json, json }, () => (sum ? `\\left(${inner}\\right)` : inner))
    },
    /**
     * The expression displayed as its MathJSON is written, rather than as Compute Engine would put it:
     * a part of a function, `['Divide', 1, ['Multiply', 'x', ['Add', 'x', 1]]]`,
     * is `\\frac{1}{x(x+1)}`, not `(x(x+1))^{-1}`.
     */
    asWritten: () => build({ rawInput: json, json }, () => written ?? writtenLatex(json, ce)),
    /**
     * The absolute value, as a new expression:
     * for a complex number, its modulus.
     * It is displayed as written, `|-3|`: compare it, or get its value with `N`.
     *
     * @example
     * expr('-3').abs().N() // 3
     * await expr('3 + 4i').abs().isEqual(5) // true
     */
    abs: () => node(['Abs', json]),
    /**
     * The argument of a complex number, in radians, as a new expression.
     * It is displayed as written, `arg(i)`: compare it to get its value.
     *
     * @example
     * await expr('i').arg().isEqual('\\frac{\\pi}{2}') // true
     */
    arg: () => node(['Argument', json]),
    /**
     * The operands of the outermost operation, which `func` names, in MathJSON:
     * for `x + 2y`, `x` and `2y`.
     * It throws for a number or a symbol, which have none.
     *
     * @example
     * expr('x + 2y').args() // ['x', ['InvisibleOperator', 2, 'y']]
     */
    args: () => {
      if (!isMathJsonFunction(json)) throw new Error(`Only arrays have the property args`)
      return json.slice(1) as MathInput[]
    },
    /**
     * Carries out the operations still pending, such as `diff` or `integrate`,
     * and gives the result as a new expression.
     * Operations are otherwise only described,
     * and carried out when the expression is displayed or compared:
     * `apply` is for what needs the result itself, such as `hasSymbol`.
     *
     * @example
     * const derivative = await expr('x^3').diff().apply() // 3x^2
     */
    apply: async () => {
      const local = evaluateLocally()
      if (local) return expression(local.latex)
      const { latex, json: result } = await symapi.expr.apply({ expr: json })
      // The LaTeX stays the input, as tex displays it; the MathJSON spares parsing it again.
      return expression(result === null ? latex : { rawInput: latex, json: result })
    },
    /**
     * Whether `root` is a root:
     * whether the expression is 0 when its variable is replaced by it,
     * the one given or else its only unknown.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('x^2 - 4').checkRoot(2) // true
     * await expr('t^2 - 4').checkRoot(3, 't') // false
     */
    checkRoot: (root: MathInput, x?: string) =>
      node(json)
        .subs({ [variable(x)]: root })
        .isEqual(0),
    /**
     * The coefficients of a polynomial in the variable given, or else its only unknown, as expressions,
     * that of degree 0 first: the coefficient of `x^n` is at index `n`.
     * It rejects an expression that is not a polynomial in that variable.
     * SymAPI decides, hence the promise.
     *
     * @example
     * const [c, b, a] = await expr('2x^2 - 3x + 1').coefficients() // 1, -3, 2
     * // The discriminant:
     * b.multiply(b).subtract(a.multiply(c).multiply(4))
     */
    coefficients: async (x?: string) =>
      (await symapi.expr.coefficients({ expr: json, x: variable(x) })).map((c) =>
        expression({ json: c }),
      ),
    /**
     * The real roots shared with `other`, as LaTeX strings.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('x^2 - 1').commonRoots('x^2 + x') // ['-1']
     */
    commonRoots: (other: MathInput) =>
      symapi.expr.commonRoots({ expr1: json, expr2: readJson(other) }),
    /**
     * The complex conjugate, as a new expression.
     * It is displayed as written: compare it to use it.
     *
     * @example
     * await expr('3 + 2i').conj().isEqual('3 - 2i') // true
     */
    conj: () => node(['Conjugate', json]),
    /**
     * How many times a symbol appears in the expression, as it is written.
     *
     * @example
     * expr('x^2 + 3x').count('x') // 2
     */
    count: (symbol: string) => {
      function _count(json: MathJsonExpression): number {
        if (json === symbol) return 1
        if (!isMathJsonFunction(json)) return 0
        const [_func, ...args] = json
        return args.reduce<number>((sum, arg) => sum + _count(arg), 0)
      }
      return _count(json)
    },
    /**
     * The degree of a polynomial in the variable given, or else its only unknown, and `-Infinity` for 0.
     * It rejects an expression that is not a polynomial in that variable.
     *
     * @example
     * await expr('3x^4 - x').degree() // 4
     * await expr('x^2 y').degree('y') // 1
     */
    degree: (x?: string) =>
      symapi.expr.degree({ expr: json, x: variable(x) }).then((d) => d ?? -Infinity),
    /**
     * The change of the expression between two values of a variable, simplified:
     * `f(b) - f(a)`, as when computing an integral from an antiderivative.
     *
     * @example
     * expr('x^2').delta('x', 1, 3) // 8
     */
    delta: (x: string, a: MathInput, b: MathInput) => {
      const f = (t: MathInput) => node(json).subs({ [x]: t }).json
      return node(['Subtract', f(b), f(a)]).simplify()
    },
    /**
     * The denominator, as written, as a new expression: 1 if the expression is not a fraction.
     * Simplify first, with `simplify().apply()`, for that of the reduced fraction.
     *
     * @example
     * expr('\\frac{6}{8}').denominator() // 8
     * (await expr('\\frac{6}{8}').simplify().apply()).denominator() // 4
     */
    denominator: () => node(fractionParts(json)[1]),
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
     * The quotient by `other`, as a new expression.
     *
     * @example
     * expr('6x^2 + 4x').divide('2x').expand() // 3x + 2
     */
    divide: (other: MathInput) => node(['Divide', json, readJson(other)]),
    /**
     * The real numbers where the expression is defined, in the variable given or else its only unknown, as a set:
     * compare it with the set's `isEqual`.
     * SymAPI decides, hence the promise.
     *
     * @example
     * const domain = await expr('\\frac{1}{x - 1}').domain()
     * await domain.isEqual('\\mathbb{R} \\setminus \\{1\\}') // true
     * await domain.isEqual(']-\\infty, 1[ \\cup ]1, +\\infty[') // true
     */
    domain: async (x?: string) =>
      set({ json: await symapi.expr.domain({ expr: json, x: variable(x) }) }),
    /**
     * The expression's LaTeX, encrypted,
     * for an answer that must not be readable in the page's source:
     * see `Encrypted` and `decrypt`.
     */
    encrypt: async () => Promise.resolve(node(json).latex()).then(encrypt),
    /**
     * The expanded form, as a new expression.
     *
     * @example
     * expr('(x + 1)^2').expand() // x^2 + 2x + 1
     */
    expand: () => node(['Expand', json]),
    /**
     * The expression evaluated by Compute Engine, in the browser, without asking SymAPI:
     * a Compute Engine expression, for what the operations here don't cover.
     * For a number, `N` is simpler.
     */
    evaluate: () => ce.expr(floorMod(json)).evaluate(),
    /**
     * The factors of a product as it is written, without their parentheses, signs and exponents:
     * an expression that isn't a product is its own only factor.
     *
     * @example
     * expr('2(x^2 - 4)').factors() // [2, x^2 - 4]
     * expr('-(x - 1)^2 (x + 2)').factors() // [x - 1, x + 2]
     */
    factors: () => writtenFactors(json).map(node),
    /**
     * Whether the expression is greater than or equal to `other`, for every value of its symbols:
     * `true`, `false`, or `undefined` when SymAPI can't decide.
     *
     * @example
     * await expr('\\pi').geq(3) // true
     */
    geq: compare('geq'),
    /**
     * Whether the expression is greater than `other`, for every value of its symbols:
     * `true`, `false`, or `undefined` when SymAPI can't decide.
     *
     * @example
     * await expr('\\pi').gt(3) // true
     * await expr('x').gt(0) // undefined
     */
    gt: compare('gt'),
    /**
     * Whether a number is written with `n` significant figures, as in physics:
     * `0.0450` and `1.20 \\times 10^{3}` have 3, and `1200` has 2,
     * whose final zeros don't count without a decimal point.
     * Only a number written in decimal or scientific notation has significant figures.
     *
     * @example
     * expr('0.0450').hasSignificantFigures(3) // true
     */
    hasSignificantFigures: (n: number) =>
      written !== undefined && significantFigures(written) === n,
    /**
     * Whether the expression contains a symbol, such as `x` or `C`,
     * as it is written: call `apply` first for an operation still pending.
     * Constants such as π, e and i are not symbols.
     *
     * @example
     * expr('2\\pi').hasSymbol() // false
     * expr('x^2 + C').hasSymbol() // true
     * expr('2 + 3').hasSymbol() // false
     * // Whether an antiderivative has its constant:
     * (await attempt.subtract(expected).simplify().apply()).hasSymbol()
     */
    hasSymbol: () => ce.expr(json, { form: 'raw' }).unknowns.length > 0,
    /**
     * The factored form, as a new expression.
     *
     * @example
     * expr('x^2 - 5x + 6').factor() // (x - 3)(x - 2)
     */
    factor: () => node(['Factor', json]),
    /**
     * The name of the outermost operation, in MathJSON, such as `'Add'`, `'Multiply'` or `'Power'`.
     * It throws for a number or a symbol.
     *
     * @example
     * expr('x + 1').func() // 'Add'
     */
    func: () => {
      if (!isMathJsonFunction(json)) throw new Error(`Only arrays have the property func`)
      return json[0]
    },
    /**
     * The imaginary part of a complex number, as a new expression.
     * It is displayed as written: compare it, or get its value with `N`.
     *
     * @example
     * expr('3 + 2i').imaginary().N() // 2
     */
    imaginary: () => node(['Imaginary', json]),
    /**
     * Whether the expression belongs to a set, written in LaTeX:
     * `true`, `false`, or `undefined` when SymAPI can't decide.
     * A number in ℤ, ℕ, ℚ or ℝ is decided in the browser, without asking SymAPI.
     *
     * @example
     * await expr('3').in('\\mathbb{Z}') // true
     */
    in: async (set: MathInput) => {
      const local = numberIn(json, readJson(set))
      if (local !== undefined) return local
      return undecided(symapi.expr.inSet({ expr1: json, expr2: readJson(set) }))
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
     * Whether the expression equals `other` mathematically, however each is written:
     * `(x - 2)(x - 3)` equals `(3 - x)(2 - x)` and `x^2 - 5x + 6`.
     * With `error`, whether two numbers differ by at most `error`.
     * `other` is LaTeX or an expression, or a promise of one.
     * SymAPI decides, hence the promise.
     * Equations are compared with `isEquivalent`.
     *
     * @example
     * await expr('(x - 2)(x - 3)').isEqual('x^2 - 5x + 6') // true
     * await expr('\\sqrt{2}').isEqual('1.414', 0.001) // true
     * // In a step, the usual correction:
     * grade: (ctx) => ctx.inputs.attempt.isEqual(ctx.data.expr.diff())
     */
    isEqual: async (other: MaybeAsync<MathInput>, error = 0) => {
      if (error > 0) {
        const applied = async (e: {
          json: MathJsonExpression
          apply: () => Promise<{ json: MathJsonExpression }>
        }) => (hasInstructionOp(e.json) ? (await e.apply()).json : e.json)
        const [a, b] = await Promise.all([applied(node(json)), applied(expression(await other))])
        return node(['Subtract', a, b]).abs().N() <= error
      }
      return await symapi.expr.equal({ expr1: json, expr2: readJson(await other) })
    },
    /**
     * Whether a complex number is written as `a + bi`, with `a` and `b` real.
     * A number that Compute Engine knows to be real counts too, such as `2e^{i\\pi}`, which is `-2`.
     *
     * @example
     * expr('3 + 2i').isComplexRectangular() // true
     * expr('2e^{i}').isComplexRectangular() // false
     */
    isComplexRectangular: () => {
      const isReal = (expr: MathJsonExpression) => ce.expr(expr).isReal
      const isImaginary = (expr: MathJsonExpression): boolean => {
        if (expr === 'ImaginaryUnit') return true
        if (
          isMathJsonFunction(expr, 2, ['InvisibleOperator', 'Multiply']) &&
          isReal(expr[1]) &&
          expr[2] === 'ImaginaryUnit'
        )
          return true
        if (isMathJsonFunction(expr, 1, ['Negate'])) return isImaginary(expr[1])
        return false
      }

      if (isReal(json) || isImaginary(json)) return true
      if (
        isMathJsonFunction(json, 2, ['Add', 'Subtract']) &&
        isReal(json[1]) &&
        isImaginary(json[2])
      ) {
        return true
      }

      return false
    },
    /**
     * Whether a complex number is written as `re^{iθ}`, with `r` nonnegative and `θ` real,
     * `i` written first in the exponent.
     *
     * @example
     * expr('2e^{i 2}').isComplexExponential() // true
     * expr('2e^{2i}').isComplexExponential() // false
     * expr('3 + 2i').isComplexExponential() // false
     */
    isComplexExponential: () => {
      function isUnitExponential(json: MathJsonExpression) {
        if (isMathJsonFunction(json, 2, ['Power'])) {
          const [_, base, exponent] = json
          if (
            base === 'ExponentialE' &&
            isMathJsonFunction(exponent, 2, ['Multiply', 'InvisibleOperator']) &&
            (exponent[1] === 'ImaginaryUnit' ||
              (isMathJsonFunction(exponent[1], 1, ['Negate']) &&
                exponent[1][1] === 'ImaginaryUnit')) &&
            ce.expr(exponent[2]).isReal
          )
            return true
        }
        return false
      }
      if (isUnitExponential(json)) return true
      if (isMathJsonFunction(json, 2, ['Multiply', 'InvisibleOperator'])) {
        const [_, a, b] = json
        if (ce.expr(a).isNonNegative && isUnitExponential(b)) return true
      }
      return false
    },
    /**
     * Whether a complex number is written as `r(\\cos θ + i \\sin θ)`,
     * with `r` nonnegative and the same real `θ` twice, as it is written.
     *
     * @example
     * expr('2(\\cos 1 + i \\sin 1)').isComplexPolar() // true
     */
    isComplexPolar: () => {
      function unwrap(json: MathJsonExpression): MathJsonExpression {
        if (isMathJsonFunction(json) && json.length > 1) {
          const [func, ...args] = json
          if (func === 'Delimiter' && args[0] !== undefined) return unwrap(args[0])
          return [func, ...args.map(unwrap)] as MathJsonExpression
        }
        return json
      }

      function isUnitPolar(json: MathJsonExpression) {
        if (isMathJsonFunction(json, 2, ['Add', 'Subtract'])) {
          const [_, a, b] = json
          if (
            isMathJsonFunction(a, 1, ['Cos']) &&
            ce.expr(a[1]).isReal &&
            isMathJsonFunction(b, 2, ['InvisibleOperator', 'Multiply']) &&
            b[1] === 'ImaginaryUnit' &&
            isMathJsonFunction(b[2], 1, ['Sin']) &&
            ce.expr(b[2][1]).isReal
          ) {
            return isEqual(a[1], b[2][1])
          }
        }
        return false
      }

      const _json = unwrap(json)
      if (isUnitPolar(_json)) return true
      if (isMathJsonFunction(_json, 2, ['Multiply', 'InvisibleOperator'])) {
        const [_, a, b] = _json
        if (ce.expr(a).isNonNegative && isUnitPolar(b)) return true
      }
      return false
    },
    /**
     * Whether the expression is an equation, `… = …`:
     * ask it before `lhs` and `rhs`, which throw otherwise.
     *
     * @example
     * expr('a^2 + b^2 = c^2').isEquation() // true
     * expr('a^2 + b^2').isEquation() // false
     */
    isEquation: () => isMathJsonFunction(json, 2, ['Equal']),
    /**
     * Whether two equations have the same solutions,
     * as one is a nonzero multiple of the other:
     * `2x = 4` and `x = 2`.
     * Both must be equations;
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('2x = 4').isEquivalent('x = 2') // true
     */
    isEquivalent: async (other: MaybeAsync<MathInput>) =>
      symapi.expr.equivalent({ expr1: json, expr2: readJson(await other) }),
    /**
     * Whether the expression is exact, written without a decimal number:
     * for "donnez la valeur exacte".
     * A repeating decimal, such as `0.\\overline{3}`, is exact.
     *
     * @example
     * expr('\\frac{\\sqrt{2}}{2}').isExact() // true
     * expr('0.707').isExact() // false
     */
    isExact: () => (written !== undefined ? !hasDecimal(written) : !hasDecimalNumber(json)),
    /**
     * Whether the expression is written in expanded form:
     * a sum of terms none of which expands further.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('x^2 + 2x + 1').isExpanded() // true
     * await expr('(x + 1)^2').isExpanded() // false
     */
    isExpanded: () => symapi.expr.isExpanded({ expr: json }),
    /**
     * The dimension of the expression, given the unit of each of its symbols, or `1` for none,
     * with what makes no sense physically:
     * a length plus a time, the sine of a mass, a symbol that isn't in the problem…
     * The dimension is `undefined` when there is such an issue.
     * `\\Delta x` has the dimension of `x`.
     *
     * @example
     * expr('\\sqrt{2gh}').dimension({ g: 'm/s^2', h: 'm' }).dimension?.latex() // \\mathrm{m/s}
     * expr('v + t').dimension({ v: 'm/s', t: 's' }).issues // [{ code: 'sum', … }]
     */
    dimension: (symbols: Readonly<Record<string, Unit>>) => {
      const { dimension, issues } = computeDimension(json, mapValues(symbols, unitDimension))
      return { dimension: dimension && describeDimension(dimension), issues }
    },
    /**
     * Whether the expression measures what `unit` measures, given the units of its symbols:
     * `\\sqrt{2gh}` is a speed, with `g` in m/s² and `h` in m.
     *
     * @example
     * expr('\\frac{1}{2}mv^2').hasDimension('J', { m: 'kg', v: 'm/s' }) // true
     */
    hasDimension: (unit: Unit, symbols: Readonly<Record<string, Unit>>) => {
      const { dimension } = computeDimension(json, mapValues(symbols, unitDimension))
      return dimension !== undefined && sameDimension(dimension, unitDimension(unit))
    },
    /**
     * Which usual mistake turns the expected number into this one:
     * a sign, a power of ten, a factor 2 or π, a square, degrees for radians,
     * or one of the exercise's `suspects`, the answers known wrong reasonings give.
     * `undefined` when they agree within the tolerance, absolute or a percentage, 1 % by default.
     *
     * @example
     * expr('-4.9').diagnose('4.9') // { code: 'sign' }
     * expr('9.8').diagnose('19.6', { suspects: { 'no-square': '9.8' } }) // { code: 'suspect', name: 'no-square' }
     */
    diagnose: <const Suspect extends string = never>(
      expected: MathInput,
      options: {
        tolerance?: NumericTolerance
        suspects?: Readonly<Record<Suspect, MathInput>>
      } = {},
    ): NumericIssue<Suspect> | undefined => {
      const written = node(json).N()
      const value = expression(expected).N()
      if (typeof written !== 'number' || typeof value !== 'number') return { code: 'unknown' }
      return diagnoseNumber(written, value, {
        tolerance: options.tolerance,
        suspects:
          options.suspects && mapValues(options.suspects, (suspect) => expression(suspect).N()),
      })
    },
    /**
     * Whether the expression is a decimal number that rounds `value` to `decimals` decimals:
     * it is within half a unit of the last decimal of `value`,
     * and written with at most that many decimals.
     * Rounding 2.675 to 2.67 or to 2.68 both count, as either is a correct rounding.
     *
     * @example
     * await expr('3.14').isRoundingOf('\\pi', 2) // true
     * await expr('3.1416').isRoundingOf('\\pi', 2) // false: too many decimals
     * await expr('3.15').isRoundingOf('\\pi', 2) // false
     */
    isRoundingOf: async (value: MaybeAsync<MathInput>, decimals: number) => {
      const places = written === undefined ? undefined : writtenDecimals(written)
      if (places === undefined || places > decimals) return false
      const exact = expression(await value)
      const n = (hasInstructionOp(exact.json) ? await exact.apply() : exact).N()
      return Math.abs(node(json).N() - n) <= 0.5 * 10 ** -decimals * (1 + 1e-9)
    },
    /**
     * Whether the numbers of the expression are written in their simplest form:
     * fractions in lowest terms, with a positive denominator other than 1,
     * no fraction within a fraction, no root in a denominator,
     * and no square (or cube…) left to take out of a root of an integer.
     * It looks at numbers only: combine it with `isEqual`,
     * and with `isFactored` for algebraic fractions.
     *
     * @example
     * expr('\\frac{3}{4}').isSimplified() // true
     * expr('\\frac{6}{8}').isSimplified() // false
     * expr('\\sqrt{8}').isSimplified() // false: 2\\sqrt{2}
     * expr('\\frac{1}{\\sqrt{2}}').isSimplified() // false: \\frac{\\sqrt{2}}{2}
     */
    isSimplified: () => isSimplified(json),
    /**
     * Whether an equation is solved for the variable given:
     * written `x = …`, or `… = x`, with no `x` on the other side.
     * Combine it with `isEquivalent` to grade the solution.
     * The variable is the question's: one read from the answer would accept `y = 3`.
     *
     * @example
     * expr('x = 3').isSolvedFor('x') // true
     * expr('2x = 6').isSolvedFor('x') // false
     * // The correction of "résolvez":
     * grade: (ctx) => [ctx.inputs.attempt.isSolvedFor('x'), ctx.inputs.attempt.isEquivalent(ctx.data.equation)]
     */
    isSolvedFor: (x: string) => {
      if (!isMathJsonFunction(json, 2, ['Equal'])) return false
      const [, a, b] = json
      const free = (side: MathJsonExpression) => node(side).count(x) === 0
      return (a === x && free(b)) || (b === x && free(a))
    },
    /**
     * Whether the expression is a single symbol, such as `x`.
     *
     * @example
     * expr('x').isSymbol() // true
     * expr('2x').isSymbol() // false
     */
    isSymbol: () => typeof json === 'string',
    /**
     * Whether an equality or an inequality is true.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('2^{10} > 1000').isTrue() // true
     */
    isTrue: () => symapi.expr.isTrue({ expr: json }),
    /**
     * Whether the expression is written in factored form:
     * a product of factors none of which factors further, a numeric factor aside.
     * Combined with `isEqual`, it checks that an answer is the factored polynomial.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('(x - 2)(x - 3)').isFactored() // true
     * await expr('x^2 - 5x + 6').isFactored() // false
     * // The correction of Factor:
     * grade: (ctx) => [ctx.inputs.attempt.isEqual(ctx.data.expr), ctx.inputs.attempt.isFactored()]
     */
    isFactored: () => symapi.expr.isFactored({ expr: json }),
    /**
     * Whether a rational function is written as a sum of partial fractions.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('\\frac{1}{x - 1} + \\frac{2}{x + 1}').isPartialFractionDecomposition() // true
     */
    isPartialFractionDecomposition: () =>
      symapi.expr.isPartialFractionDecomposition({ expr: json }),
    /**
     * Whether the expression, as written, is a polynomial in the variables given, or in all its symbols:
     * `\\frac{x^2 - 1}{x - 1}` is not, though it simplifies to one.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('ax^2 + b').isPolynomial() // true
     * await expr('\\frac{x}{a}').isPolynomial('x') // true
     * await expr('\\frac{x}{a}').isPolynomial() // false
     */
    isPolynomial: (...variables: string[]) => symapi.expr.isPolynomial({ expr: json, variables }),
    /**
     * Whether a polynomial of degree 2 in the variable given is written in vertex form,
     * `a(x - h)^2 + k`: with `x` only once.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('2(x - 1)^2 + 3').isVertexForm('x') // true
     * await expr('2x^2 - 4x + 5').isVertexForm('x') // false
     */
    isVertexForm: async (x: string) => {
      if (node(json).count(x) !== 1) return false
      return (await symapi.expr.degree({ expr: json, x }).catch(() => null)) === 2
    },
    /**
     * The expression in LaTeX, as `tex` displays it.
     * Operations still pending are carried out first,
     * which may ask SymAPI: the LaTeX is then a promise.
     *
     * @example
     * await expr('x^3').diff().latex() // '3x^2'
     * // In a page, `tex` does this for you:
     * {tex`(x^3)' = ${expr('x^3').diff()}`}
     */
    latex: () => display?.() ?? evaluateLocally()?.latex ?? symapi.expr.latex({ expr: json }),
    /**
     * Whether the expression is less than or equal to `other`, for every value of its symbols:
     * `true`, `false`, or `undefined` when SymAPI can't decide.
     *
     * @example
     * await expr('3').leq('\\pi') // true
     */
    leq: compare('leq'),
    /**
     * The left side of an equation or an inequality, as a new expression.
     *
     * @example
     * expr('2x + 1 = 5').lhs() // 2x + 1
     */
    lhs: () => side(1),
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
     * Whether the expression is less than `other`, for every value of its symbols:
     * `true`, `false`, or `undefined` when SymAPI can't decide.
     *
     * @example
     * await expr('3').lt('\\pi') // true
     */
    lt: compare('lt'),
    /**
     * The values of the pattern's symbols that make it equal to the expression, both expanded,
     * or `null` if there are none: polynomials with rational coefficients,
     * so `x^2 + 9` and `x^2 - 2` are no difference of squares.
     * Each symbol must appear alone in a term of the expanded pattern, as in the remarkable identities;
     * a pattern such as `a x^2 + b x + c` is refused.
     * The values are found among the roots of the expanded expression's terms,
     * so `(x + 1)^2 - 4`, whose expansion is `x^2 + 2x - 3`, matches no `a^2 - b^2`.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('4x^2 - 9').match('a^2 - b^2') // { a: 2x, b: 3 }
     * await expr('x^2 - 6x + 9').match('a^2 + 2ab + b^2') // { a: x, b: -3 }
     * await expr('x^2 + 9').match('a^2 - b^2') // null
     */
    match: async (pattern: MathInput) => {
      const values = await symapi.expr.match({ expr1: json, expr2: readJson(pattern) })
      return values && mapValues(values, (value) => node(value))
    },
    /**
     * The remainder of the division by `other`, of the sign of `other` as Python's `%`, as a new expression.
     * It is displayed as written: compare it, or get its value with `N`.
     *
     * @example
     * expr('-7').mod(3).N() // 2
     */
    mod: (other: MathInput) => node(['Mod', json, readJson(other)]),
    /**
     * The product with `other`, as a new expression.
     *
     * @example
     * expr('x + 1').multiply('x') // (x + 1)x
     */
    multiply: (other: MathInput) => node(['Multiply', json, readJson(other)]),
    /**
     * The opposite, as a new expression.
     *
     * @example
     * expr('\\sqrt{2}').negate() // -\\sqrt{2}
     */
    negate: () => node(['Negate', json]),
    /**
     * The angle in degrees, as a new expression, the expression being one in radians, exactly:
     * `\\frac{\\pi}{6}` gives 30, and `\\arctan(\\frac{4}{3})` stays exact.
     *
     * @example
     * expr('\\frac{\\pi}{6}').toDegrees() // 30
     */
    toDegrees: () => node(['Multiply', json, ['Divide', 180, 'Pi']]),
    /**
     * The angle in radians, as a new expression, the expression being one in degrees, exactly.
     *
     * @example
     * expr('30').toRadians() // \\frac{\\pi}{6}
     */
    toRadians: () => node(['Multiply', json, ['Divide', 'Pi', 180]]),
    /**
     * The value as a JavaScript number, computed in the browser:
     * `NaN` for an expression that is not a real number, such as one with a symbol.
     * With `precision`, rounded to that many decimals.
     *
     * @example
     * expr('\\sqrt{2}').N() // 1.4142135623730951
     * expr('\\sqrt{2}').N(3) // 1.414
     */
    N: (precision?: number) => {
      // `Number(boxed)` silently returns 0 for anything that isn't a real
      // literal (symbols, complex numbers, ComplexInfinity, ...), so read
      // the real/imaginary parts explicitly and return NaN instead.
      const n = N(node(json).evaluate())
      const result = isNumber(n) && n.im === 0 ? n.re : Number.NaN
      return precision === undefined ? result : round(result, precision)
    },
    /**
     * The numerator, as written, as a new expression: the expression itself if it is not a fraction.
     * Simplify first, with `simplify().apply()`, for that of the reduced fraction.
     *
     * @example
     * expr('\\frac{6}{8}').numerator() // 6
     */
    numerator: () => node(fractionParts(json)[0]),
    /**
     * The expression in Python, with NumPy for functions, as for `expect.matplotlib.plot`.
     * With `true`, operations still pending are carried out first, which may ask SymAPI: it is then a promise.
     *
     * @example
     * expr('\\sin(x) + x^2').python() // 'x ** 2 + np.sin(x)'
     * await expr('x^3').diff().python(true) // '3 * x ** 2'
     */
    python: toPython,
    /**
     * The real part of a complex number, as a new expression.
     * It is displayed as written: compare it, or get its value with `N`.
     *
     * @example
     * expr('3 + 2i').real().N() // 3
     */
    real: () => node(['Real', json]),
    /**
     * The right side of an equation or an inequality, as a new expression.
     *
     * @example
     * expr('2x + 1 = 5').rhs() // 5
     */
    rhs: () => side(2),
    /**
     * The roots, real by default and complex with `true`, as LaTeX strings.
     * It rejects an expression with infinitely many roots, such as `\\sin x`.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('x^2 - 4').roots() // ['-2', '2']
     * await expr('x^2 + 1').roots(true) // ['i', '- i']
     */
    roots: (complex = false) => symapi.expr.roots({ expr: json, complex }),
    /**
     * The polynomial whose square is the expression, in all its symbols, with a positive sign,
     * or `null` if there is none: what it is the square of.
     * SymAPI decides, hence the promise.
     * For the square root of any expression, written `\\sqrt{…}`, see `sqrt`.
     *
     * @example
     * await expr('x^2 - 6x + 9').findSquareRoot() // x - 3
     * await expr('a^2 x^2').findSquareRoot() // ax
     * await expr('x^2 + 1').findSquareRoot() // null
     */
    findSquareRoot: async () => {
      const root = await symapi.expr.squareRoot({ expr: json })
      return root === null ? null : expression({ json: root })
    },
    /**
     * The simplified form, as a new expression.
     *
     * @example
     * expr('\\frac{x^2 - 1}{x - 1}').simplify() // x + 1
     */
    simplify: () => node(['Simplify', json]),
    /**
     * The square root, as a new expression, written `\\sqrt{…}`.
     * For the polynomial a polynomial is the square of, see `findSquareRoot`.
     *
     * @example
     * await expr('3^2 + 4^2').sqrt().isEqual(5) // true
     */
    sqrt: () => node(['Sqrt', json]),
    /**
     * The lines of a calculation, from the expression as written to its value, as new expressions,
     * each displayed as it is written, so that a student can follow every step:
     * - by default, each line carries out the innermost operations of the previous one, those on numbers only;
     *   a fraction in lowest terms is a number, and symbols and what has no exact value are left as they are;
     * - after `expand`, the product as written, then for each factor in turn,
     *   its terms distributed, the products carried out, and like terms collected;
     * - after another operation still to be computed, such as `simplify`, only its result.
     *
     * @example
     * expr('(x - 2)(x + 3)').expand().steps()
     * // [(x - 2)(x + 3), x \cdot x + x \cdot 3 - 2 \cdot x - 2 \cdot 3, x^2 + 3x - 2x - 6, x^2 + x - 6]
     * expr('2x + 3').subs({ x: -1 }).steps() // [2 \cdot (-1) + 3, -2 + 3, 1]
     * expr('\\frac{4}{2} + 1').steps() // [\frac{4}{2} + 1, 2 + 1, 3]
     */
    steps: () => {
      if (isMathJsonFunction(json, 1, ['Expand'])) return expansionSteps(json[1], ce).map(lineNode)
      // Another operation still to be computed shows only its result, computed as usual.
      if (hasInstructionOp(json)) return [node(json)]
      return calculationSteps(json, ce).map(lineNode)
    },
    /**
     * The expression with symbols replaced, each by LaTeX, a number or an expression.
     * It is displayed as written, with the signs and parentheses the values need: `2 \\cdot (-1) + 3`.
     * Into a derivative or an integral still pending, the substitution waits for it:
     * the derivative of `x^2` at 3 is 6.
     *
     * @example
     * expr('x^2 + y').subs({ x: 2, y: 'a' }) // 2^2 + a, displayed as written
     * await expr('x^2 + y').subs({ x: 2, y: 'a' }).isEqual('4 + a') // true
     * expr('x^2').diff().subs({ x: 3 }) // 6
     */
    subs: (rawSubstitutions: Record<string, MathInput>) => {
      const substitutions = mapValues(
        v.parse(v.record(v.string(), MathInput), rawSubstitutions),
        (v) => v.json,
      )
      // Instructions such as Derivative/Integrate bind their variable:
      // substituting into them directly would turn d/dx x^2 into d/d3 3^2.
      // Defer the substitution to sympy with a Subs node instead.
      if (hasInstructionOp(json)) {
        const keys = Object.keys(substitutions)
        if (keys.length === 0) return node(json)
        const values = keys.map((k) => substitutions[k]!)
        return node(
          keys.length === 1
            ? ['Subs', json, keys[0]!, values[0]!]
            : ['Subs', json, ['Tuple', ...keys], ['Tuple', ...values]],
        )
      }
      const substituted = sanitize(ce.expr(json, { form: 'raw' }).subs(substitutions).json)
      // A value still to be computed, such as a simplification, is displayed once it is.
      return hasInstructionOp(substituted)
        ? node(substituted)
        : writtenNode(writeCoefficients(substituted))
    },
    /**
     * The solutions of the equation in `x`, or the variable given, as a set:
     * real by default, complex with `true`.
     * The set's `isEqual` compares it with another.
     *
     * @example
     * await expr('x^2 = 4').solve().isEqual('\\{-2, 2\\}') // true
     */
    solve: (x?: MathInput, complex = false) =>
      set(['Solve', json, readJson(x ?? variable()), complex ? 'ComplexNumbers' : 'RealNumbers']),
    /**
     * The difference with `other`, as a new expression.
     *
     * @example
     * expr('x^2').subtract('1') // x^2 - 1
     */
    subtract: (other: MathInput) => node(['Subtract', json, readJson(other)]),
    /**
     * The sum with `other`, as a new expression.
     *
     * @example
     * expr('x^2').add('1') // x^2 + 1
     */
    add: (other: MathInput) => node(['Add', json, readJson(other)]),
    /**
     * The terms of the expanded expression, of highest degree first.
     * SymAPI expands it, hence the promise.
     *
     * @example
     * await expr('2x(3x + 2)').terms() // [6x^2, 4x]
     * await expr('5').terms() // [5]
     */
    terms: async () => (await symapi.expr.terms({ expr: json })).map((term) => node(term)),
    /**
     * The greatest common divisor of the terms of the expanded expression, with a positive sign:
     * what can be taken out of every term, symbols included.
     * SymAPI decides, hence the promise.
     *
     * @example
     * await expr('6x^2 + 4x').termsGcd() // 2x
     * await expr('ax^2 + ax').termsGcd() // ax
     * await expr('x^2 - 5x + 6').termsGcd() // 1
     */
    termsGcd: async () => expression({ json: await symapi.expr.termsGcd({ expr: json }) }),
    /**
     * The Taylor polynomial of order `n` around `a`, in the variable `x`, as a new expression.
     * Compare it with `isEqual`: it isn't displayed as a polynomial.
     *
     * @example
     * await expr('e^x').taylor('x', 0, 3).isEqual('1 + x + \\frac{x^2}{2} + \\frac{x^3}{6}') // true
     */
    taylor: (x: MathInput, a: MathInput, n: number) =>
      node(['Normal', ['Series', json, readJson(x), readJson(a), n]]),
    /**
     * The input LaTeX, or the MathJSON as text.
     */
    toString: () => (typeof saved === 'object' ? stringify(json) : String(saved)),
    /**
     * What is saved of the expression: its LaTeX when it was given as LaTeX.
     */
    toJSON: () => saved,
    /**
     * The symbols that are neither constants nor functions, such as `x` and `a` in `ax^2 + \\pi`.
     *
     * @example
     * expr('ax^2 + \\pi').unknowns() // ['a', 'x']
     */
    unknowns: () => [...ce.expr(json, { form: 'raw' }).unknowns],
    /**
     * The variable of the expression: the one given, or else its only unknown;
     * `undefined` when it has several, which only its author can choose between, or none.
     *
     * @example
     * expr('x^2 - 1').variable() // 'x'
     * expr('x^2 - a').variable() // undefined
     * expr('x^2 - a').variable('x') // 'x'
     */
    variable: (given?: string) => {
      const unknowns = ce.expr(json, { form: 'raw' }).unknowns
      return given ?? (unknowns.length === 1 ? unknowns[0] : undefined)
    },
    /**
     * A quantity: the expression as a magnitude in `unit`, as `expr(…, unit)` does.
     *
     * @example
     * expr('3').unit('m').convert('cm') // 300 cm
     */
    unit: (unit: Unit) => createQuantity({ json }, unit),
  }
}
