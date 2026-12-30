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
  /** A product; `signedFirst` writes a negative first factor in parentheses, as after a plus sign. */
  const product = (factors: Json[], signedFirst = false) =>
    factors
      .map((factor, i) => {
        const sum = sums.includes(head(bare(factor)) ?? '')
        const signed = (i > 0 || signedFirst) && !sum && negative(factor)
        const text = sum || signed ? wrapped(factor) : write(factor)
        if (i === 0) return text
        // After a factor, a number or a fraction reads as part of it, 32 or 2\frac{1}{2},
        // and (-1) as a subtraction once its parentheses are forgotten.
        return signed || /^(\d|\.|\\frac)/.test(text) ? ` \\cdot ${text}` : text
      })
      .join('')
  const e = bare(json)
  if (typeof e === 'number') return String(e)
  if (!isMathJsonFunction(e)) return ce.expr(e, { form: 'raw' }).latex
  const [op, ...args] = e as [string, ...Json[]]
  switch (op) {
    case 'Add':
      return args
        .map((term, i) => {
          if (i === 0 || !negative(term)) return write(term)
          // A product keeps its sign on its first factor, as it is written by hand: + (-1) \cdot 4.
          const t = bare(term)
          if (isMathJsonFunction(t) && products.includes(t[0])) return product(t.slice(1), true)
          return wrapped(term)
        })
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
      return product(args)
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

/**
 * The coefficients of a combination written as by hand once numbers are put in, `x - 3y`,
 * not `1x + (-3)y`: a number before letters is a coefficient, 1 is left out, and its sign
 * joins the operation before it. A product of numbers, `2 \cdot (-1)`, is left as it is.
 */
export function writeCoefficients(json: Json): Json {
  const e = bare(json)
  if (!isMathJsonFunction(e)) return e
  const [op, ...args] = e as [string, ...Json[]]
  const inner = args.map(writeCoefficients)
  if (products.includes(op)) {
    const [first, ...rest] = inner
    if (first === undefined || !isNumber(first) || rest.length === 0 || rest.some(isNumber))
      return [op, ...inner]
    const magnitude = negative(first) ? (bare(first) as [string, Json])[1] : first
    const letters: Json = rest.length === 1 ? rest[0]! : [op, ...rest]
    const term: Json = bare(magnitude) === 1 ? letters : [op, magnitude, ...rest]
    return negative(first) ? ['Negate', term] : term
  }
  // A coefficient's sign joins the operation before it: x + (-3y) is x - 3y, and x - (-3y) is x + 3y.
  const signed = (term: Json) => isMathJsonFunction(term, 1, ['Negate']) && !isNumber(term)
  if (op === 'Add')
    return inner
      .slice(1)
      .reduce<Json>(
        (sum, term) =>
          signed(term) ? ['Subtract', sum, (term as [string, Json])[1]] : ['Add', sum, term],
        inner[0]!,
      )
  if (op === 'Subtract' && signed(inner[1]!))
    return ['Add', inner[0]!, (inner[1] as [string, Json])[1]]
  return [op, ...inner]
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

/** A line of a calculation: its MathJSON, and its LaTeX as the student should read it. */
export type Line = { json: Json; latex: string }

/**
 * The lines of a calculation, from the expression as written to its value,
 * each with its innermost operations carried out:
 * `2 \cdot (-1) + 3`, `-2 + 3`, `1`.
 * What can't be computed exactly stays as it is, and with symbols left, the terms are expanded and collected last.
 */
export function calculationSteps(json: Json, ce: ComputeEngine): Line[] {
  const lines = [{ json, latex: writtenLatex(json, ce) }]
  // A line that reads as the previous one, such as an exact √2 left as it is, ends the calculation.
  for (let i = 0; i < 20; i++) {
    const next = step(lines.at(-1)!.json, ce)
    const latex = writtenLatex(next, ce)
    if (latex === lines.at(-1)!.latex) break
    lines.push({ json: next, latex })
  }
  // With symbols left, the terms are expanded and collected last: 4 - 2(a + 1) + a, 4 - 2a - 2 + a, 2 - a.
  for (const line of expansionSteps(lines.at(-1)!.json, ce).slice(1)) {
    if (line.latex !== lines.at(-1)!.latex) lines.push(line)
  }
  return lines
}

/** A term of a sum, its sign apart: `-2x` is `{ negative: true, abs: 2x }`. */
type Term = { negative: boolean; abs: Json }

/** The expression without its leading minus sign: `2x` for `-2x`, `x` for `-x`. */
function absolute(json: Json): Json {
  const e = bare(json)
  if (typeof e === 'number') return -e
  if (!isMathJsonFunction(e)) return e
  const [op, first, ...rest] = e as [string, Json, ...Json[]]
  if (op === 'Negate') return first
  if (op === 'Rational' || op === 'Divide') return [op, absolute(first), ...rest] as Json
  if (products.includes(op)) {
    const positive = absolute(first)
    if (positive === 1) return rest.length === 1 ? rest[0]! : ([op, ...rest] as Json)
    return [op, positive, ...rest] as Json
  }
  return e
}

/** The terms of a sum as it is written, with their signs: `x^2 - 3x + 2` is `x^2`, `-3x` and `2`. */
function readTerms(json: Json): Term[] {
  const e = bare(json)
  const flip = (terms: Term[]) => terms.map((t) => ({ ...t, negative: !t.negative }))
  if (isMathJsonFunction(e) && e[0] === 'Add') return e.slice(1).flatMap((a) => readTerms(a))
  if (isMathJsonFunction(e, 2, ['Subtract'])) return [...readTerms(e[1]), ...flip(readTerms(e[2]))]
  if (isMathJsonFunction(e, 1, ['Negate']) && sums.includes(head(bare(e[1])) ?? ''))
    return flip(readTerms(e[1]))
  return [{ negative: negative(e), abs: negative(e) ? absolute(e) : e }]
}

/** A sum written with its signs between its terms, `x^2 + x - 6`, each written by `write`. */
function signed<T extends { negative: boolean }>(terms: T[], write: (term: T) => string) {
  return terms
    .map((t, i) => `${i === 0 ? (t.negative ? '-' : '') : t.negative ? ' - ' : ' + '}${write(t)}`)
    .join('')
}

const joinTerms = (terms: Term[]): Json =>
  terms.length === 1 && !terms[0]!.negative
    ? terms[0]!.abs
    : (['Add', ...terms.map((t) => (t.negative ? ['Negate', t.abs] : t.abs))] as Json)

const isSum = (json: Json) => sums.includes(head(bare(json)) ?? '')

/** Each factor of a product, a power of a sum written as copies of it. */
function flatFactors(json: Json): Json[] {
  const e = bare(json)
  if (isMathJsonFunction(e, 2, ['Power'])) {
    const [base, n] = [bare(e[1]), bare(e[2])]
    if (isSum(base) && typeof n === 'number' && Number.isInteger(n) && n >= 2)
      return Array.from({ length: n }, () => base)
  }
  if (isMathJsonFunction(e) && products.includes(e[0]))
    return e.slice(1).flatMap((f) => flatFactors(f))
  if (isMathJsonFunction(e, 1, ['Negate'])) return [-1, ...flatFactors(e[1])]
  return [e]
}

/**
 * The factors an expansion distributes, in order: the sums, and the monomials between them, each in one piece.
 * `(x + 1)^2` is `(x + 1)` twice, `2x(3x + 2)` is `2x` and `3x + 2`, `-(x - 1)` is `-1` and `x - 1`.
 */
function factorsToExpand(json: Json): Json[] {
  const factors: Json[] = []
  let monomial: Json[] = []
  const flush = () => {
    if (monomial.length)
      factors.push(monomial.length === 1 ? monomial[0]! : (['Multiply', ...monomial] as Json))
    monomial = []
  }
  for (const f of flatFactors(json)) {
    if (isSum(f)) {
      flush()
      factors.push(f)
    } else monomial.push(f)
  }
  flush()
  return factors
}

/**
 * The lines of an expansion: the product as written, a power written as a product,
 * then for each factor in turn, its terms distributed over the sum so far, the products carried out,
 * and like terms collected:
 * `(x - 2)(x + 3)`, `x \cdot x + x \cdot 3 - 2 \cdot x - 2 \cdot 3`, `x^2 + 3x - 2x - 6`, `x^2 + x - 6`.
 * A sum has each of its terms expanded, then its like terms collected.
 * A line that reads as the previous one is left out.
 */
export function expansionSteps(json: Json, ce: ComputeEngine): Line[] {
  const lines: Line[] = [{ json, latex: writtenLatex(json, ce) }]
  const push = (line: Line) => {
    if (line.latex !== lines.at(-1)!.latex) lines.push(line)
  }
  const factors = factorsToExpand(json)
  const sumLatex = (terms: Term[]) => signed(terms, (t) => writtenLatex(t.abs, ce))
  const signedJson = (t: Term): Json => (t.negative ? ['Negate', t.abs] : t.abs)
  if (factors.length < 2) {
    // A sum has each of its terms expanded, then its like terms collected.
    const terms = readTerms(json).flatMap((t) =>
      readTerms(ce.expr(['Expand', signedJson(t)]).evaluate().json),
    )
    push({ json: joinTerms(terms), latex: sumLatex(terms) })
    const collected = readTerms(ce.expr(joinTerms(terms)).evaluate().json)
    push({ json: joinTerms(collected), latex: sumLatex(collected) })
    return lines
  }
  const product = ['Multiply', ...factors] as Json
  push({ json: product, latex: writtenLatex(product, ce) })
  const factor = (e: Json) =>
    isSum(e) ? `\\left(${writtenLatex(e, ce)}\\right)` : writtenLatex(e, ce)
  let sum = readTerms(factors[0]!)
  for (const [i, next] of factors.slice(1).entries()) {
    // The factors not yet distributed follow each line, which stays equal to the product.
    const rest = factors.slice(i + 2)
    const line = (terms: Json, latex: string): Line =>
      rest.length
        ? {
            json: ['Multiply', terms, ...rest] as Json,
            latex: `\\left(${latex}\\right)${rest.map(factor).join('')}`,
          }
        : { json: terms, latex }
    const pairs = sum.flatMap((t) =>
      readTerms(next).map((u) => ({ negative: t.negative !== u.negative, a: t.abs, b: u.abs })),
    )
    const product = (p: (typeof pairs)[number]): Json =>
      p.negative ? ['Negate', ['Multiply', p.a, p.b]] : ['Multiply', p.a, p.b]
    push(
      line(
        ['Add', ...pairs.map(product)] as Json,
        signed(pairs, (p) => `${factor(p.a)} \\cdot ${factor(p.b)}`),
      ),
    )
    const products = pairs.flatMap((p) => readTerms(ce.expr(product(p)).evaluate().json))
    push(line(joinTerms(products), sumLatex(products)))
    sum = readTerms(ce.expr(joinTerms(products)).evaluate().json)
    push(line(joinTerms(sum), sumLatex(sum)))
  }
  return lines
}
