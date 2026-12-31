import { type Described, type Quantity, type QuantityLike, quantity } from '../expr'
import { describeFormulaIssue, describeSyntaxIssue } from './describe'
import { ELEMENTS, type Element, isElement } from './elements'
import type { CheckFormula, Composition, ElementsOf, State } from './types'

type Atom = { kind: 'element'; symbol: Element; count: number }
type Group = { kind: 'group'; bracket: '(' | '['; items: Item[]; count: number }
type Item = Atom | Group
/** A formula, or one of its parts after a dot, as the water of `CuSO4·5H2O`. */
type Part = { multiplier: number; items: Item[] }

type Parsed = { parts: Part[]; charge: number; state: State | undefined; electron: boolean }

/** Why a formula cannot be read. */
export type FormulaSyntaxIssue = FormulaSyntaxMistake & Described

export type FormulaSyntaxMistake =
  | { code: 'empty' }
  | { code: 'unknown-element'; symbol: string }
  /** `co`: a symbol starts with a capital, and `suggestions` are what may have been meant, `Co` or `CO`. */
  | { code: 'lowercase'; text: string; suggestions: string[] }
  | { code: 'unexpected'; character: string }
  | { code: 'brackets' }
  /** `2H2O`: a coefficient belongs in a reaction, not in a formula. */
  | { code: 'leading-number' }
  /** `S04`: a number of atoms doesn't start with 0, which was probably meant as the letter O. */
  | { code: 'zero' }

class FormulaSyntaxError extends Error {
  constructor(readonly issue: FormulaSyntaxMistake) {
    super(`Invalid formula: ${JSON.stringify(issue)}`)
  }
}

const SUBSCRIPTS = '₀₁₂₃₄₅₆₇₈₉'
const SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹'

/**
 * The formula in the plain syntax the parser reads:
 * Unicode subscripts and superscripts become digits and `^`, LaTeX's braces and `_` go,
 * and every dot that separates the parts of a hydrate becomes `·`.
 */
function normalize(input: string) {
  return input
    .replace(/[₀-₉]/g, (c) => String(SUBSCRIPTS.indexOf(c)))
    .replace(/[⁰¹²³⁴-⁹⁺⁻]+/g, (run) =>
      run
        .split('')
        .map((c) => (c === '⁺' ? '+' : c === '⁻' ? '-' : String(SUPERSCRIPTS.indexOf(c))))
        .reduce((text, c) => text + c, '^'),
    )
    .replace(/−/g, '-')
    .replace(/[•∙.*]/g, '·')
    .replace(/[\s{}_]/g, '')
}

const STATE = /\((s|l|g|aq)\)$/

