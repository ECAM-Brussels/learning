import {
  type AntiderivativeMistake,
  type AntiderivativeMistakeCode,
  diagnoseAntiderivative,
  type Expression,
  findDerivativeRule,
  findLinearInside,
  integrateByTable,
  listAntiderivativeMistakes,
  expr as parse,
  withVariable,
} from '@learning/core'
import { allKeyed } from 'es-toolkit'
import * as v from 'valibot'

// `parse`, since `expr` is the function to integrate in the steps.
export type Json = AntiderivativeMistake['at']

export type Data = { expr: Expression<'output'>; variable: string }

export type Inputs = { attempt: Expression<'output'> }

/** A part of the function, or the variable, as a formula to compute with. */
export const formula = (json: Json) => parse({ json })

/** A part of the function as the student sees it written, for a sentence. */
export const written = (part: Json) => parse({ json: part }).asWritten()

/** The constant factor by which the derivative of the answer differs from the function, if that is its mistake. */
export const findWrongFactor = (
  f: Expression<'output'>,
  attempt: Expression<'output'>,
  variable: string,
) => diagnose(f, attempt, variable).find((m) => m.code === 'coefficient')?.factor ?? ''

/** Whether `attempt` holds a constant of integration, such as `+ C`: a symbol left once the antiderivative in `x` is taken away. */
export const hasConstant = (f: Expression<'output'>, attempt: Expression<'output'>, x: string) =>
  attempt
    .subtract(f.integrate(x))
    .simplify()
    .apply()
    .then((e) => e.hasSymbol())

/** The mistakes an antiderivative `attempt` of `f` comes from, diagnosed once per answer. */
const diagnoses = new WeakMap<Expression<'output'>, AntiderivativeMistake[]>()

const diagnose = (f: Expression<'output'>, attempt: Expression<'output'>, x: string) => {
  if (!diagnoses.has(attempt)) diagnoses.set(attempt, diagnoseAntiderivative(f, attempt, x))
  return diagnoses.get(attempt)!
}

/**
 * Where the mistake `code` is made: at its place in the answer when the answer comes from it,
 * else at the first place integrating the function allows it, else the whole function.
 */
function locateMistake(
  { expr: f, variable, attempt }: Data & Inputs,
  code: AntiderivativeMistakeCode,
) {
  const found = diagnose(f, attempt, variable).find((m) => m.code === code)
  return (
    (found ?? listAntiderivativeMistakes(f, variable).find((m) => m.code === code))?.at ?? f.json
  )
}

/**
 * The frequent mistake `code`, as the diagnosis of the answer finds it, for `mistake code from diagnosis`:
 * it can happen where integrating the function allows it, and the answer comes from it when the diagnosis finds it there.
 * Its texts and its scaffold read where it is, `part`.
 */
export const diagnosis = (code: AntiderivativeMistakeCode) => ({
  name: code,
  possible: ({ expr: f, variable }: Data) =>
    code === 'coefficient' || listAntiderivativeMistakes(f, variable).some((m) => m.code === code),
  when: ({ expr: f, variable, attempt }: Data & Inputs) =>
    diagnose(f, attempt, variable).some((m) => m.code === code),
  /** Where the mistake is, `part`, which its texts and its scaffold read. */
  values: (scope: Data & Inputs) => ({ part: locateMistake(scope, code) }),
})

/** The inside `ax + b` of the place where the answer integrated a linear inside wrong, if any. */
export function findWrongInside(
  f: Expression<'output'>,
  attempt: Expression<'output'>,
  variable: string,
) {
  const found = diagnose(f, attempt, variable).find(
    (m) => m.code === 'inner-not-divided' || m.code === 'inner-multiplied',
  )
  return found && findLinearInside({ json: found.at }, variable) ? found.at : null
}

/** The terms of a sum that the table integrates, one by one; null for any other function. */
export function listTerms(f: Expression<'output'>, variable: string) {
  const found = findDerivativeRule(f, variable)
  return found.rule === 'sum' &&
    found.parts.length > 1 &&
    integrateByTable(f, variable) !== undefined
    ? found.parts
    : null
}

/** The data of `Antiderivative`: the function, and its variable filled in once. */
export const AntiderivativeData = withVariable(
  {
    /** The function to integrate, in LaTeX. */
    expr: 'expr',
  },
  'expr',
)

/** The data of `LinearInside`: a function of the table at a linear inside, and its variable. */
export const LinearInsideData = v.pipe(
  withVariable(
    {
      /** The function to integrate, such as `'\\cos(3x)'` or `'e^{2x+1}'`. */
      f: 'expr',
    },
    'f',
  ),
  v.check(
    ({ f, variable }) => findLinearInside(f, variable) !== undefined,
    'LinearInside needs a function of the table at an inside ax + b, such as \\cos(3x)',
  ),
)

/** The inside `ax + b` of `f`, a function of the table at a linear inside. */
export const findInside = (f: Expression<'output'>, x: string) =>
  parse({ json: findLinearInside(f, x)!.inside })

/** The slope `a` of the inside `ax + b` of `f`. */
export const findSlope = (f: Expression<'output'>, x: string) =>
  parse({ json: findLinearInside(f, x)!.slope })

/**
 * Whether the two boxes of `LinearInside` make an antiderivative:
 * one holds the factor, `factorBox`, and the other a function whose derivative in `variable` is `derivative`,
 * the function times the slope of its inside.
 */
export const checkBoxes = (
  factorBox: 'factor' | 'primitive' | undefined,
  {
    attemptFactor,
    attemptPrimitive,
  }: { attemptFactor: Expression<'output'>; attemptPrimitive: Expression<'output'> },
  derivative: Expression<'output'>,
  variable: string,
) => {
  if (!factorBox) return false
  const primitive = factorBox === 'factor' ? attemptPrimitive : attemptFactor
  return primitive.diff(variable).isEqual(derivative)
}

/** The outside of `f`, a function of `x`, when it is a composition: `\\cos x` for `\\cos(3x)`. */
export function findOuter(f: Expression<'output'>, x: string) {
  const { outer } = findDerivativeRule(f, x)
  return outer === undefined ? undefined : parse({ json: outer })
}

/** Which box holds the factor `1/a`: `factor`, as asked, `primitive`, the two swapped, or neither. */
export async function findFactorBox(
  slope: Expression<'output'>,
  inputs: { attemptFactor: Expression<'output'>; attemptPrimitive: Expression<'output'> },
) {
  const inverse = parse(1).divide(slope)
  const { factor, primitive } = await allKeyed({
    factor: inputs.attemptFactor.isEqual(inverse),
    primitive: inputs.attemptPrimitive.isEqual(inverse),
  })
  if (factor) return 'factor'
  return primitive ? 'primitive' : undefined
}

/** The value of an antiderivative of `f` at `at`, with the constant sympy chooses. */
export const evaluatePrimitive = (f: Expression<'output'>, x: string, at: Expression<'output'>) =>
  parse({ json: ['Subs', ['Integrate', f.json, x], x, at.json] })

/** The data of `Integrate`: the function, its bounds, and its variable filled in once. */
export const IntegrateData = withVariable(
  {
    /** The function to integrate, in LaTeX. */
    expr: 'expr',
    /** The lower bound, in LaTeX. */
    low: 'expr',
    /** The upper bound, in LaTeX. */
    high: 'expr',
  },
  'expr',
)
