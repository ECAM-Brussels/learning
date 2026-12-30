import {
  type ExpressionInput as CEExpressionInput,
  ComputeEngine,
  isNumber,
  type MathJsonExpression,
  N,
  PythonTarget,
} from '@cortex-js/compute-engine'
import {
  type DimensionVector,
  findNamedUnit,
  getExpressionDimension,
} from '@cortex-js/compute-engine/numerics'
import { isEqual, mapAsync, mapValues, range, round } from 'es-toolkit'
import stringify from 'safe-stable-stringify'
import * as v from 'valibot'
import { encrypt } from '../crypto'
import {
  fractionParts,
  frenchIntervals,
  hasDecimal,
  hasDecimalNumber,
  isSimplified,
  significantFigures,
  writtenDecimals,
} from './form'
import { isMathJsonFunction } from './mathjson'
import {
  computeDimension,
  diagnoseNumber,
  type DimensionIssue,
  DIMENSIONLESS,
  type DimensionVector as Dimensions,
  type NumericIssue,
  type NumericTolerance,
  sameDimension,
  unitText,
} from './physics'
import symapi from './symapi'
import {
  calculationSteps,
  expansionSteps,
  type Line,
  writeCoefficients,
  writtenLatex,
} from './written'

type MaybeAsync<T> = T | Promise<T>

const ce = new ComputeEngine()
const python = new PythonTarget()

function sanitize<T extends CEExpressionInput>(json: T): T {
  if (json === 'CatalanConstant') return 'G' as T
  if (json === 'i') return 'ImaginaryUnit' as T
  if (json === 'e') return 'ExponentialE' as T
  if (typeof json === 'number' || typeof json === 'string') return json
  if (Array.isArray(json)) return json.map(sanitize) as unknown as T
  return json
}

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

/**
 * Whether LaTeX was read as unfinished: with an error, or brackets left empty,
 * which MathLive writes as soon as a bracket is typed (`\left(\right)`, an empty `Delimiter`).
 */
function hasErrorNode(json: MathJsonExpression): boolean {
  if (!isMathJsonFunction(json)) return false
  const [head, ...args] = json as [string, ...MathJsonExpression[]]
  return head === 'Error' || (head === 'Delimiter' && args.length === 0) || args.some(hasErrorNode)
}

function parseValid(latex: string) {
  const json = ce.parse(latex, { form: 'raw' }).json
  return hasErrorNode(json) ? undefined : sanitize(json)
}

// Quantities and vectors also have `json` and `latex`: only this tells an expression apart.
const brand = Symbol('expression')

type RawInput = string | number | MathJsonExpression

const MathInput = v.union([
  v.pipe(
    v.union([v.string(), v.number()]),
    v.transform((input) => {
      // 3{,}14 is how LaTeX writes a decimal comma.
      const latex = String(input).replace(/(\d)\{,\}(\d)/g, '$1.$2')
      const json = ce.parse(latex, { form: 'raw' }).json
      const intervals = hasErrorNode(json) ? frenchIntervals(latex, parseValid) : undefined
      return { rawInput: input, json: sanitize(intervals ?? json) }
    }),
    v.check(
      ({ json }) => !hasErrorNode(json),
      ({ input }) => `Invalid LaTeX "${input.rawInput}": ${stringify(input.json)}`,
    ),
  ),
  v.pipe(
    v.tupleWithRest(
      [v.string()],
      v.custom<MathJsonExpression>(() => true),
    ),
    v.transform((json) => ({
      rawInput: sanitize<MathJsonExpression>(json),
      json: sanitize<MathJsonExpression>(json),
    })),
  ),
  v.pipe(
    v.custom<{ rawInput: RawInput; json: MathJsonExpression }>(
      (value) => typeof value === 'object' && value !== null && brand in value,
    ),
    v.transform(({ rawInput, json }) => ({ rawInput, json })),
  ),
  // Strict, so that a quantity or a vector is not taken for an expression.
  v.pipe(
    v.strictObject({
      rawInput: v.optional(
        v.union([v.string(), v.number(), v.custom<MathJsonExpression>(() => true)]),
      ),
      json: v.custom<MathJsonExpression>(() => true),
    }),
    v.transform(({ rawInput, json }) => ({
      rawInput: rawInput ?? sanitize(json),
      json: sanitize(json),
    })),
  ),
])
/**
 * What can be given where an expression is expected:
 * LaTeX such as `'x^2 - 1'`, a number, an expression of `expr` (whose `rawInput` and `json` it reads), or MathJSON.
 * Named, so that an editor shows its name rather than every form of MathJSON.
 */
export type ExprInput =
  | string
  | number
  | [string, ...MathJsonExpression[]]
  | { rawInput?: RawInput; json: MathJsonExpression }
type MathInput = ExprInput
type Equals<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false
// The name says what the schema reads, no more and no less.
true satisfies Equals<v.InferInput<typeof MathInput>, ExprInput>

const undecided = <T>(result: Promise<T | null>) => result.then((r) => r ?? undefined)

const readJson = (input: MathInput) => v.parse(MathInput, input).json

