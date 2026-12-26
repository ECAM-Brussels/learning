import {
  type DerivativeMistake,
  type DerivativeMistakeCode,
  diagnoseDerivative,
  expr,
  type Expression,
  findDerivativeRule,
  listDerivativeMistakes,
  withVariable,
} from '@learning/core'
import { type Notation, notation as notationSchema } from './DerivativeRules'

/** A subexpression of the function, as written, in MathJSON. */
export type Json = DerivativeMistake['at']

export type Data = { f: Expression<'output'>; notation: Notation; variable: string }

export type Inputs = { attempt: Expression<'output'> }

/** A part of the function, or the variable, as a formula to compute with. */
export const formula = (json: Json) => expr({ json })

/** A part of the function as the student sees it written, for a sentence. */
export const written = (part: Json) => expr({ json: part }).asWritten()

/** The whole function, as a part of itself. */
export const whole = (f: Expression<'output'>) => f.json

/** The mistakes an answer `attempt` for the derivative of `f` comes from, diagnosed once per answer. */
const diagnoses = new WeakMap<Expression<'output'>, DerivativeMistake[]>()

const diagnose = (f: Expression<'output'>, attempt: Expression<'output'>, x: string) => {
  if (!diagnoses.has(attempt)) diagnoses.set(attempt, diagnoseDerivative(f, attempt, x))
  return diagnoses.get(attempt)!
}

/**
 * Where the mistake `code` is made: at its place in the answer when the answer comes from it,
 * else at the first place differentiating the function allows it, else the whole function.
 */
function locateMistake({ f, variable, attempt }: Data & Inputs, code: DerivativeMistakeCode) {
  const found = diagnose(f, attempt, variable).find((m) => m.code === code)
  return (found ?? listDerivativeMistakes(f, variable).find((m) => m.code === code))?.at ?? f.json
}

/**
 * The frequent mistake `code`, as the diagnosis of the answer finds it, for `mistake code from diagnosis`:
 * it can happen where differentiating the function allows it, and the answer comes from it when the diagnosis finds it there.
 * Its texts and its scaffold read where it is, `part`.
 */
export const diagnosis = (code: DerivativeMistakeCode) => ({
  name: code,
  possible: ({ f, variable }: Data) =>
    listDerivativeMistakes(f, variable).some((m) => m.code === code),
  when: ({ f, variable, attempt }: Data & Inputs) =>
    diagnose(f, attempt, variable).some((m) => m.code === code),
  /** Where the mistake is, `part`, which its texts and its scaffold read. */
  values: (scope: Data & Inputs) => ({ part: locateMistake(scope, code) }),
})

/** What `breakDown` reads: the part of the function to differentiate, `part`, and the step's data. */
export type BreakDownScope = Data & { part: Json }

/** The parts of `part` its rule needs differentiated first, the variable itself left out. */
export const listParts = (part: Json, variable: string) =>
  findDerivativeRule({ json: part }, variable).parts.filter((inner) => inner !== variable)

/** How many parts `part`'s rule needs differentiated first. */
export const countParts = (part: Json, variable: string) => listParts(part, variable).length

/** The rule at the top of `part`: `sum`, `product`, `chain`, `table`… */
export const findRule = (part: Json, variable: string) =>
  findDerivativeRule({ json: part }, variable).rule

/** Whether `part` is only a part of the function, not all of it. */
export const isOnlyAPart = (part: Json, f: Expression<'output'>) =>
  JSON.stringify(part) !== JSON.stringify(f.json)

/** Whether a rule at the top of `part` is asked in one step, its rule written out with a box for each derivative. */
export function isRule(part: Json, variable: string, rule: 'chain' | 'product' | 'quotient') {
  const found = findDerivativeRule({ json: part }, variable)
  if (rule === 'chain') return found.rule === 'chain' && found.outer !== undefined
  if (rule === 'quotient') return found.rule === 'quotient' && found.parts.length === 2
  return found.rule === rule
}

/** The data of `Derivative`: the function, its variable filled in once, and how the derivative is written. */
export const DerivativeData = withVariable(
  {
    /** The function to differentiate, in LaTeX, such as `'x^3 - 2x'`. */
    f: 'expr',
    notation: notationSchema,
  },
  'f',
)