function parse(input: string): Parsed {
  let text = normalize(input)
  if (text === '') throw new FormulaSyntaxError({ code: 'empty' })
  const stateMatch = STATE.exec(text)
  const state = stateMatch?.[1] as State | undefined
  if (stateMatch) text = text.slice(0, stateMatch.index)
  if (/^e(\^?-)?$/.test(text) && text !== 'e') {
    return { parts: [], charge: -1, state, electron: true }
  }
  if (/^\d/.test(text)) throw new FormulaSyntaxError({ code: 'leading-number' })

  let position = 0
  const peek = () => text[position] ?? ''
  const number = () => {
    const match = /^\d+/.exec(text.slice(position))
    if (!match) return undefined
    if (match[0].startsWith('0')) throw new FormulaSyntaxError({ code: 'zero' })
    position += match[0].length
    return Number(match[0])
  }

  const element = (): Atom => {
    const first = peek()
    const second = text[position + 1] ?? ''
    const pair = first + second
    if (/[a-z]/.test(second)) {
      if (!isElement(pair)) throw new FormulaSyntaxError({ code: 'unknown-element', symbol: pair })
      position += 2
      return { kind: 'element', symbol: pair, count: number() ?? 1 }
    }
    if (!isElement(first)) throw new FormulaSyntaxError({ code: 'unknown-element', symbol: first })
    position += 1
    return { kind: 'element', symbol: first, count: number() ?? 1 }
  }

  const items = (closing?: ')' | ']'): Item[] => {
    const result: Item[] = []
    for (;;) {
      const c = peek()
      if (/[A-Z]/.test(c)) result.push(element())
      else if (c === '(' || c === '[') {
        position += 1
        const inner = items(c === '(' ? ')' : ']')
        result.push({ kind: 'group', bracket: c, items: inner, count: number() ?? 1 })
      } else if (c === ')' || c === ']') {
        if (c !== closing || result.length === 0) throw new FormulaSyntaxError({ code: 'brackets' })
        position += 1
        return result
      } else if (/[a-z]/.test(c)) {
        const word = /^[a-z]+/.exec(text.slice(position))![0]
        const pair = word.slice(0, 2)
        const suggestions = [
          pair[0]!.toUpperCase() + pair.slice(1),
          pair.toUpperCase(),
          pair[0]!.toUpperCase(),
        ].filter((candidate, i, all) => all.indexOf(candidate) === i && isValidStart(candidate))
        throw new FormulaSyntaxError({ code: 'lowercase', text: pair, suggestions })
      } else {
        if (closing) throw new FormulaSyntaxError({ code: 'brackets' })
        return result
      }
    }
  }

  const parts: Part[] = []
  do {
    if (peek() === '·') position += 1
    const multiplier = parts.length === 0 ? 1 : (number() ?? 1)
    const partItems = items()
    if (partItems.length === 0) {
      const c = peek()
      throw new FormulaSyntaxError(c ? { code: 'unexpected', character: c } : { code: 'empty' })
    }
    parts.push({ multiplier, items: partItems })
  } while (peek() === '·')

  let charge = 0
  const rest = text.slice(position)
  const chargeMatch = /^\^?(?:(\d*)([+-])|([+-])(\d+)|([+-]+))$/.exec(rest)
  if (rest !== '') {
    if (!chargeMatch) throw new FormulaSyntaxError({ code: 'unexpected', character: rest[0]! })
    const [, digits, sign, signFirst, digitsAfter, signs] = chargeMatch
    if (signs) charge = signs.length * (signs.startsWith('+') ? 1 : -1)
    else {
      const size = Number(digits || digitsAfter || 1)
      charge = size * ((sign ?? signFirst) === '+' ? 1 : -1)
    }
  }
  return { parts, charge, state, electron: false }
}

/** Whether a capitalized guess, such as `Co` or `CO`, reads as element symbols. */
function isValidStart(text: string) {
  try {
    parse(text)
    return true
  } catch {
    return false
  }
}

function countInto(totals: Map<Element, number>, items: Item[], factor: number) {
  for (const item of items) {
    if (item.kind === 'element')
      totals.set(item.symbol, (totals.get(item.symbol) ?? 0) + item.count * factor)
    else countInto(totals, item.items, item.count * factor)
  }
}

const render = (items: Item[], subscript: (n: number) => string): string =>
  items
    .map((item) => {
      const count = item.count > 1 ? subscript(item.count) : ''
      if (item.kind === 'element') return item.symbol + count
      const [open, close] = item.bracket === '(' ? ['(', ')'] : ['[', ']']
      return open + render(item.items, subscript) + close + count
    })
    .join('')

/** The charge as written after a caret: `+`, `2-`. */
const chargeText = (charge: number) =>
  charge === 0 ? '' : `${Math.abs(charge) === 1 ? '' : Math.abs(charge)}${charge > 0 ? '+' : '-'}`

const brand = Symbol('formula')