/** The variable and its expression in a substitution written `{ u: 'x^2' }`, which names one. */
function readSubstitution(substitution: Record<string, MathInput>) {
  const entries = Object.entries(substitution)
  if (entries.length !== 1)
    throw new Error(`A substitution names one variable: ${JSON.stringify(substitution)}`)
  const [[name, value]] = entries as [[string, MathInput]]
  return [name, expr({ json: readJson(value) })] as const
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

function expression(input: MathInput): Expr {
  return build(v.parse(MathInput, input))
}

/** An expression from MathJSON already sanitized, as operations make, without parsing it again. */
const node = (json: MathJsonExpression) => build({ rawInput: json, json })

/** An expression displayed as it is written, its arithmetic left undone (`writtenLatex`). */
const writtenNode = (json: MathJsonExpression) =>
  build({ rawInput: json, json }, () => writtenLatex(json, ce))

/** A line of a calculation, displayed as `steps` writes it. */
const lineNode = ({ json, latex }: Line) => build({ rawInput: json, json }, () => latex)

function build(input: v.InferOutput<typeof MathInput>, display?: () => string): Expr {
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

type QuantityJson = readonly ['Quantity', MathJsonExpression, MathJsonExpression]

const isQuantityJson = (json: unknown): json is QuantityJson =>
  Array.isArray(json) && json[0] === 'Quantity' && json.length === 3

const Unit = v.pipe(
  v.custom<MathJsonExpression>(() => true),
  v.transform((rawUnit) => {
    const unit =
      typeof rawUnit === 'string' && rawUnit.includes('\\') ? ce.parse(rawUnit).json : rawUnit
    const json = ce.expr(['Quantity', 1, unit]).json
    return isQuantityJson(json) ? json[2] : unit
  }),
  // Compute Engine reads N (newton) inside a compound unit as its N() function and leaves an
  // Error node: reject it here, or isEqual would quietly grade every such answer as wrong.
  v.check(
    (unit) => !hasErrorNode(unit),
    ({ input }) => `Invalid unit: ${stringify(input)}`,
  ),
  // Compute Engine takes any symbol for a unit, but cannot convert an unknown one, even to itself.
  v.check(
    (unit) =>
      hasErrorNode(unit) ||
      isQuantityJson(ce.expr(['UnitConvert', ['Quantity', 1, unit], unit]).evaluate().json),
    ({ input }) => `Unknown unit: ${stringify(input)}`,
  ),
)
type Unit = v.InferInput<typeof Unit>

const quantityJson = (magnitude: MathJsonExpression, unit: MathJsonExpression) =>
  ['Quantity', typeof magnitude === 'number' ? String(magnitude) : magnitude, unit] as const

/** A quantity, or what one is made from: `[magnitude, unit]`, `['Quantity', magnitude, unit]` or `{ magnitude, unit }`. */
const QuantityValue = v.union([
  v.pipe(
    v.custom<{ json: QuantityJson }>(
      (value) =>
        typeof value === 'object' &&
        value !== null &&
        'json' in value &&
        isQuantityJson(value.json),
    ),
    v.transform(({ json }) => json),
  ),
  v.pipe(
    v.tuple([v.literal('Quantity'), MathInput, Unit]),
    v.transform(([_, magnitude, unit]) => quantityJson(magnitude.json, unit)),
  ),
  v.pipe(
    v.tuple([MathInput, Unit]),
    v.transform(([magnitude, unit]) => quantityJson(magnitude.json, unit)),
  ),
  v.pipe(
    v.looseObject({ magnitude: Expression, unit: Unit }),
    v.transform(({ magnitude, unit }) => quantityJson(magnitude.json, unit)),
  ),
])
export type QuantityLike = v.InferInput<typeof QuantityValue>

const QuantityArgs = v.union([
  v.pipe(
    v.tuple([v.literal('Quantity'), MathInput, Unit]),
    v.transform(([_, magnitude, unit]) => quantityJson(magnitude.json, unit)),
  ),
  v.pipe(
    v.tuple([MathInput, Unit]),
    v.transform(([magnitude, unit]) => quantityJson(magnitude.json, unit)),
  ),
  v.pipe(
    v.tuple([QuantityValue]),
    v.transform(([json]) => json),
  ),
])

/** The magnitude of a quantity as it was given, to read how it is written. */
function writtenMagnitude(raw: unknown[]): string | undefined {
  const [first, second] = raw
  if (Array.isArray(first) && first[0] === 'Quantity') return writtenMagnitude(first)
  const magnitude =
    first === 'Quantity'
      ? second
      : typeof first === 'object' && first !== null && 'magnitude' in first
        ? first.magnitude
        : first
  if (typeof magnitude === 'string' || typeof magnitude === 'number') return String(magnitude)
  if (typeof magnitude === 'object' && magnitude !== null && 'rawInput' in magnitude)
    return writtenMagnitude([magnitude.rawInput])
  return undefined
}

const SI_BASE_UNITS = ['m', 'kg', 's', 'A', 'K', 'mol', 'cd']

/** The coherent SI unit of a dimension: a named one, such as N or J, or a product of base units. */
function unitDimension(unit: Unit): Dimensions {
  if (unit === 1) return DIMENSIONLESS
  const dimension = getExpressionDimension(v.parse(Unit, unit) as never)
  if (!dimension) throw new Error(`Cannot tell the dimension of ${stringify(unit)}`)
  return dimension
}

/** A dimension, as `dimension` gives it. */
export type Dimension = {
  /** The exponents of length, mass, time, current, temperature, amount and luminous intensity. */
  readonly vector: Dimensions
  readonly isDimensionless: boolean
  /** Its coherent SI unit in plain text, such as `m/s` or `kg·m/s²`, for feedback. */
  readonly text: string
  /** Its coherent SI unit in LaTeX. */
  latex: () => string
  /** Whether `unit` measures it. */
  measuresSameAs: (unit: Unit) => boolean
}

function describeDimension(vector: Dimensions): Dimension {
  return {
    vector,
    isDimensionless: sameDimension(vector, DIMENSIONLESS),
    text: unitText(vector),
    latex: () =>
      sameDimension(vector, DIMENSIONLESS)
        ? '1'
        : // A quantity of 1 in the unit writes it upright, \\mathrm{N}, where the unit alone reads as a variable.
          ce
            .expr(['Quantity', 1, siUnit(vector as unknown as DimensionVector)], { form: 'raw' })
            .latex.replace(/^1\\,/, ''),
    measuresSameAs: (unit) => sameDimension(vector, unitDimension(unit)),
  }
}

/** How a quantity differs from the expected one: see `diagnose` on quantities. */
export type QuantityIssue<Suspect extends string = never> =
  | NumericIssue<Suspect>
  /** Units that measure something else, in their coherent SI units: `m/s` for `m`. */
  | { code: 'dimension'; written: string; expected: string }
  /** The right value, but not in the unit asked for. */
  | { code: 'unit'; expected: string }
  /** The right value, with other than the expected number of significant figures. */
  | { code: 'significant-figures'; written: number | undefined; expected: number }

export type { DimensionIssue, NumericIssue, NumericTolerance }

function siUnit(dimension: DimensionVector): MathJsonExpression {
  const named = findNamedUnit(dimension)
  if (named) return named
  const power = (unit: string, exponent: number): MathJsonExpression =>
    exponent === 1 ? unit : ['Power', unit, exponent]
  const product = (factors: MathJsonExpression[]): MathJsonExpression =>
    factors.length === 1 ? factors[0]! : ['Multiply', ...factors]
  const numerator = SI_BASE_UNITS.flatMap((unit, i) =>
    dimension[i]! > 0 ? [power(unit, dimension[i]!)] : [],
  )
  const denominator = SI_BASE_UNITS.flatMap((unit, i) =>
    dimension[i]! < 0 ? [power(unit, -dimension[i]!)] : [],
  )
  if (denominator.length === 0) return product(numerator)
  return ['Divide', numerator.length === 0 ? 1 : product(numerator), product(denominator)]
}

function createQuantity(...rawQuantity: v.InferInput<typeof QuantityArgs>): Quantity {
  return buildQuantity(...rawQuantity)
}

function buildQuantity(...rawQuantity: v.InferInput<typeof QuantityArgs>) {
  const result = v.safeParse(QuantityArgs, rawQuantity)
  if (!result.success)
    throw new Error(
      `Invalid quantity ${JSON.stringify(rawQuantity)}:\n${JSON.stringify(result.issues, null, 2)}`,
    )
  const json = result.output

  function evaluate(method: string, ...args: MathJsonExpression[]) {
    return ce.expr([method, ...args]).evaluate().json
  }

  function apply(method: string, ...args: MathJsonExpression[]) {
    const json = evaluate(method, ...args)
    if (!isQuantityJson(json))
      throw new Error(
        `Expected a Quantity as result of applying ${method} to ${stringify(args)}, but got ${stringify(json)}`,
      )
    return createQuantity({ json: json[1] }, json[2])
  }

  const compatible = (other: QuantityJson) =>
    isQuantityJson(evaluate('UnitConvert', other, json[2]))

  /** Another quantity, or a number or an expression, which has no unit. */
  const operand = (other: QuantityLike | MathInput): MathJsonExpression => {
    const asQuantity = v.safeParse(QuantityValue, other)
    return asQuantity.success ? asQuantity.output : readJson(other as MathInput)
  }

  const asQuantityJson = (unitOrQuantity: Unit | QuantityLike): QuantityJson => {
    const asQuantity = v.safeParse(QuantityValue, unitOrQuantity)
    return asQuantity.success ? asQuantity.output : quantityJson(1, v.parse(Unit, unitOrQuantity))
  }

  return {
    /**
     * The quantity in another unit, measuring the same thing.
     *
     * @example
     * quantity('90', 'km/h').convert('m/s') // 25 m/s
     */
    convert: (unit: Unit) => apply('UnitConvert', json, v.parse(Unit, unit)),
    /**
     * The magnitude, as an expression, in the quantity's unit.
     */
    magnitude: node(json[1]),
    /**
     * The sum with another quantity, in a unit that measures the same thing:
     * the result is in the unit of the first.
     *
     * @example
     * quantity('1', 'km').add(['200', 'm']) // 1.2 km
     */
    add: (other: QuantityLike) => apply('Add', json, v.parse(QuantityValue, other)),
    /**
     * The difference with another quantity, in compatible units.
     */
    subtract: (other: QuantityLike) => apply('Subtract', json, v.parse(QuantityValue, other)),
    /**
     * The product with another quantity, or with a number, whose units multiply.
     *
     * @example
     * quantity('3', 'm').multiply(['2', 's']) // 6 m s
     * quantity('3', 'm').multiply(2) // 6 m
     */
    multiply: (other: QuantityLike | MathInput) => apply('Multiply', json, operand(other)),
    /**
     * The quotient by another quantity, or by a number, whose units divide:
     * a distance divided by a time is a speed.
     * Quantities that measure the same thing have no unit left:
     * compare their magnitudes in one unit instead.
     *
     * @example
     * quantity('100', 'km').divide(['2', 'h']) // 50 km/h
     */
    divide: (other: QuantityLike | MathInput) => apply('Divide', json, operand(other)),
    /**
     * The quantity raised to a power, its unit too.
     *
     * @example
     * quantity('3', 'm').pow(2) // 9 m^2
     */
    pow: (exponent: MathInput) => apply('Power', json, readJson(exponent)),
    /**
     * Whether the quantity measures the same thing as a unit or another quantity:
     * a speed for `'km/h'`, whatever its own unit.
     * Use it to tell a wrong unit from a wrong value in feedback.
     *
     * @example
     * quantity('25', 'm/s').measuresSameAs('km/h') // true
     * quantity('25', 'm').measuresSameAs('km/h') // false
     */
    measuresSameAs: (unitOrQuantity: Unit | QuantityLike) =>
      compatible(asQuantityJson(unitOrQuantity)),
    /**
     * Whether the quantity is in that unit, or one equal to it:
     * for "donnez la réponse en km", which `isEqual` doesn't check.
     *
     * @example
     * quantity('1.2', 'km').isInUnit('km') // true
     * quantity('1200', 'm').isInUnit('km') // false
     * quantity('3', 'J').isInUnit('kg*m^2/s^2') // true
     */
    isInUnit: (unit: Unit) => {
      const target = v.parse(Unit, unit)
      if (!compatible(quantityJson(1, target))) return false
      const factor = createQuantity(1, json[2]).convert(target).magnitude.N()
      return Math.abs(factor - 1) < 1e-9
    },
    /**
     * Whether the magnitude is written with `n` significant figures, as in physics:
     * `0.0450` and `1.20 \\times 10^{3}` have 3, and `1200` has 2,
     * whose final zeros don't count without a decimal point.
     *
     * @example
     * quantity('9.81', 'm/s^2').hasSignificantFigures(3) // true
     */
    hasSignificantFigures: (n: number) => {
      const written = writtenMagnitude(rawQuantity)
      return written !== undefined && significantFigures(written) === n
    },
    /**
     * The quantity in coherent SI units:
     * a named unit when there is one, such as N or J, and base units otherwise.
     *
     * @example
     * quantity('90', 'km/h').toSI() // 25 m/s
     * quantity('2', 'kN').toSI() // 2000 N
     */
    toSI: () => {
      const dimension = getExpressionDimension(json[2] as string)
      if (!dimension) throw new Error(`Cannot tell the dimension of ${stringify(json[2])}`)
      return apply('UnitConvert', json, siUnit(dimension))
    },
    unit: json[2],
    json,
    /**
     * Whether the quantity equals another, in any unit that measures the same thing:
     * false when the units measure different things,
     * undefined when Compute Engine cannot tell (e.g. symbolic magnitudes).
     * The tolerance is in the unit of `other` unless it has its own,
     * or relative to `other`, as a percentage such as `'2%'`.
     *
     * @example
     * await quantity('9.81', 'm/s^2').isEqual(['10', 'm/s^2'], { tolerance: 0.5 }) // true
     * await quantity('98', 'cm').isEqual(['1', 'm'], { tolerance: '5%' }) // true
     */
    // eslint-disable-next-line @typescript-eslint/require-await -- Async like an expression's isEqual, to be awaited the same way.
    isEqual: async (
      rawOther: QuantityLike,
      options: { tolerance?: number | `${number}%` | QuantityLike } = {},
    ): Promise<boolean | undefined> => {
      const other = v.parse(QuantityValue, rawOther)
      if (!compatible(other)) return false
      const relative = (percentage: string) =>
        createQuantity(
          (Math.abs(node(other[1]).N()) * Number(percentage.slice(0, -1))) / 100,
          other[2],
        )
      const given = options.tolerance ?? 0
      const isPercentage = (t: typeof given): t is `${number}%` =>
        typeof t === 'string' && t.endsWith('%')
      const tolerance =
        typeof given === 'number'
          ? createQuantity(given, other[2])
          : isPercentage(given)
            ? relative(given)
            : createQuantity(given)
      if (!compatible(tolerance.json))
        throw new Error(
          `The tolerance ${stringify(tolerance.json)} is not in a unit compatible with ${stringify(json)}`,
        )
      const difference = apply('Subtract', json, other).convert(tolerance.unit).magnitude.abs().N()
      if (Number.isNaN(difference)) return undefined
      return difference <= tolerance.magnitude.N()
    },
    /**
     * Which usual mistake turns the expected quantity into this one, compared in the expected unit:
     * units that measure something else, then the mistakes of `diagnose` on expressions,
     * such as a unit not converted, `{ code: 'power-of-ten', exponent: 3 }`.
     * When the value is right, it can still be in another unit than `unit`, or have other than `figures` significant figures.
     * `undefined` when nothing is wrong. The tolerance is absolute in the expected unit, or a percentage, 1 % by default.
     *
     * @example
     * quantity('1200', 'm').diagnose(['1.2', 'm'], { unit: 'm' }) // { code: 'power-of-ten', exponent: 3 }
     * quantity('1.2', 'km').diagnose(['1200', 'm'], { unit: 'm' }) // { code: 'unit', expected: 'm' }
     */
    diagnose: <const Suspect extends string = never>(
      rawExpected: QuantityLike,
      options: {
        tolerance?: NumericTolerance
        suspects?: Readonly<Record<Suspect, QuantityLike>>
        unit?: Unit
        figures?: number
      } = {},
    ): QuantityIssue<Suspect> | undefined => {
      const expected = createQuantity(rawExpected)
      const unit = expected.unit
      if (!compatible(expected.json))
        return {
          code: 'dimension',
          written: unitText(unitDimension(json[2])),
          expected: unitText(unitDimension(unit)),
        }
      const inExpectedUnit = (q: QuantityLike) => createQuantity(q).convert(unit).magnitude.N()
      const numeric = diagnoseNumber(
        createQuantity(...rawQuantity)
          .convert(unit)
          .magnitude.N(),
        expected.magnitude.N(),
        {
          tolerance: options.tolerance,
          suspects: options.suspects && mapValues(options.suspects, inExpectedUnit),
        },
      )
      if (numeric) return numeric
      if (options.unit !== undefined && !createQuantity(...rawQuantity).isInUnit(options.unit))
        return { code: 'unit', expected: unitText(unitDimension(options.unit), options.unit) }
      if (
        options.figures !== undefined &&
        !createQuantity(...rawQuantity).hasSignificantFigures(options.figures)
      ) {
        const written = writtenMagnitude(rawQuantity)
        return {
          code: 'significant-figures',
          written: written === undefined ? undefined : significantFigures(written),
          expected: options.figures,
        }
      }
      return undefined
    },
    /**
     * The quantity in LaTeX, magnitude and unit.
     */
    latex: () => ce.expr(json, { form: 'raw' }).latex,
    /**
     * The quantity with a numeric magnitude, rounded to `precision` decimals if given.
     */
    N: (precision?: number) => createQuantity(node(json[1]).N(precision), json[2]),
    rawInput: rawQuantity,
    toJSON: () => rawQuantity,
  }
}

/**
 * A set, written in LaTeX, as `expr(…, 'set')` makes, with the operations of sets.
 *
 * @example
 * const solutions = expr('\\{-2, 2\\}', 'set')
 * await solutions.isEqual('\\{2, -2\\}') // true
 * await expr('\\{1\\}', 'set').isSubset('\\{1, 2\\}') // true
 */
/**
 * The MathJSON of a set: LaTeX is first read as French intervals,
 * as `[0, 10]` is otherwise a list.
 */
function readSetJson(input: MathInput) {
  const intervals = typeof input === 'string' ? frenchIntervals(input, parseValid) : undefined
  return intervals ?? readJson(input)
}

export function set(input: MathInput) {
  const json = readSetJson(input)
  return {
    json,
    /**
     * The set in LaTeX, intervals in French notation, `]1, +\\infty[`.
     */
    latex: () => setLatex(json),
    /**
     * The intersection with another set, as a new set.
     */
    intersect: (other: MathInput) => set(['Intersect', json, readSetJson(other)]),
    /**
     * Whether the set is included in another.
     * SymAPI decides, hence the promise.
     */
    isSubset: async (other: MathInput) =>
      symapi.expr.subset({ expr1: json, expr2: readSetJson(other) }),
    /**
     * Whether the set has the same elements as another, in any order.
     * SymAPI decides, hence the promise.
     */
    isEqual: async (other: MathInput) =>
      symapi.expr.setEqual({ expr1: json, expr2: readSetJson(other) }),
  }
}

/** Intervals in French notation, which Compute Engine would write in English, `(1, \\infty)`. */
async function setLatex(json: MathJsonExpression): Promise<string> {
  if (!isMathJsonFunction(json)) return expression({ json }).latex()
  const [head, ...args] = json as [string, ...MathJsonExpression[]]
  if (head === 'Interval') {
    const bound = async (b: MathJsonExpression, infinite: string) => {
      const open = isMathJsonFunction(b) && b[0] === 'Open'
      const value = open ? (b as [string, MathJsonExpression])[1] : b
      const latex = await expression({ json: value }).latex()
      return {
        open: open || latex.includes('\\infty'),
        latex: latex === '\\infty' ? infinite : latex,
      }
    }
    const [a, b] = await Promise.all([bound(args[0]!, '+\\infty'), bound(args[1]!, '+\\infty')])
    return `${a.open ? ']' : '['}${a.latex} ; ${b.latex}${b.open ? '[' : ']'}`
  }
  if (head === 'Union') return (await Promise.all(args.map(setLatex))).join(' \\cup ')
  if (head === 'SetMinus') {
    const [a, b] = await Promise.all(args.map(setLatex))
    return `${a} \\setminus ${b}`
  }
  return expression({ json }).latex()
}

const isVector = (value: unknown): value is { components: ReturnType<typeof expression>[] } =>
  typeof value === 'object' && value !== null && 'components' in value && 'cross' in value

/** How the page writes mathematics, which `tex` passes to a value's `latex`. */
export type Notation = { lang?: string; matrixDelimiters?: 'brackets' | 'parentheses' }

/** A vector's or a matrix's lines between the delimiters the notation asks for. */
const delimitMatrix = (body: string, notation?: Notation) => {
  const environment = notation?.matrixDelimiters === 'parentheses' ? 'pmatrix' : 'bmatrix'
  return `\\begin{${environment}}${body}\\end{${environment}}`
}

/** A vector, or the list of its components. */
const VectorValue = v.union([
  v.pipe(
    v.custom<{ components: ReturnType<typeof expression>[] }>(isVector),
    v.transform(({ components }) => components.map(({ rawInput, json }) => ({ rawInput, json }))),
  ),
  v.array(MathInput),
])
export type VectorLike = v.InferInput<typeof VectorValue>

// Results are kept in canonical form, which folds numbers (0 × 1 - 1 × 0 = 0)
// but leaves symbolic terms as written.
const canonical = (json: MathJsonExpression) => ce.expr(json).json

/**
 * A vector, from the list of its components, as `vector([…])` makes.
 * Components are LaTeX, numbers or expressions;
 * results are vectors or expressions in turn.
 *
 * @example
 * const u = vector(['1', '2', '0'])
 * const v = vector(['0', '1', 'a'])
 * u.add(v) // (1, 3, a)
 * await u.dot(v).isEqual(2) // true, displayed as written: 1 \cdot 0 + 2 \cdot 1 + 0a
 * u.cross(v) // (2a, -a, 1)
 * u.norm() // \sqrt{1^2 + 2^2 + 0^2}, whose value N() or simplify() gives
 * await u.scale(2).isEqual(['2', '4', '0']) // true
 */
export function vector(rawInput: VectorLike): Vector {
  return buildVector(rawInput)
}

function buildVector(rawInput: VectorLike) {
  const components = v.parse(VectorValue, rawInput)
  const self = () => vector(rawInput)
  const fromJson = (jsons: MathJsonExpression[]) =>
    vector(jsons.map((json) => ({ json: canonical(json) })))
  const sameDimension = (rawOther: VectorLike, operation: string) => {
    const other = v.parse(VectorValue, rawOther)
    if (components.length !== other.length)
      throw new Error(`Cannot compute the ${operation} of vectors of different dimensions`)
    return other
  }
  const componentwise = (rawOther: VectorLike, operation: 'Add' | 'Subtract') => {
    const other = sameDimension(rawOther, operation === 'Add' ? 'sum' : 'difference')
    return fromJson(components.map((c, i) => [operation, c.json, other[i]!.json]))
  }

  return {
    /**
     * The components, as expressions.
     */
    components: components.map((c) => expression(c)),
    json: ['List', ...components.map((c) => c.json)] as MathJsonExpression,
    rawInput,
    toJSON: () => rawInput,
    /**
     * The number of components.
     */
    dimension: components.length,
    /**
     * The sum with another vector of the same dimension.
     */
    add: (other: VectorLike) => componentwise(other, 'Add'),
    /**
     * The difference with another vector of the same dimension.
     */
    subtract: (other: VectorLike) => componentwise(other, 'Subtract'),
    /**
     * The vector multiplied by a number or an expression.
     */
    scale: (factor: MathInput) => {
      const k = readJson(factor)
      return fromJson(components.map((c) => ['Multiply', k, c.json]))
    },
    /**
     * The cross product with another vector, both of dimension 3.
     */
    cross: (rawOther: VectorLike) => {
      const other = v.parse(VectorValue, rawOther)
      if (components.length !== 3 || other.length !== 3)
        throw new Error(`Cross product is only defined for 3-dimensional vectors`)
      const [a, b] = [components.map((c) => c.json), other.map((c) => c.json)]
      const minor = (i: number, j: number): MathJsonExpression => [
        'Subtract',
        ['Multiply', a[i]!, b[j]!],
        ['Multiply', a[j]!, b[i]!],
      ]
      return fromJson([minor(1, 2), minor(2, 0), minor(0, 1)])
    },
    /**
     * The dot product with another vector of the same dimension, written out as products,
     * with the parentheses negative numbers need, for a worked solution:
     * `steps()` computes it, `N()` and `simplify()` give its value, and `isEqual` compares it.
     * With the same vector, it is a sum of squares, the squared norm.
     *
     * @example
     * const x = vector([5, -1, 3])
     * x.dot([2, 4, -1]) // 5 \cdot 2 + (-1) \cdot 4 + 3 \cdot (-1)
     * x.dot([2, 4, -1]).N() // 3
     * x.dot(x) // 5^2 + (-1)^2 + 3^2
     */
    dot: (rawOther: VectorLike) => {
      const other = sameDimension(rawOther, 'dot product')
      const withItself = components.every((c, i) => isEqual(c.json, other[i]!.json))
      return writtenNode([
        'Add',
        ...components.map((c, i): MathJsonExpression =>
          withItself ? ['Power', c.json, 2] : ['Multiply', c.json, other[i]!.json],
        ),
      ])
    },
    /**
     * Whether each component equals the other vector's, as `isEqual` of expressions,
     * within `error` if given.
     */
    isEqual: async (rawOther: VectorLike, error = 0) => {
      const other = v.parse(VectorValue, rawOther)
      if (components.length !== other.length) return false
      const results = await mapAsync(range(components.length), async (i) =>
        expression(components[i]!).isEqual(other[i]!, error),
      )
      return results.every(Boolean)
    },
    /**
     * Whether the vector is parallel to another, its multiple: colinéaires.
     * The zero vector is parallel to every vector.
     *
     * @example
     * await vector(['1', '2']).isParallel(['-2', '-4']) // true
     */
    isParallel: async (rawOther: VectorLike) => {
      const other = sameDimension(rawOther, 'parallelism')
      const minors = range(components.length).flatMap((i) =>
        range(i + 1, components.length).map((j) =>
          node([
            'Subtract',
            ['Multiply', components[i]!.json, other[j]!.json],
            ['Multiply', components[j]!.json, other[i]!.json],
          ]),
        ),
      )
      return (await Promise.all(minors.map((minor) => minor.isEqual(0)))).every(Boolean)
    },
    /**
     * The λ for which other = λ · this, or `undefined` when there is none,
     * as for the zero vector, of which only the zero vector is a multiple, by every λ.
     * It pairs with `scale`: `u.scale(k)` gives v exactly when `u.scaleFactorTo(v)` gives k.
     * Symbols are compared as `isEqual` does: (t, 2t) is 2 times (1, 2), whatever t.
     *
     * @example
     * await vector([1, 2]).scaleFactorTo([3, 6]) // 3
     * await vector([1, 2]).scaleFactorTo([3, 5]) // undefined
     */
    scaleFactorTo: async (rawOther: VectorLike) => {
      const other = sameDimension(rawOther, 'scale factor')
      const zeros = await mapAsync(components, (c) => isZero(c.json))
      const pivot = zeros.indexOf(false)
      if (pivot === -1) return undefined
      const lambda = canonical(['Divide', other[pivot]!.json, components[pivot]!.json])
      const differences = await mapAsync(range(components.length), (i) =>
        isZero(['Subtract', other[i]!.json, ['Multiply', lambda, components[i]!.json]]),
      )
      return differences.every(Boolean) ? node(lambda) : undefined
    },
    /**
     * Whether the vector is a linear combination of the others given: in their span.
     * It is not dependence: with v = (1, 0, 0) and w = (2, 0, 0), the family u, v, w is dependent
     * for every u, but only the multiples of v are in their span.
     * Only for numbers, as a matrix's `rank`, on which it rests.
     *
     * @example
     * await vector([2, 3, 0]).isInSpan([1, 0, 0], [0, 1, 0]) // true
     */
    isInSpan: async (...rawOthers: VectorLike[]) => {
      if (rawOthers.length === 0) throw new Error('isInSpan needs at least one vector to span')
      const columns = rawOthers.map((other) =>
        sameDimension(other, 'span').map(({ json }) => ({ json })),
      )
      const [spanned, withThis] = await Promise.all([
        matrix.fromColumns(...columns).rank(),
        matrix
          .fromColumns(
            ...columns,
            components.map(({ json }) => ({ json })),
          )
          .rank(),
      ])
      return spanned === withThis
    },
    /**
     * The coefficients that write the vector as a linear combination of the others given,
     * exactly, `[α, β]` for αu + βv, or `undefined` when it is not in their span.
     * The others must be linearly independent, so that the coefficients are unique.
     * Only for numbers, as a matrix's `rank`.
     *
     * @example
     * await vector([5, 1]).coefficientsIn([2, 1], [-1, 1]) // [2, -1]: (5, 1) = 2(2, 1) - (-1, 1)
     * await vector([1, 1, 1]).coefficientsIn([1, 0, 0], [0, 1, 0]) // undefined
     */
    coefficientsIn: async (...rawOthers: VectorLike[]) => {
      if (rawOthers.length === 0)
        throw new Error('coefficientsIn needs at least one vector to combine')
      const columns = rawOthers.map((other) =>
        sameDimension(other, 'coefficients').map(({ json }) => json),
      )
      const solution = await solveCombination(
        columns,
        components.map(({ json }) => json),
      )
      return solution?.map((json) => node(json))
    },
    /**
     * Whether the vector is orthogonal to another: their dot product is 0.
     *
     * @example
     * await vector(['1', '2']).isOrthogonal(['-2', '1']) // true
     */
    isOrthogonal: (rawOther: VectorLike) => self().dot(rawOther).isEqual(0),
    /**
     * Whether the vector has norm 1.
     */
    isUnit: () => self().norm().isEqual(1),
    /**
     * The angle with another vector, in radians, between 0 and π, as an expression.
     * It is displayed as written: compare it, or get its value with `N`.
     *
     * @example
     * await vector(['1', '0']).angle(['1', '1']).isEqual('\\frac{\\pi}{4}') // true
     */
    angle: (rawOther: VectorLike) => {
      const other = vector(rawOther)
      // The dot product and the norms are written out: their values make the cosine.
      const cos = canonical([
        'Divide',
        canonical(self().dot(other).json),
        ['Multiply', canonical(self().norm().json), canonical(other.norm().json)],
      ])
      return node(['Arccos', cos])
    },
    /**
     * The vector written as the coordinates of a point, for `tex`, as the page writes them:
     * `(1 ; -2)` in French, `(1, -2)` in English.
     *
     * @example
     * tex`A${vector(['1', '-2']).coordinates()}` // A(1 ; -2) on a French page
     */
    coordinates: () => ({
      latex: async (notation?: Notation) => {
        const c = await mapAsync(components, (component) =>
          Promise.resolve(expression(component).latex()),
        )
        const separator = notation?.lang === 'en' ? ',\\,' : '\\,;\\,'
        return `\\left(${c.join(separator)}\\right)`
      },
    }),
    /**
     * The unit vector in the same direction.
     */
    normalize: () => {
      const norm = self().norm().json
      return fromJson(components.map((c) => ['Divide', c.json, norm]))
    },
    /**
     * The orthogonal projection onto another vector.
     *
     * @example
     * vector(['2', '3']).projection(['1', '0']) // (2, 0)
     */
    projection: (rawOnto: VectorLike) => {
      const onto = vector(rawOnto)
      const k = ['Divide', self().dot(onto).json, onto.dot(onto).json] as MathJsonExpression
      return onto.scale({ json: k })
    },
    /**
     * The components as JavaScript numbers, rounded to `precision` decimals if given.
     */
    N: (precision?: number) => components.map((c) => expression(c).N(precision)),
    /** The vector as a column, between the delimiters the notation asks for. */
    latex: async (notation?: Notation) => {
      const c = await mapAsync(components, (component) =>
        Promise.resolve(expression(component).latex()),
      )
      return delimitMatrix(c.join('\\\\'), notation)
    },
    /**
     * The transpose, a row: a matrix of one row, between the delimiters the notation asks for.
     *
     * @example
     * tex`\\mathbf{x}^T=${vector([1, -2]).transpose()}` // \begin{pmatrix}1 & -2\end{pmatrix} in IA1M
     */
    transpose: () => matrix([components]),
    /**
     * The norm, written out as the root of a sum of squares, for a worked solution:
     * `N()` and `simplify()` give its value.
     *
     * @example
     * vector([3, -4]).norm() // \sqrt{3^2 + (-4)^2}
     * vector([3, -4]).norm().N() // 5
     */
    norm: () => writtenNode(['Sqrt', self().dot(rawInput).json]),
    /**
     * The vector of the absolute values of its components:
     * the lengths of its projections on the axes, those of the sides of its right triangle in the plane.
     *
     * @example
     * vector(['-3', '4']).abs() // (3, 4)
     */
    // Simplified by Compute Engine, which knows the sign of numbers and radicals: |-3| is 3.
    abs: () => vector(components.map((c) => ({ json: ce.expr(['Abs', c.json]).simplify().json }))),
    /**
     * Each component made positive where its sign is known, and left as it is otherwise:
     * for lengths that are only squared, as the sides of a right angle in Pythagoras,
     * where `c - a` reads more simply than `|c - a|` and has the same square.
     *
     * @example
     * vector(['-3', 'c - a']).absWhereKnown() // (3, c - a)
     */
    absWhereKnown: () =>
      vector(
        components.map((c) => {
          const abs = ce.expr(['Abs', c.json]).simplify()
          if (abs.operator !== 'Abs') return { json: abs.json }
          // Compute Engine can't tell that √2 - 2 is negative, but without a letter its value can.
          const value = ce.expr(c.json)
          if (value.unknowns.length === 0 && value.N().re < 0) return { json: value.neg().json }
          return c
        }),
      ),
    /**
     * The vector with each component simplified.
     */
    simplify: () => vector(components.map((c) => ({ json: ['Simplify', c.json] }))),
  }
}

/** A vector, as `vector` makes it, named so that an editor shows its name rather than its operations. */
// An interface, which TypeScript names where a type alias of it is written out.
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions, @typescript-eslint/no-empty-object-type
export interface Vector extends ReturnType<typeof buildVector> {}

/**
 * The vector from point `a` to point `b`, each given by its coordinates.
 *
 * @example
 * vector.fromPoints(['1', '2'], ['4', '6']) // (3, 4)
 */
vector.fromPoints = (a: VectorLike, b: VectorLike) => vector(b).subtract(a)

/** The determinant of a square matrix, by expansion along its first row. */
function determinant(rows: MathJsonExpression[][]): MathJsonExpression {
  if (rows.length === 1) return rows[0]![0]!
  const terms = rows[0]!.map((entry, j): MathJsonExpression => {
    const minor = rows.slice(1).map((row) => row.filter((_, k) => k !== j))
    const term: MathJsonExpression = ['Multiply', entry, determinant(minor)]
    return j % 2 === 0 ? term : ['Negate', term]
  })
  return ['Add', ...terms]
}

/** Arithmetic on integers and fractions only, which Compute Engine carries out exactly. */
function isRationalArithmetic(json: MathJsonExpression): boolean {
  if (typeof json === 'number') return Number.isInteger(json)
  const arithmetic = ['Add', 'Subtract', 'Multiply', 'Divide', 'Negate', 'Rational']
  return (
    isMathJsonFunction(json) &&
    arithmetic.includes(json[0]) &&
    json.slice(1).every(isRationalArithmetic)
  )
}

/** Whether a number is zero: rational arithmetic decided by Compute Engine, anything else by SymAPI. */
async function isZero(json: MathJsonExpression): Promise<boolean> {
  if (isRationalArithmetic(json)) return ce.expr(json).evaluate().is(0)
  return node(json).isEqual(0)
}

/**
 * The coefficients of `target` as a combination of `columns`, which must be independent,
 * or `undefined` when there are none: Gauss–Jordan elimination, each entry kept exact.
 */
async function solveCombination(columns: MathJsonExpression[][], target: MathJsonExpression[]) {
  const rows = target.map((entry, i) => [...columns.map((column) => column[i]!), entry])
  const unknowns = columns.length
  const unknownSymbols = ce.expr(['List', ...rows.flat()], { form: 'raw' }).unknowns
  if (unknownSymbols.length > 0)
    throw new Error(`Coefficients are only computed for numbers, not ${unknownSymbols.join(', ')}`)
  const simplify = (json: MathJsonExpression) => ce.expr(json).simplify().json
  for (let column = 0; column < unknowns; column++) {
    const zeros = await Promise.all(rows.slice(column).map((row) => isZero(row[column]!)))
    const found = zeros.indexOf(false)
    if (found === -1)
      throw new Error('The vectors to combine are dependent: the coefficients are not unique')
    const pivotRow = rows.splice(column + found, 1)[0]!
    const pivot = pivotRow[column]!
    const normalized = pivotRow.map((entry) => simplify(['Divide', entry, pivot]))
    rows.splice(column, 0, normalized)
    for (let i = 0; i < rows.length; i++) {
      if (i === column) continue
      const factor = rows[i]![column]!
      rows[i] = rows[i]!.map((entry, j) =>
        simplify(['Subtract', entry, ['Multiply', factor, normalized[j]!]]),
      )
    }
  }
  const rest = await Promise.all(rows.slice(unknowns).map((row) => isZero(row[unknowns]!)))
  return rest.every(Boolean) ? rows.slice(0, unknowns).map((row) => row[unknowns]!) : undefined
}

/**
 * A matrix, from the list of its rows, as LaTeX and NumPy write it:
 * `matrix([['1', '2'], ['3', '4']])`.
 * `matrix.fromColumns(u, v, w)` builds one whose columns are the vectors given.
 *
 * @example
 * const A = matrix([['1', '2'], ['3', '4']])
 * A.det() // written as a vmatrix; its value with N() or simplify(): -2
 * await A.rank() // 2
 * await matrix.fromColumns(['1', '2'], ['2', '4']).isInvertible() // false
 */
export function matrix(rawRows: VectorLike[]): Matrix {
  return buildMatrix(rawRows)
}

function buildMatrix(rawRows: VectorLike[]) {
  const rows = rawRows.map((row) => v.parse(VectorValue, row).map(({ json }) => json))
  const columnCount = rows[0]?.length ?? 0
  if (columnCount === 0) throw new Error('A matrix needs at least one row and one column')
  if (rows.some((row) => row.length !== columnCount))
    throw new Error(`The rows of a matrix must all have ${columnCount} entries`)
  const json: MathJsonExpression = [
    'List',
    ...rows.map((row): MathJsonExpression => ['List', ...row]),
  ]
  const describe = () => `the ${rows.length}×${columnCount} matrix ${stringify(json)}`

  /** Rank and invertibility read numbers: with symbols, the answer can change with their values. */
  const numbersOnly = (question: string) => {
    const unknowns = ce.expr(json, { form: 'raw' }).unknowns
    if (unknowns.length > 0)
      throw new Error(
        `The ${question} of a matrix is only computed for numbers, but ${describe()} has the unknowns ${unknowns.join(', ')}`,
      )
  }

  const rank = async () => {
    numbersOnly('rank')
    // Gaussian elimination without division, each entry kept exact: a pivot only has to be non-zero.
    const reduced = rows.map((row) => [...row])
    let rank = 0
    for (let column = 0; column < columnCount && rank < reduced.length; column++) {
      const zeros = await Promise.all(reduced.slice(rank).map((row) => isZero(row[column]!)))
      const found = zeros.indexOf(false)
      if (found === -1) continue
      const pivotRow = reduced.splice(rank + found, 1)[0]!
      reduced.splice(rank, 0, pivotRow)
      const pivot = pivotRow[column]!
      for (let i = rank + 1; i < reduced.length; i++) {
        const row = reduced[i]!
        const factor = row[column]!
        reduced[i] = row.map(
          (entry, j) =>
            ce
              .expr(['Subtract', ['Multiply', pivot, entry], ['Multiply', factor, pivotRow[j]!]])
              .simplify().json,
        )
      }
      rank++
    }
    return rank
  }

  return {
    json,
    /** The rows, as vectors. */
    rows: rows.map((row) => vector(row.map((entry) => ({ json: entry })))),
    /** The columns, as vectors. */
    columns: range(columnCount).map((j) => vector(rows.map((row) => ({ json: row[j]! })))),
    /**
     * The determinant of a square matrix, written out as a vmatrix:
     * `N()`, `simplify()` and `isEqual` give its value, exactly, symbols included.
     *
     * @example
     * matrix([['1', '2'], ['3', '4']]).det() // \begin{vmatrix}1 & 2\\ 3 & 4\end{vmatrix}
     * await matrix([['a', 'b'], ['c', 'd']]).det().isEqual('ad - bc') // true
     */
    det: () => {
      if (rows.length !== columnCount)
        throw new Error(`Only a square matrix has a determinant, not ${describe()}`)
      const expansion = canonical(determinant(rows))
      return build({ rawInput: expansion, json: expansion }, () =>
        writtenLatex(['Determinant', ['Matrix', json]], ce),
      )
    },
    /**
     * The rank: the number of linearly independent rows, or columns.
     * Only for numbers, fractions and roots included: a matrix with symbols throws,
     * since its rank can depend on their values.
     *
     * @example
     * await matrix([['1', '2'], ['2', '4']]).rank() // 1
     */
    rank,
    /**
     * Whether a square matrix is invertible, its rank being its size.
     * Only for numbers, as `rank`.
     *
     * @example
     * await matrix([['1', '2'], ['3', '4']]).isInvertible() // true
     */
    isInvertible: async () => {
      if (rows.length !== columnCount)
        throw new Error(`Only a square matrix can be invertible, not ${describe()}`)
      return (await rank()) === columnCount
    },
    /** The matrix between the delimiters the notation asks for. */
    latex: async (notation?: Notation) => {
      const lines = await mapAsync(rows, async (row) =>
        (await mapAsync(row, (entry) => Promise.resolve(node(entry).latex()))).join(' & '),
      )
      return delimitMatrix(lines.join('\\\\'), notation)
    },
  }
}

/** A matrix, as `matrix` makes it, named so that an editor shows its name rather than its operations. */
// An interface, which TypeScript names where a type alias of it is written out.
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions, @typescript-eslint/no-empty-object-type
export interface Matrix extends ReturnType<typeof buildMatrix> {}

/**
 * The matrix whose rows are the vectors given, as `matrix` reads them.
 *
 * @example
 * matrix.fromRows(['1', '2'], ['3', '4']) // the same as matrix([['1', '2'], ['3', '4']])
 */
matrix.fromRows = (...rows: VectorLike[]) => matrix(rows)

/**
 * The matrix whose columns are the vectors given:
 * their determinant, or whether they are linearly independent, is a question about it.
 *
 * @example
 * matrix.fromColumns(['1', '0'], ['2', '1']) // [[1, 2], [0, 1]]
 * await matrix.fromColumns(u, v, w).rank() // 3 when u, v and w are independent
 */
matrix.fromColumns = (...columns: VectorLike[]) => {
  const entries = columns.map((column) => v.parse(VectorValue, column))
  const rowCount = entries[0]?.length ?? 0
  if (entries.some((column) => column.length !== rowCount))
    throw new Error(`The columns of a matrix must all have ${rowCount} entries`)
  return matrix(range(rowCount).map((i) => entries.map((column) => column[i]!)))
}

/**
 * Whether the vectors given are linearly dependent, a property of the family:
 * their matrix has a rank below their number, in any dimension,
 * so that more vectors than the dimension are always dependent.
 * Only for numbers, as a matrix's `rank`, on which it rests: symbols throw.
 *
 * @example
 * await vector.areDependent([1, 2], [3, 6]) // true
 * await vector.areDependent([1, 0, 2], [2, 1, 0], [0, 1, -4]) // true
 */
vector.areDependent = async (...vectors: VectorLike[]) => {
  if (vectors.length === 0) throw new Error('areDependent needs at least one vector')
  return (await matrix.fromColumns(...vectors).rank()) < vectors.length
}

/** A physical quantity, as `quantity` makes it, named so that an editor shows its name rather than its operations. */
// An interface, which TypeScript names where a type alias of it is written out.
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions, @typescript-eslint/no-empty-object-type
export interface Quantity extends ReturnType<typeof buildQuantity> {}

/** The content of each `\placeholder[id]{…}` of a math field's LaTeX, by id. */
function extractPrompts(latex: string) {
  const prompts: Record<string, string> = {}
  const opening = /\\placeholder\[([^\]]*)\]\{/g
  for (let match; (match = opening.exec(latex));) {
    let depth = 1
    let end = opening.lastIndex
    for (; end < latex.length && depth > 0; end++) {
      if (latex[end] === '{' && latex[end - 1] !== '\\') depth++
      if (latex[end] === '}' && latex[end - 1] !== '\\') depth--
    }
    prompts[match[1]!] = latex.slice(opening.lastIndex, end - 1)
    opening.lastIndex = end
  }
  return prompts
}

/**
 * The vector a vector field gives: its LaTeX, a column with a box for each component,
 * `\\placeholder[x1]{…}`, as `VectorField` writes it. It is saved as that LaTeX, which the field shows again.
 * Throws when a box is empty.
 */
/**
 * Splits LaTeX at each `separator` outside braces, brackets and parentheses:
 * `f(1, 2), 3` at `,` gives `f(1, 2)` and `3`.
 */
function splitAtTopLevel(latex: string, separator: string) {
  const parts: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < latex.length; i++) {
    const char = latex[i]!
    if (latex.startsWith(separator, i) && depth === 0) {
      parts.push(latex.slice(start, i))
      i += separator.length - 1
      start = i + 1
    } else if (char === '\\') {
      // An escaped delimiter, `\{`, opens nothing; `\\` is skipped whole.
      i++
    } else if ('{(['.includes(char)) depth++
    else if ('})]'.includes(char)) depth--
  }
  return [...parts, latex.slice(start)].map((part) => part.trim())
}

/**
 * A vector written as one piece of LaTeX, as a teacher gives it:
 * its components between parentheses or brackets, `(1, -2)`,
 * or a column or a row of a matrix environment, `\begin{pmatrix}1\\-2\end{pmatrix}`.
 * It is saved as written.
 *
 * @example
 * vector.fromLatex('(1, -2)').components // [1, -2]
 */
vector.fromLatex = (latex: string) => {
  const text = latex.trim()
  const environment = /^\\begin\{([pbv]?matrix)\}([\s\S]*)\\end\{\1\}$/.exec(text)
  const delimited = /^(?:\\left)?([([])([\s\S]*?)(?:\\right)?[)\]]$/.exec(text)
  let components: string[]
  if (environment) {
    const body = environment[2]!
    const rows = splitAtTopLevel(body, '\\\\').filter((row, i, all) => row || i < all.length - 1)
    const columns = splitAtTopLevel(body, '&')
    if (rows.length > 1 && columns.length > 1) throw new Error(`A matrix, not a vector: ${latex}`)
    components = rows.length > 1 ? rows : columns
  } else if (delimited) {
    components = splitAtTopLevel(delimited[2]!, ',')
  } else {
    throw new Error(`Not a vector: ${latex}`)
  }
  if (components.some((component) => !component)) throw new Error(`Incomplete vector: ${latex}`)
  return Object.assign(vector(components), { toJSON: () => latex })
}

export function vectorFromField(latex: string) {
  const prompts = extractPrompts(latex)
  const components = Object.keys(prompts)
    .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))
    .map((id) => prompts[id]!)
  if (components.length === 0 || components.some((c) => !c.trim()))
    throw new Error(`Incomplete vector: ${latex}`)
  return Object.assign(vector(components), { toJSON: () => latex })
}

