/**
 * Calculations written out for a student to follow:
 * the LaTeX of an expression as it is written, and the steps of its arithmetic.
 * Compute Engine's own LaTeX of an unevaluated product loses its operator,
 * `2 \cdot (-1)` coming out as `2-1` and `2 \cdot \frac{1}{2}` as `\frac{2}{2}`.
 */
import type { ComputeEngine, MathJsonExpression } from '@cortex-js/compute-engine'
import { isMathJsonFunction } from './mathjson'

type Json = MathJsonExpression

const products = ['Multiply', 'InvisibleOperator']
const sums = ['Add', 'Subtract']

/** The expression without the parentheses it was written with: `written` puts back those it needs. */
function bare(json: Json): Json {
  return isMathJsonFunction(json, 1, ['Delimiter']) ? bare(json[1]) : json
}

const head = (json: Json) => (isMathJsonFunction(json) ? json[0] : undefined)

/** Whether the expression is written with a leading minus sign, as `-3` or `-x`. */
function negative(json: Json): boolean {
  const e = bare(json)
  if (typeof e === 'number') return e < 0
  if (head(e) === 'Negate') return true
  if (isMathJsonFunction(e) && ['Rational', 'Divide', ...products].includes(e[0]))
    return e[1] !== undefined && negative(e[1])
  return false
}

/**
 * The LaTeX of an expression as it is written, its operations left undone,
 * with the signs and parentheses that keep a calculation unambiguous:
 * `2 \cdot (-1) + 3`, `2 \cdot \frac{1}{2}`, `(-2)^2`, `3 - (-3)`, but `2x` and `2(x + 1)`.
 * What isn't arithmetic is written by Compute Engine.
 */
export function writtenLatex(json: Json, ce: ComputeEngine): string {
  const write = (e: Json) => writtenLatex(e, ce)
  const wrapped = (e: Json) => `\\left(${write(e)}\\right)`
  const e = bare(json)
  if (typeof e === 'number') return String(e)
  if (!isMathJsonFunction(e)) return ce.expr(e, { form: 'raw' }).latex
  const [op, ...args] = e as [string, ...Json[]]
  switch (op) {
    case 'Add':
      return args
        .map((term, i) => (i === 0 ? write(term) : negative(term) ? wrapped(term) : write(term)))
        .join(' + ')
    case 'Subtract': {
      const [a, b] = args as [Json, Json]
      const parens = negative(b) || sums.includes(head(bare(b)) ?? '')
      return `${write(a)} - ${parens ? wrapped(b) : write(b)}`
    }
    case 'Negate': {
      const x = args[0]!
      const parens = negative(x) || sums.includes(head(bare(x)) ?? '')
      return `-${parens ? wrapped(x) : write(x)}`
    }
    case 'Multiply':
    case 'InvisibleOperator':
      return args
        .map((factor, i) => {
          const sum = sums.includes(head(bare(factor)) ?? '')
          const signed = i > 0 && !sum && negative(factor)
          const text = sum || signed ? wrapped(factor) : write(factor)
          if (i === 0) return text
          // After a factor, a number or a fraction reads as part of it, 32 or 2\frac{1}{2},
          // and (-1) as a subtraction once its parentheses are forgotten.
          return signed || /^(\d|\.|\\frac)/.test(text) ? ` \\cdot ${text}` : text
        })
        .join('')
    case 'Divide':
    case 'Rational': {
      const [p, q] = args.map(bare) as [Json, Json]
      // The sign before the bar, as it is written by hand: -\frac{1}{2} rather than \frac{-1}{2}.
      if (typeof p === 'number' && p < 0) return `-\\frac{${-p}}{${write(q)}}`
      return `\\frac{${write(p)}}{${write(q)}}`
    }
    case 'Power': {
      const [base, exponent] = args as [Json, Json]
      const plain =
        typeof bare(base) === 'string' || (typeof bare(base) === 'number' && !negative(base))
      const power = write(exponent)
      return `${plain ? write(base) : wrapped(base)}^${power.length === 1 ? power : `{${power}}`}`
    }
    case 'Sqrt':
      return `\\sqrt{${write(args[0]!)}}`
    default:
      return ce.expr(e, { form: 'raw' }).latex
  }
}

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b))

/**
 * Whether the expression is a number as it is written, which a step has nothing to compute in:
 * `3`, `-3`, or a fraction of integers in lowest terms, `\frac{1}{2}` or `-\frac{1}{2}`, but not `\frac{4}{2}`.
 */
function isNumber(json: Json): boolean {
  const e = bare(json)
  if (typeof e === 'number') return true
  if (isMathJsonFunction(e, 1, ['Negate'])) {
    const x = bare(e[1])
    return (
      (typeof x === 'number' && x >= 0) ||
      (isMathJsonFunction(x) && head(x) !== 'Negate' && isNumber(x))
    )
  }
  if (!isMathJsonFunction(e, 2, ['Rational', 'Divide'])) return false
  const [p, q] = [bare(e[1]), bare(e[2])]
  return (
    typeof p === 'number' &&
    typeof q === 'number' &&
    Number.isInteger(p) &&
    Number.isInteger(q) &&
    q > 1 &&
    gcd(p, q) === 1
  )
}

const arithmetic = ['Add', 'Subtract', 'Negate', ...products, 'Divide', 'Power', 'Sqrt']

/**
 * The expression with each of its innermost operations carried out, those whose operands are all numbers:
 * `2 \cdot (-1) + 3` becomes `-2 + 3`, and `\frac{4}{2} + 1` becomes `2 + 1`.
 */
function step(json: Json, ce: ComputeEngine): Json {
  const e = bare(json)
  if (!isMathJsonFunction(e)) return e
  const [op, ...args] = e as [string, ...Json[]]
  if (isNumber(e)) return e
  if (arithmetic.includes(op) && args.every(isNumber)) {
    return ce.expr([products.includes(op) ? 'Multiply' : op, ...args.map(bare)]).evaluate().json
  }
  return [op, ...args.map((a) => step(a, ce))] as Json
}

/**
 * The lines of a calculation, from the expression as written to its value,
 * each with its innermost operations carried out:
 * `2 \cdot (-1) + 3`, `-2 + 3`, `1`.
 * Symbols are left as they are, and what can't be computed exactly stays as it is.
 */
export function calculationSteps(json: Json, ce: ComputeEngine): Json[] {
  const lines = [json]
  // A line that reads as the previous one, such as an exact √2 left as it is, ends the calculation.
  for (let i = 0; i < 20; i++) {
    const next = step(lines.at(-1)!, ce)
    if (writtenLatex(next, ce) === writtenLatex(lines.at(-1)!, ce)) break
    lines.push(next)
  }
  return lines
}