function build(rawInput: string, parsed: Parsed) {
  const totals = new Map<Element, number>()
  for (const part of parsed.parts) countInto(totals, part.items, part.multiplier)
  const elements: Composition = Object.fromEntries(
    [...totals].sort(([a], [b]) => ELEMENTS[a].number - ELEMENTS[b].number),
  )

  const writing = (subscript: (n: number) => string, separator: string) =>
    parsed.electron
      ? 'e'
      : parsed.parts
          .map(
            (part, i) =>
              (i > 0 && part.multiplier > 1 ? String(part.multiplier) : '') +
              render(part.items, subscript),
          )
          .join(separator)

  /** The formula in plain text, the same for every way of writing it: `Fe2(SO4)3`, `SO4^2-`, `CuSO4·5H2O`. */
  const canonical = writing(String, '·') + (parsed.charge ? `^${chargeText(parsed.charge)}` : '')

  const molarMass = () => {
    const sum = [...totals].reduce(
      (total, [symbol, count]) => total + ELEMENTS[symbol].mass * count,
      0,
    )
    return quantity(Number(sum.toFixed(4)), 'g/mol')
  }

  const self: AnyFormula = {
    [brand]: true,
    rawInput,
    elements,
    charge: parsed.charge,
    state: parsed.state,
    isElectron: parsed.electron,
    molarMass,
    amount: (mass) =>
      quantity(quantity(mass).convert('g').magnitude.N() / molarMass().magnitude.N(), 'mol'),
    mass: (amount) =>
      quantity(quantity(amount).convert('mol').magnitude.N() * molarMass().magnitude.N(), 'g'),
    isEqual(other) {
      const that = asFormula(other)
      return (
        canonical === that.toString() &&
        (self.state === undefined || that.state === undefined || self.state === that.state)
      )
    },
    hasSameComposition(other) {
      const that = asFormula(other)
      const theirs = that.elements
      const keys = Object.keys(elements)
      return (
        that.charge === parsed.charge &&
        keys.length === Object.keys(theirs).length &&
        keys.every((symbol) => theirs[symbol as Element] === elements[symbol as Element])
      )
    },
    diagnose: (expected) => diagnose(self, asFormula(expected)),
    latex: () => {
      const body = parsed.electron ? 'e' : writing((n) => `_{${n}}`, '\\cdot ')
      const charge = parsed.charge ? `^{${chargeText(parsed.charge)}}` : ''
      const state = parsed.state ? `\\,(${parsed.state})` : ''
      return `\\mathrm{${body}${charge}${state}}`
    },
    toString: () => canonical,
    toJSON: () => rawInput,
  }
  return self
}

/** What `formula` makes, whatever its elements. */
export type AnyFormula = {
  readonly [brand]: true
  /** The formula as it was given. */
  readonly rawInput: string
  /**
   * The number of atoms of each element, by atomic number.
   *
   * @example
   * formula('Fe2(SO4)3').elements // { O: 12, S: 3, Fe: 2 }
   */
  readonly elements: Composition
  /** The charge, in elementary charges: `-2` for `SO4^2-`. */
  readonly charge: number
  /** The physical state written after the formula, as `aq` in `Na+(aq)`, if any. */
  readonly state: State | undefined
  /** Whether it is the electron of a half-equation, `e-`. */
  readonly isElectron: boolean
  /**
   * The molar mass, from the standard atomic weights.
   *
   * @example
   * formula('H2O').molarMass() // 18.015 g/mol
   */
  molarMass: () => Quantity
  /**
   * The amount of substance in a mass of it.
   *
   * @example
   * formula('H2O').amount(['36.03', 'g']) // 2 mol
   */
  amount: (mass: QuantityLike) => Quantity
  /**
   * The mass of an amount of substance.
   *
   * @example
   * formula('H2O').mass(['2', 'mol']) // 36.03 g
   */
  mass: (amount: QuantityLike) => Quantity
  /**
   * Whether the other formula is written the same way, notation aside,
   * with the same charge, and the same state if both give one:
   * `SO4^{2-}` and `SO₄²⁻` are equal, but not `C2H4O2` and `CH3COOH`.
   */
  isEqual: <const S extends string>(other: AnyFormula | CheckFormula<S>) => boolean
  /**
   * Whether the other formula has the same atoms and charge, however it is written:
   * `C2H4O2` and `CH3COOH`, or two isomers.
   */
  hasSameComposition: <const S extends string>(other: AnyFormula | CheckFormula<S>) => boolean
  /**
   * What differs from the expected formula, from the most telling, empty when they are equal:
   * see `FormulaIssue`. The `description` of each says it to the student, in French.
   *
   * @example
   * formula('CO').diagnose('Co') // [{ code: 'case', expected: 'Co', description: 'Attention aux majuscules…' }]
   * formula('C2H4O2').diagnose('CH3COOH') // [{ code: 'writing', expected: 'CH3COOH', … }]
   */
  diagnose: <const S extends string>(expected: AnyFormula | CheckFormula<S>) => FormulaIssue[]
  /**
   * The formula in LaTeX, upright, with subscripts and the charge as a superscript.
   *
   * @example
   * formula('SO4^2-').latex() // \mathrm{SO_{4}^{2-}}
   */
  latex: () => string
  /** The formula in plain text, the same for every way of writing it, without its state: `SO4^2-`. */
  toString: () => string
  toJSON: () => string
}

/** A chemical formula; `E` is the union of its elements when it is written in the code. */
export type Formula<E extends Element = Element> = {
  readonly elements: Composition<E>
} & Omit<AnyFormula, 'elements'>