/**
 * A unit as a student types it, `km/h` or `\frac{kg \cdot m}{s^2}`, in LaTeX that Compute Engine reads as a unit:
 * typed letters are variables to it, `km` the product of k and m, and only upright ones, `\mathrm{km}`, are units.
 */
function unitLatex(typed: string) {
  const commands: Record<string, string> = { '\\Omega': '\\mathrm{ohm}', '\\min': '\\mathrm{min}' }
  return typed
    .replace(/\\operatorname\{([^{}]*)\}/g, '\\mathrm{$1}')
    .replace(/\^\{?\\circ\}?\s*C|°C/g, '\\mathrm{degC}')
    .replace(/\\mathrm\{[^{}]*\}|\\[a-zA-Z]+|[a-zA-Z]+/g, (token) =>
      token.startsWith('\\') ? (commands[token] ?? token) : `\\mathrm{${token}}`,
    )
}

/**
 * A quantity in LaTeX, as a teacher writes it, `9.81\,\mathrm{m/s^2}`,
 * or as a quantity field gives it, `\placeholder[magnitude]{9.81}\,\placeholder[unit]{m/s^2}`.
 * It is saved as that LaTeX, which the field shows again.
 */
function quantityFromLatex(latex: string) {
  const { magnitude, unit } = extractPrompts(latex)
  let result: Quantity
  if (magnitude !== undefined || unit !== undefined) {
    if (!magnitude?.trim() || !unit?.trim()) throw new Error(`Incomplete quantity: ${latex}`)
    result = createQuantity(magnitude, unitLatex(unit))
  } else {
    const json = ce.parse(latex).json
    if (!isQuantityJson(json)) throw new Error(`Not a quantity: ${latex}`)
    result = createQuantity(
      typeof json[1] === 'number' ? String(json[1]) : { json: json[1] },
      json[2],
    )
  }
  return Object.assign(result, { toJSON: () => latex })
}

