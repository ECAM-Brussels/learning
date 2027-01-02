import { type MathJsonExpression } from '@cortex-js/compute-engine'
import stringify from 'safe-stable-stringify'
import * as v from 'valibot'
import { brand, ce, type ExprInput, MathInput } from '../input'
import { isMathJsonFunction } from '../mathjson'
import { type Line, writtenLatex } from '../written'
import { buildAlgebra } from './algebra'
import { buildArithmetic } from './arithmetic'
import { buildCalculus } from './calculus'
import { buildComparison } from './comparison'
import { buildDimension } from './dimension'
import { buildDisplay } from './display'
import { buildForm } from './form'
import { buildParts } from './parts'

export const undecided = <T>(result: Promise<T | null>) => result.then((r) => r ?? undefined)

/** Operations Compute Engine leaves to SymAPI, which carries them out. */
const instructionOps = new Set([
  'Simplify',
  'Expand',
  'Factor',
  'Derivative',
  'Integrate',
  'Subs',
  'Limit',
  'Solve',
])

export function hasInstructionOp(value: MathJsonExpression): boolean {
  if (!isMathJsonFunction(value)) return false
  const [head, ...tail] = value
  // `f'(x)`, which Compute Engine reads as `Derivative` applied to x, is written so: nothing is to be computed.
  if (head === 'Apply' && isMathJsonFunction(tail[0]) && tail[0][0] === 'Derivative')
    return tail.slice(1).some(hasInstructionOp)
  if (typeof head === 'string' && instructionOps.has(head)) return true
  return tail.some(hasInstructionOp)
}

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
export const lineNode = ({ json, latex }: Line) => build({ rawInput: json, json }, () => latex)

export function build(input: v.InferOutput<typeof MathInput>, display?: () => string): Expr {
  return buildExpression(input, display)
}

/** What an expression's operations read of it. */
export type Context = ReturnType<typeof createContext>

function createContext(
  { rawInput, json }: v.InferOutput<typeof MathInput>,
  display?: () => string,
) {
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

  return { json, rawInput, display, evaluateLocally, written, variable }
}

function buildExpression(
  { rawInput, json }: v.InferOutput<typeof MathInput>,
  display?: () => string,
) {
  const context = createContext({ rawInput, json }, display)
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
    ...buildArithmetic(context),
    ...buildParts(context),
    ...buildAlgebra(context),
    ...buildCalculus(context),
    ...buildComparison(context),
    ...buildForm(context),
    ...buildDimension(context),
    ...buildDisplay(context),
  }
}