export const isFormula = (value: unknown): value is AnyFormula =>
  typeof value === 'object' && value !== null && brand in value

function asFormula(value: AnyFormula | string): AnyFormula {
  return typeof value === 'string' ? build(value, parse(value)) : value
}

/**
 * A chemical formula, from text as students type it or as mhchem writes it:
 * `H2O`, `Fe2(SO4)3`, `SO4^2-`, `SO4^{2-}`, `Na+`, `CuSO4·5H2O`, `NaCl(aq)`, `e-`, or with `₂` and `²⁻`.
 * Written in the code, it is checked by the compiler: `formula('Xx')` doesn't compile.
 * Only known at run time, it throws on what can't be read: use `parseFormula` to tell why.
 *
 * @example
 * formula('Fe2(SO4)3').elements.Fe // 2
 * formula('H2O').isEqual('H₂O') // true
 */
export function formula<const S extends string>(input: CheckFormula<S>): Formula<ElementsOf<S>> {
  return build(input, parse(input)) as unknown as Formula<ElementsOf<S>>
}

/**
 * A formula from text only known at run time, such as a student's answer:
 * the formula, or why it can't be read.
 *
 * @example
 * parseFormula('Xy') // { success: false, issue: { code: 'unknown-element', symbol: 'Xy', description: "« Xy » n'est pas un élément." } }
 */
export function parseFormula(
  input: string,
): { success: true; formula: Formula } | { success: false; issue: FormulaSyntaxIssue } {
  try {
    return { success: true, formula: build(input, parse(input)) }
  } catch (error) {
    if (error instanceof FormulaSyntaxError)
      return {
        success: false,
        issue: { ...error.issue, description: describeSyntaxIssue(error.issue) },
      }
    throw error
  }
}

/** How a formula differs from the expected one. */
export type FormulaIssue = FormulaMistake & Described

export type FormulaMistake =
  /** `CO` for `Co`, or `NO` for `No`: the same letters, but other elements. */
  | { code: 'case'; expected: string }
  /** `Fe3+`, read as Fe₃⁺, for `Fe^3+`: the number before the sign was meant as the charge. */
  | { code: 'charge-without-caret'; expected: string }
  /** The same atoms, written another way, as `C2H4O2` for `CH3COOH`. */
  | { code: 'writing'; expected: string }
  /** Atoms that differ, element by element. */
  | {
      code: 'composition'
      differences: Readonly<Partial<Record<Element, { written: number; expected: number }>>>
    }
  | { code: 'charge'; written: number; expected: number }
  | { code: 'state'; written: State | undefined; expected: State }

const diagnose = (written: AnyFormula, expected: AnyFormula): FormulaIssue[] =>
  listMistakes(written, expected).map((issue) => ({
    ...issue,
    description: describeFormulaIssue(issue),
  }))

function listMistakes(written: AnyFormula, expected: AnyFormula): FormulaMistake[] {
  // Compared without their states, which isEqual ignores only when one of them has none.
  if (written.toString() === expected.toString()) {
    return expected.state && written.state !== expected.state
      ? [{ code: 'state', written: written.state, expected: expected.state }]
      : []
  }
  const raw = expected.rawInput
  if (written.rawInput.toLowerCase() === raw.toLowerCase()) return [{ code: 'case', expected: raw }]
  const withCaret = written.rawInput.replace(/(?<!\d)(\d+[+-])$/, '^$1')
  if (withCaret !== written.rawInput) {
    const reread = parseFormula(withCaret)
    if (reread.success && reread.formula.isEqual(expected))
      return [{ code: 'charge-without-caret', expected: raw }]
  }
  if (written.hasSameComposition(expected)) return [{ code: 'writing', expected: raw }]

  const issues: FormulaMistake[] = []
  const mine = written.elements
  const theirs = expected.elements
  const symbols = new Set([...Object.keys(mine), ...Object.keys(theirs)] as Element[])
  const differences = Object.fromEntries(
    [...symbols]
      .filter((symbol) => mine[symbol] !== theirs[symbol])
      .map((symbol) => [symbol, { written: mine[symbol] ?? 0, expected: theirs[symbol] ?? 0 }]),
  )
  if (Object.keys(differences).length > 0) issues.push({ code: 'composition', differences })
  if (written.charge !== expected.charge)
    issues.push({ code: 'charge', written: written.charge, expected: expected.charge })
  return issues
}