/**
 * A physical quantity, a magnitude with a unit,
 * written in LaTeX, `quantity('9.81\\,\\mathrm{m/s^2}')`, as a teacher writes it or a quantity field gives it,
 * or made from its magnitude and unit, `quantity('9.81', 'm/s^2')` or `quantity(['9.81', 'm/s^2'])`.
 * Units are written as Compute Engine reads them, such as `'m'`, `'km/h'` or `'N'`.
 * A quantity read from LaTeX is saved as that LaTeX, which the field shows again.
 *
 * @example
 * const speed = quantity('90', 'km/h')
 * speed.convert('m/s') // 25 m/s
 * await speed.isEqual(['25', 'm/s']) // true
 * await quantity('9.81', 'm/s^2').isEqual(['10', 'm/s^2'], { tolerance: 0.5 }) // true
 * await quantity('90\\,\\mathrm{km/h}').isEqual(['25', 'm/s']) // true
 */
export function quantity(value: string | QuantityLike): Quantity
export function quantity(magnitude: MathInput, unit: Unit): Quantity
export function quantity(...args: [string] | v.InferInput<typeof QuantityArgs>): Quantity {
  const [first] = args
  if (args.length === 1 && typeof first === 'string') return quantityFromLatex(first)
  return createQuantity(...args)
}

