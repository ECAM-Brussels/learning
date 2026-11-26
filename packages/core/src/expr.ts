import {
  type ExpressionInput as CEExpressionInput,
  ComputeEngine,
  isNumber,
  type MathJsonExpression,
  N,
  PythonTarget,
} from '@cortex-js/compute-engine'
import { isEqual, mapAsync, mapValues, range, round } from 'es-toolkit'
import stringify from 'safe-stable-stringify'
import * as v from 'valibot'
import { encrypt } from './crypto'
import symapi from './symapi'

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

function hasErrorNode(json: MathJsonExpression): boolean {
  if (!Array.isArray(json)) return false
  const [head, ...args] = json as [string, ...MathJsonExpression[]]
  return head === 'Error' || args.some(hasErrorNode)
}

const Math = v.union([
  v.pipe(
    v.union([v.string(), v.number()]),
    v.transform((input) => ({
      rawInput: input,
      json: sanitize(ce.parse(String(input), { form: 'raw' }).json),
    })),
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
      rawInput: sanitize(json) as MathJsonExpression,
      json: sanitize(json) as MathJsonExpression,
    })),
  ),
  v.pipe(
    v.object({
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
type Math = v.InferInput<typeof Math>

const undecided = <T>(result: Promise<T | null>) => result.then((r) => r ?? undefined)

/**
 * Compute Engine evaluates Mod with the sign of the dividend (-7 mod 3 = -1),
 * while sympy floors (-7 mod 3 = 2). Rewrite Mod as a - b floor(a / b) before
 * evaluating so both sides agree on the floored convention.
 */
function floorMod(json: MathJsonExpression): MathJsonExpression {
  if (!Array.isArray(json)) return json
  const [head, ...args] = json as [string, ...MathJsonExpression[]]
  const mapped = args.map(floorMod)
  if (head === 'Mod' && mapped.length === 2) {
    const [a, b] = mapped as [MathJsonExpression, MathJsonExpression]
    return ['Subtract', a, ['Multiply', b, ['Floor', ['Divide', a, b]]]]
  }
  return [head, ...mapped] as MathJsonExpression
}

const integrateParams = v.union([
  v.pipe(
    v.strictTuple([]),
    v.transform(() => ['x']),
  ),
  v.strictTuple([v.string()]),
  v.pipe(
    v.strictTuple([v.string(), Math, Math]),
    v.transform(([x, a, b]) => [['Tuple', x, a.json, b.json]] as const),
  ),
])

export const Expression = v.union([
  v.pipe(
    Math,
    v.transform((s) => expression(s)),
  ),
  v.custom<ReturnType<typeof expression>>((value): value is ReturnType<typeof expression> => {
    return typeof value === 'object' && value !== null && 'json' in value && 'latex' in value
  }),
])

export type Expression<T extends 'input' | 'output' = 'input'> = T extends 'input'
  ? v.InferInput<typeof Expression>
  : ReturnType<typeof expression>

function expression(input: Math) {
  const { rawInput, json } = v.parse(Math, input)
  const instructionOps = new Set([
    'Simplify',
    'Expand',
    'Factor',
    'Derivative',
    'Integrate',
    'Subs',
    'Coefficient',
  ])

  const hasInstructionOp = (value: MathJsonExpression): boolean => {
    if (!Array.isArray(value)) return false
    const [head, ...tail] = value
    if (typeof head === 'string' && instructionOps.has(head)) return true
    return tail.some(hasInstructionOp)
  }

  return {
    rawInput,
    json,
    abs: () => expression({ json: ['Abs', json] }),
    arg: () => expression({ json: ['Argument', json] }),
    args: () => {
      if (!Array.isArray(json)) throw new Error(`Only arrays have the property args`)
      return json.slice(1) as Math[]
    },
    apply: async () => expr(await expression({ json }).latex()),
    checkRoot: (root: Math, x = 'x') =>
      expression({ json })
        .subs({ [x]: root })
        .isEqual(0),
    coeff: (x: string, n: number) => expression({ json: ['Coefficient', json, x, n] }),
    conj: () => expression({ json: ['Conjugate', json] }),
    count: (symol: string) => {
      function _count(json: MathJsonExpression): number {
        if (json === symol) return 1
        if (!Array.isArray(json)) return 0
        const [_func, ...args] = json
        return args.reduce((sum, arg) => sum + _count(arg), 0)
      }
      return _count(json)
    },
    degree: (x = 'x') =>
      symapi.expr.degree({ expr: json, x }).then((d) => (d === null ? -Infinity : d)),
    delta: (x: string, a: Math, b: Math) => {
      const f = (t: Math) => expression({ json }).subs({ [x]: t }).json
      return expression({ json: ['Subtract', f(b), f(a)] }).simplify()
    },
    diff: (x = 'x', at?: Math) => {
      const derivative: MathJsonExpression = ['Derivative', json, x]
      if (at === undefined) return expression({ json: derivative })
      return expression({ json: ['Subs', derivative, x, v.parse(Math, at).json] })
    },
    encrypt: async () => Promise.resolve(expression({ json }).latex()).then(encrypt),
    expand: () => expression({ json: ['Expand', json] }),
    evaluate: () => ce.expr(floorMod(json)).evaluate(),
    geq: (other: Math) =>
      undecided(
        symapi.expr.compare({ expr1: json, expr2: v.parse(Math, other).json, comparison: 'geq' }),
      ),
    gt: (other: Math) =>
      undecided(
        symapi.expr.compare({ expr1: json, expr2: v.parse(Math, other).json, comparison: 'gt' }),
      ),
    hasSymbol: () => {
      function findSymbol(json: MathJsonExpression): boolean {
        if (Array.isArray(json) && json.length > 1) {
          const [_func, ...args] = json
          return args.map(findSymbol).some((v) => v === true)
        }
        return typeof json === 'string'
      }
      return findSymbol(json)
    },
    factor: () => expression({ json: ['Factor', json] }),
    func: () => {
      if (!Array.isArray(json)) throw new Error(`Only arrays have the property func`)
      return json[0] as string
    },
    imaginary: () => expression({ json: ['Imaginary', json] }),
    in: (set: Math) =>
      undecided(symapi.expr.inSet({ expr1: json, expr2: v.parse(Math, set).json })),
    integrate: (...params: v.InferInput<typeof integrateParams>) =>
      expression({ json: ['Integrate', json, ...v.parse(integrateParams, params)] }),
    isEqual: async (other: MaybeAsync<Math>, error: number = 0) => {
      if (error > 0) {
        const self = hasInstructionOp(json) ? (await expression({ json }).apply()).json : json
        const diff = expression({ json: ['Subtract', self, v.parse(Math, await other).json] })
          .abs()
          .N()
        return diff <= error
      }
      return await symapi.expr.equal({ expr1: json, expr2: v.parse(Math, await other).json })
    },
    isComplexRectangular: () => {
      const isReal = (expr: MathJsonExpression) => ce.expr(expr).isReal
      const isImaginary = (expr: MathJsonExpression): boolean => {
        if (expr === 'ImaginaryUnit') return true
        if (
          Array.isArray(expr) &&
          ['InvisibleOperator', 'Multiply'].includes(expr[0]) &&
          expr.length === 3 &&
          isReal(expr[1]) &&
          expr[2] === 'ImaginaryUnit'
        )
          return true
        if (Array.isArray(expr) && expr[0] === 'Negate' && expr.length === 2)
          return isImaginary(expr[1])
        return false
      }

      if (isReal(json) || isImaginary(json)) return true
      if (
        Array.isArray(json) &&
        ['Add', 'Subtract'].includes(json[0]) &&
        json.length === 3 &&
        isReal(json[1]) &&
        isImaginary(json[2])
      ) {
        return true
      }

      return false
    },
    isComplexExponential: () => {
      function isUnitExponential(json: MathJsonExpression) {
        if (Array.isArray(json) && json[0] === 'Power' && json.length === 3) {
          const [_, base, exponent] = json
          if (
            base === 'ExponentialE' &&
            ['Multiply', 'InvisibleOperator'].includes(exponent[0]) &&
            exponent.length === 3 &&
            (exponent[1] === 'ImaginaryUnit' ||
              (Array.isArray(exponent[1]) &&
                exponent[1][0] === 'Negate' &&
                exponent[1][1] === 'ImaginaryUnit')) &&
            ce.expr(exponent[2]).isReal
          )
            return true
        }
        return false
      }
      if (isUnitExponential(json)) return true
      if (
        Array.isArray(json) &&
        ['Multiply', 'InvisibleOperator'].includes(json[0]) &&
        json.length === 3
      ) {
        const [_, a, b] = json
        if (ce.expr(a).isNonNegative && isUnitExponential(b)) return true
      }
      return false
    },
    isComplexPolar: () => {
      function unwrap(json: MathJsonExpression): MathJsonExpression {
        if (Array.isArray(json) && json.length > 1) {
          const [func, ...args] = json
          if (func === 'Delimiter') return unwrap(args[0])
          return [func, ...args.map(unwrap)] as MathJsonExpression
        }
        return json
      }

      function isUnitPolar(json: MathJsonExpression) {
        if (Array.isArray(json) && ['Add', 'Subtract'].includes(json[0]) && json.length === 3) {
          const [_, a, b] = json
          if (
            a[0] === 'Cos' &&
            ce.expr(a[1]).isReal &&
            ['InvisibleOperator', 'Multiply'].includes(b[0]) &&
            b.length === 3 &&
            b[1] === 'ImaginaryUnit' &&
            b[2][0] === 'Sin' &&
            ce.expr(b[2][1]).isReal
          ) {
            return isEqual(a[1], b[2][1])
          }
        }
        return false
      }

      const _json = unwrap(json)
      if (isUnitPolar(_json)) return true
      if (
        Array.isArray(_json) &&
        ['Multiply', 'InvisibleOperator'].includes(_json[0]) &&
        _json.length === 3
      ) {
        const [_, a, b] = _json
        if (ce.expr(a).isNonNegative && isUnitPolar(b)) return true
      }
      return false
    },
    isEquivalent: async (other: MaybeAsync<Math>) =>
      symapi.expr.equivalent({ expr1: json, expr2: v.parse(Math, await other).json }),
    isExpanded: () => symapi.expr.isExpanded({ expr: json }),
    isSymbol: () => typeof json === 'string',
    isTrue: () => symapi.expr.isTrue({ expr: json }),
    isFactored: () => symapi.expr.isFactored({ expr: json }),
    isPartialFractionDecomposition: () =>
      symapi.expr.isPartialFractionDecomposition({ expr: json }),
    latex: () => {
      try {
        const evaluated = ce.expr(json, { form: 'raw' }).evaluate()
        if (hasInstructionOp(evaluated.json)) return symapi.expr.latex({ expr: json })
        return evaluated.latex
      } catch {
        return symapi.expr.latex({ expr: json })
      }
    },
    leq: (other: Math) =>
      undecided(
        symapi.expr.compare({ expr1: json, expr2: v.parse(Math, other).json, comparison: 'leq' }),
      ),
    lt: (other: Math) =>
      undecided(
        symapi.expr.compare({ expr1: json, expr2: v.parse(Math, other).json, comparison: 'lt' }),
      ),
    matches: (other: Math) => symapi.expr.match({ expr1: json, expr2: v.parse(Math, other).json }),
    mod: (other: Math) => expression({ json: ['Mod', json, v.parse(Math, other).json] }),
    multiply: (other: Math) => expression({ json: ['Multiply', json, v.parse(Math, other).json] }),
    N: (precision?: number) => {
      // `Number(boxed)` silently returns 0 for anything that isn't a real
      // literal (symbols, complex numbers, ComplexInfinity, ...), so read
      // the real/imaginary parts explicitly and return NaN instead.
      const n = N(expression({ json }).evaluate())
      const result = isNumber(n) && n.im === 0 ? n.re : NaN
      return precision === undefined ? result : round(result, precision)
    },
    python: <T extends boolean = false>(sympy?: T): T extends false ? string : Promise<string> => {
      if (!sympy) return python.compile(ce.expr(json)).code as any
      else
        return expr({ json })
          .apply()
          .then((e) => e.python(false)) as any
    },
    real: () => expression({ json: ['Real', json] }),
    roots: (complex = false) => symapi.expr.roots({ expr: json, complex }),
    simplify: () => expression({ json: ['Simplify', json] }),
    subs: (rawSubstitutions: Record<string, Math>) => {
      const substitutions = mapValues(
        v.parse(v.record(v.string(), Math), rawSubstitutions),
        (v) => v.json,
      )
      // Instructions such as Derivative/Integrate bind their variable:
      // substituting into them directly would turn d/dx x^2 into d/d3 3^2.
      // Defer the substitution to sympy with a Subs node instead.
      if (hasInstructionOp(json)) {
        const keys = Object.keys(substitutions)
        if (keys.length === 0) return expression({ json })
        const values = keys.map((k) => substitutions[k]!)
        return expression({
          json:
            keys.length === 1
              ? ['Subs', json, keys[0]!, values[0]!]
              : ['Subs', json, ['Tuple', ...keys], ['Tuple', ...values]],
        })
      }
      return expression({ json: ce.expr(json, { form: 'raw' }).subs(substitutions).json })
    },
    solve: (x: Math = 'x', complex = false) =>
      set(['Solve', json, v.parse(Math, x).json, complex ? 'ComplexNumbers' : 'RealNumbers']),
    subtract: (other: Math) => expression({ json: ['Subtract', json, v.parse(Math, other).json] }),
    taylor: (x: Math, a: Math, n: number) =>
      expression({
        json: ['Normal', ['Series', json, v.parse(Math, x).json, v.parse(Math, a).json, n]],
      }),
    toString: () => (typeof input === 'string' ? input : stringify(json)),
    toJSON: () => (typeof input === 'string' ? input : { json }),
    unit: (unit: Unit) => quantity({ json }, unit),
  }
}

const Unit = v.pipe(
  v.custom<MathJsonExpression>(() => true),
  v.transform((rawUnit) => {
    const unit =
      typeof rawUnit === 'string' && rawUnit.includes('\\') ? ce.parse(rawUnit).json : rawUnit
    const json = ce.expr(['Quantity', 1, unit]).json
    return Array.isArray(json) && json[0] === 'Quantity' ? (json[2] as MathJsonExpression) : unit
  }),
)
type Unit = v.InferInput<typeof Unit>

const QuantityInput = v.union([
  v.pipe(
    v.tuple([v.literal('Quantity'), Math, Unit]),
    v.transform(([_, magnitude, unit]) => ['Quantity', magnitude.json, unit] as const),
  ),
  v.pipe(
    v.tuple([Math, Unit]),
    v.transform(
      ([magnitude, unit]) =>
        [
          'Quantity',
          typeof magnitude.json === 'number' ? String(magnitude.json) : magnitude.json,
          unit,
        ] as const,
    ),
  ),
  v.pipe(
    v.tuple([v.looseObject({ magnitude: Expression, unit: Unit })]),
    v.transform(([v]) => ['Quantity', v.magnitude.json, v.unit] as const),
  ),
])

const QuantityWithError = v.union([
  v.tuple([QuantityInput, v.number()]),
  v.pipe(
    QuantityInput,
    v.transform((quantity) => [quantity, 0] as const),
  ),
])

export function quantity(...rawQuantity: v.InferInput<typeof QuantityInput>) {
  const result = v.safeParse(QuantityInput, rawQuantity)
  if (!result.success)
    throw new Error(
      `La quantité ${JSON.stringify(rawQuantity)} n'a pas pu être parsée:\n${JSON.stringify(result.issues, null, 2)}`,
    )
  const json = result.output

  function apply(method: string, ...args: MathJsonExpression[]) {
    const json = ce.expr([method, ...args]).evaluate().json
    if (!Array.isArray(json) || json[0] !== 'Quantity' || json.length !== 3)
      throw new Error(
        `Expected a Quantity as result of applying ${method} to ${stringify(args)}, but got ${stringify(json)}`,
      )
    return quantity(json[1], json[2])
  }

  return {
    convert: (unit: Unit) => apply('UnitConvert', json, v.parse(Unit, unit)),
    magnitude: expression({ json: json[1] }),
    subtract: (...rawOther: v.InferInput<typeof QuantityInput>) =>
      apply('Subtract', json, v.parse(QuantityInput, rawOther)),
    unit: json[2],
    json,
    isEqual: async (...rawArgs: v.InferInput<typeof QuantityWithError>) => {
      const [other, error] = v.parse(QuantityWithError, rawArgs)
      try {
        return (
          quantity({ json: json[1] }, json[2])
            .subtract({ json: other[1] }, other[2])
            .convert(other[2])
            .magnitude.abs()
            .N() <= error
        )
      } catch {
        return false
      }
    },
    latex: () => ce.expr(json, { form: 'raw' }).latex,
    N: (precision?: number) => quantity(expression({ json: json[1] }).N(precision), json[2]),
    rawInput: rawQuantity,
    toJSON: () => rawQuantity,
  }
}

export function set(input: Math) {
  const json = v.parse(Math, input).json
  return {
    json,
    intersect: (other: Math) => set(['Intersect', json, v.parse(Math, other).json]),
    isSubset: async (other: Math) =>
      symapi.expr.subset({ expr1: json, expr2: v.parse(Math, other).json }),
    isEqual: async (other: Math) =>
      symapi.expr.setEqual({ expr1: json, expr2: v.parse(Math, other).json }),
  }
}

const Vector = v.array(Math)

export function vector(rawComponents: Math[]) {
  const components = v.parse(Vector, rawComponents)
  return {
    cross: (rawOther: Math[]) => {
      const other = v.parse(Vector, rawOther)
      if (components.length !== 3 || other.length !== 3)
        throw new Error(`Cross product is only defined for 3-dimensional vectors`)
      return vector([
        {
          json: [
            'Subtract',
            ['Multiply', components[1]!.json, other[2]!.json],
            ['Multiply', components[2]!.json, other[1]!.json],
          ],
        },
        {
          json: [
            'Subtract',
            ['Multiply', components[2]!.json, other[0]!.json],
            ['Multiply', components[0]!.json, other[2]!.json],
          ],
        },
        {
          json: [
            'Subtract',
            ['Multiply', components[0]!.json, other[1]!.json],
            ['Multiply', components[1]!.json, other[0]!.json],
          ],
        },
      ])
    },
    dot: (rawOther: Math[]) => {
      const other = v.parse(Vector, rawOther)
      if (components.length !== other.length)
        throw new Error(`Cannot compute the dot product of vectors of different dimensions`)
      return expression({
        json: ['Add', ...components.map((c, i) => ['Multiply', c.json, other[i]!.json] as const)],
      })
    },
    isEqual: async (rawOther: Math[]) => {
      const other = v.parse(Vector, rawOther)
      if (components.length !== other.length) return false
      const results = await mapAsync(range(components.length), async (i) =>
        expression(components[i]!).isEqual(other[i]!),
      )
      return results.every(Boolean)
    },
    latex: async () => {
      const c = await mapAsync(components, (component) =>
        Promise.resolve(expression(component).latex()),
      )
      return `\\begin{bmatrix}${c.join('\\\\')}\\end{bmatrix}`
    },
    norm: () =>
      expression({
        json: ['Sqrt', ['Add', ...components.map((c) => ['Power', c.json, 2] as const)]],
      }),
    simplify: () =>
      vector(
        components.map((c) => ({
          json: ['Simplify', c.json],
        })),
      ),
  }
}

export type Quantity = ReturnType<typeof quantity>

export function expr(input: undefined, type?: undefined): undefined
export function expr(input: Math, type?: undefined): Expression<'output'>
export function expr(input: Math, type: 'set'): ReturnType<typeof set>
export function expr(input: Math[], type: 'vector'): ReturnType<typeof vector>
export function expr(input: Math, type: string): Quantity
export function expr(input?: Math | Math[], type?: string) {
  if (input === undefined) return undefined
  if (type === undefined) return expression(input as Math)
  if (type === 'vector') return vector(input as Math[])
  if (type === 'set') return set(input as Math)
  return quantity(input as Math, type)
}
