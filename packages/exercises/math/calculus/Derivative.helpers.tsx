import {
  type DerivativeMistake,
  type DerivativeMistakeCode,
  diagnoseDerivative,
  expr,
  type Expression,
  findDerivativeRule,
  listDerivativeMistakes,
  tex,
  withVariable,
} from '@learning/core'
import { type Notation, notation as notationSchema } from './DerivativeRules'

/** A subexpression of the function, as written, in MathJSON. */
export type Json = DerivativeMistake['at']

export type Data = { f: Expression<'output'>; notation: Notation; variable: string }

export type Inputs = { attempt: Expression<'output'> }

/** A subexpression of the function, as written. */
export const Part = (props: { json: Json }) => <>{tex`${expr({ json: props.json }).asWritten()}`}</>

/** The mistakes an answer `attempt` for the derivative of `f` comes from, diagnosed once per answer. */
const diagnoses = new WeakMap<Expression<'output'>, DerivativeMistake[]>()

const diagnose = (f: Expression<'output'>, attempt: Expression<'output'>, x: string) => {
  if (!diagnoses.has(attempt)) diagnoses.set(attempt, diagnoseDerivative(f, attempt, x))
  return diagnoses.get(attempt)!
}

/** The frequent mistake `code`: whether differentiating the function allows it, and whether the answer comes from it. */
export const comesFrom = (code: DerivativeMistakeCode) => ({
  name: code,
  possible: ({ f, variable }: Data) =>
    listDerivativeMistakes(f, variable).some((m) => m.code === code),
  when: ({ f, variable, attempt }: Data & Inputs) =>
    diagnose(f, attempt, variable).some((m) => m.code === code),
})

/**
 * Where each mistake is made: at its place in the answer when the answer comes from it,
 * else at the first place differentiating the function allows it, else the whole function.
 */
export function locateMistakes({ f, variable, attempt }: Data & Inputs) {
  const found = diagnose(f, attempt, variable)
  const possible = listDerivativeMistakes(f, variable)
  return (code: DerivativeMistakeCode) =>
    (found.find((m) => m.code === code) ?? possible.find((m) => m.code === code))?.at ?? f.json
}

/** What `breakDown` reads: the part of the function to differentiate, `target`, and the step's data. */
export type BreakDownScope = Data & { target: Json }

/** The parts of `target` its rule needs differentiated first, the variable itself left out. */
export const listParts = ({ target, variable }: BreakDownScope) =>
  findDerivativeRule({ json: target }, variable).parts.filter((part) => part !== variable)

/** Whether a rule at the top of `target` is asked in one step, its rule written out with a box for each derivative. */
export function isRule(scope: BreakDownScope, rule: 'chain' | 'product' | 'quotient') {
  const found = findDerivativeRule({ json: scope.target }, scope.variable)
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