/**
 * Nothing, for nothing: `expr(undefined)` is `undefined`, for optional data.
 */
export function expr(input: undefined, type?: undefined): undefined
/**
 * A mathematical expression, from LaTeX, to compute with and to compare answers.
 * The result offers the operations of computer algebra,
 * which are either **transformations**, giving a new expression
 * (`expand`, `factor`, `simplify`, `diff`, `integrate`, `subs`…),
 * or **questions**, answered by a promise
 * (`isEqual`, `isFactored`, `isExpanded`, `checkRoot`…).
 * Transformations chain in the order one would say them,
 * and are carried out when the expression is displayed or compared:
 * `tex` shows the result, and `await` gets an answer.
 * Hover each operation for its description and an example.
 *
 * @example
 * const f = expr('x^2 - 5x + 6')
 * f.factor() // (x - 3)(x - 2)
 * expr('x^3').diff().subs({ x: 2 }) // 12
 * await f.isEqual('(x - 2)(x - 3)') // true
 * // In a page: the solution is computed, not written
 * {tex`f'(x) = ${f.diff()}`}
 * // In a step: the correction in one line
 * grade: (ctx) => ctx.inputs.attempt.isEqual(ctx.data.f.diff())
 */
export function expr(input: MathInput, type?: undefined): Expression<'output'>
/**
 * A set, written in LaTeX: see `set`.
 *
 * @example
 * await expr('\\{-2, 2\\}', 'set').isEqual(expr('x^2 = 4').solve()) // true
 */
export function expr(input: MathInput, type: 'set'): ReturnType<typeof set>
export function expr(input?: MathInput, type?: 'set') {
  if (input === undefined) return undefined
  return type === 'set' ? set(input) : expression(input)
}
