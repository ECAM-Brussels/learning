import { expr } from './expr'
import type { Expr } from './expression'
import { brand } from './input'
import type { Quantity } from './quantity'
import type { Vector } from './vector'

type Comparable = { isEqual: (...args: never[]) => unknown }

/** What an operator computes on, by what its table calls it. */
type Kind<T> = 0 extends 1 & T
  ? 'number'
  : T extends number
    ? 'number'
    : T extends string
      ? 'text'
      : T extends boolean
        ? 'boolean'
        : T extends null | undefined
          ? 'nothing'
          : T extends Expr
            ? 'expr'
            : T extends Vector
              ? 'vector'
              : T extends Quantity
                ? 'quantity'
                : 'other'
type Kinds<A, B> = `${Kind<A>} ${Kind<B>}`

type Sums = {
  'number number': number
  'text text': string
  'text number': string
  'number text': string
} & Differences
type Differences = {
  'number number': number
  'expr expr': Expr
  'expr number': Expr
  'number expr': Expr
  'vector vector': Vector
  'quantity quantity': Quantity
}
type Products = Quotients & {
  'number vector': Vector
  'expr vector': Vector
  'number quantity': Quantity
  'expr quantity': Quantity
}
type Quotients = Powers & {
  'vector number': Vector
  'vector expr': Vector
  'quantity quantity': Quantity
}
type Powers = {
  'number number': number
  'expr expr': Expr
  'expr number': Expr
  'number expr': Expr
  'quantity number': Quantity
  'quantity expr': Quantity
}

type Missing = 'One of the two may be missing (undefined): make sure that it exists first'
/** The second operand, or, when the table has no such pair, what to write instead, as TypeScript's error. */
type Operand<Table, A, B, Refusal> = [Kinds<A, B>] extends [keyof Table]
  ? B
  : 'nothing' extends Kind<A> | Kind<B>
    ? Missing
    : Refusal
type Result<Table, A, B> =
  Kinds<A, B> extends infer K ? (K extends keyof Table ? Table[K] : never) : never

const isExpr = (value: unknown): value is Expr =>
  typeof value === 'object' && value !== null && brand in value
const isScalar = (value: unknown): value is Expr | number =>
  typeof value === 'number' || isExpr(value)
const isVector = (value: unknown): value is Vector =>
  typeof value === 'object' && value !== null && 'components' in value && 'cross' in value
const isQuantity = (value: unknown): value is Quantity =>
  typeof value === 'object' && value !== null && 'magnitude' in value && 'unit' in value
const isComparable = (value: unknown): value is { isEqual: (other: unknown) => unknown } =>
  typeof value === 'object' && value !== null && 'isEqual' in value

const refusals = {
  add: '`+` adds two numbers, two expressions, two vectors or two quantities',
  subtract: '`-` subtracts two numbers, two expressions, two vectors or two quantities',
  multiply:
    '`*` multiplies by a number or an expression: for two vectors, write `u @ v` or `u.cross(v)`',
  divide: '`/` divides by a number or an expression, or a quantity by another',
  power: '`**` raises a number, an expression or a quantity to a power',
  dot: '`@` is the dot product of two vectors',
  equals: '`==` compares two values of the same kind: for a tolerance, write `a.isEqual(b, …)`',
} as const
type Refusals = typeof refusals

const refuse = (operation: keyof Refusals): never => {
  throw new Error(refusals[operation])
}

/**
 * The sum of two numbers, expressions, vectors or quantities, `a + b` in a `.step` file.
 * Texts are joined, as in JavaScript.
 */
function add<A, B>(a: A, b: Operand<Sums, A, B, Refusals['add']>): Result<Sums, A, B>
function add(a: unknown, b: unknown): unknown {
  if (typeof a === 'string' || typeof b === 'string') return `${a as string}${b as string}`
  if (typeof a === 'number' && typeof b === 'number') return a + b
  if (isScalar(a) && isScalar(b)) return expr(a).add(b)
  if (isVector(a) && isVector(b)) return a.add(b)
  if (isQuantity(a) && isQuantity(b)) return a.add(b)
  return refuse('add')
}

/** The difference of two numbers, expressions, vectors or quantities, `a - b` in a `.step` file. */
function subtract<A, B>(
  a: A,
  b: Operand<Differences, A, B, Refusals['subtract']>,
): Result<Differences, A, B>
function subtract(a: unknown, b: unknown): unknown {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  if (isScalar(a) && isScalar(b)) return expr(a).subtract(b)
  if (isVector(a) && isVector(b)) return a.subtract(b)
  if (isQuantity(a) && isQuantity(b)) return a.subtract(b)
  return refuse('subtract')
}

/**
 * The product of two numbers, expressions or quantities, or of a vector and a number or an expression,
 * `a * b` in a `.step` file.
 * Two vectors have none: `u @ v` is their dot product, and `u.cross(v)` their cross product.
 */
function multiply<A, B>(
  a: A,
  b: Operand<Products, A, B, Refusals['multiply']>,
): Result<Products, A, B>
function multiply(a: unknown, b: unknown): unknown {
  if (typeof a === 'number' && typeof b === 'number') return a * b
  if (isScalar(a) && isScalar(b)) return expr(a).multiply(b)
  if (isVector(a) && isScalar(b)) return a.scale(b)
  if (isScalar(a) && isVector(b)) return b.scale(a)
  if (isQuantity(a) && (isQuantity(b) || isScalar(b))) return a.multiply(b)
  if (isScalar(a) && isQuantity(b)) return b.multiply(a)
  return refuse('multiply')
}

/** The quotient of two numbers, expressions or quantities, or of a vector by a number, `a / b` in a `.step` file. */
function divide<A, B>(
  a: A,
  b: Operand<Quotients, A, B, Refusals['divide']>,
): Result<Quotients, A, B>
function divide(a: unknown, b: unknown): unknown {
  if (typeof a === 'number' && typeof b === 'number') return a / b
  if (isScalar(a) && isScalar(b)) return expr(a).divide(b)
  if (isVector(a) && isScalar(b)) return a.scale(expr(1).divide(b))
  if (isQuantity(a) && (isQuantity(b) || isScalar(b))) return a.divide(b)
  return refuse('divide')
}

/** A number, an expression or a quantity to a power, `a ** 2` in a `.step` file. */
function power<A, B>(a: A, exponent: Operand<Powers, A, B, Refusals['power']>): Result<Powers, A, B>
function power(a: unknown, exponent: unknown): unknown {
  if (typeof a === 'number' && typeof exponent === 'number') return a ** exponent
  if (isScalar(a) && isScalar(exponent)) return expr(a).pow(exponent)
  if (isQuantity(a) && isScalar(exponent)) return a.pow(exponent)
  return refuse('power')
}

/** The opposite of a number, an expression, a vector or a quantity, `-a` in a `.step` file. */
function negate<A extends number | Expr | Vector | Quantity>(a: A): Result<Products, number, A>
function negate(a: number | Expr | Vector | Quantity) {
  if (typeof a === 'number') return -a
  if (isVector(a)) return a.scale(-1)
  return isQuantity(a) ? a.multiply(-1) : a.negate()
}

/** The dot product of two vectors, `u @ v` in a `.step` file, as in Python. */
function dot<A, B>(u: A, v: Operand<{ 'vector vector': Expr }, A, B, Refusals['dot']>): Expr
function dot(u: unknown, v: unknown) {
  return isVector(u) && isVector(v) ? u.dot(v) : refuse('dot')
}

/** What `a.isEqual(b)` gives, or `never` when it doesn't take `b`: a vector or a quantity is no expression. */
type Compared<A, B> = A extends Comparable
  ? [B] extends [Parameters<A['isEqual']>[0]]
    ? 'expr' extends Kind<A>
      ? Kind<B> extends 'vector' | 'quantity'
        ? never
        : ReturnType<A['isEqual']>
      : ReturnType<A['isEqual']>
    : never
  : never
type Plain = string | number | boolean | null | undefined
type Equality<A, B> = [A] extends [Plain]
  ? [B] extends [Plain]
    ? boolean
    : Compared<B, A>
  : [Compared<A, B>] extends [never]
    ? Compared<B, A>
    : Compared<A, B>
type Compares<A, B> = [Equality<A, B>] extends [never]
  ? Refusals['equals']
  : [Equality<A, B>] extends [boolean]
    ? B
    : 'nothing' extends Kind<A> | Kind<B>
      ? Missing
      : B

/**
 * Whether two values are the same, `a == b` in a `.step` file:
 * expressions however each is written, vectors, quantities in any unit, or formulas, as their `isEqual` says,
 * and numbers and texts as `===` does.
 * For a tolerance, write `a.isEqual(b, …)`.
 */
function equals<A, B>(a: A, b: Compares<A, B>): Equality<A, B>
function equals(a: unknown, b: unknown): unknown {
  if (isComparable(a)) return a.isEqual(b)
  return isComparable(b) ? b.isEqual(a) : a === b
}

/** Whether two values differ, `a != b` in a `.step` file: the contrary of `==`. */
function differs<A, B>(
  a: A,
  b: Compares<A, B>,
): Equality<A, B> extends boolean ? boolean : Promise<boolean>
function differs(a: unknown, b: unknown): unknown {
  const same = (equals as (a: unknown, b: unknown) => unknown)(a, b)
  return typeof same === 'object' && same !== null && 'then' in same
    ? (same as Promise<boolean | undefined>).then((result) => !result)
    : !same
}

/** What the operators of a `.step` file's code stand for: `a + b` compiles to `operators.add(a, b)`. */
export const operators = { add, subtract, multiply, divide, power, negate, dot, equals, differs }
