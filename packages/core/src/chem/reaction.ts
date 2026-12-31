import { type Described, type Quantity, type QuantityLike, quantity } from '../expr'
import { describeReactionIssue, describeSyntaxIssue } from './describe'
import type { Element } from './elements'
import { type AnyFormula, type FormulaSyntaxIssue, parseFormula } from './formula'
import { Fraction, computeGcd, computeLcm } from './fraction'
import type { CheckReaction, Composition, ReactionElementsOf, SpeciesOf } from './types'

/** Why a reaction cannot be read. */
export type ReactionSyntaxIssue = ReactionSyntaxMistake & Described

export type ReactionSyntaxMistake =
  /** No arrow between the reactants and the products, or more than one. */
  | { code: 'arrow' }
  | { code: 'empty-side'; side: Side }
  /** A coefficient that is neither a positive whole number nor a fraction, such as `0` or `0.5`. */
  | { code: 'coefficient'; term: string }
  | { code: 'formula'; term: string; issue: FormulaSyntaxIssue }

export type Side = 'reactants' | 'products'

class ReactionSyntaxError extends Error {
  constructor(readonly issue: ReactionSyntaxMistake) {
    super(`Invalid reaction: ${JSON.stringify(issue)}`)
  }
}

/** A species of a reaction, with its coefficient. */
export type Term<S extends string = string> = {
  readonly coefficient: number
  /** The species as written, without its coefficient: `H2O(l)` in `2H2O(l)`. */
  readonly species: S
  readonly formula: AnyFormula
}

type ParsedTerm = Term & { fraction: Fraction }

const ARROWS = /<=>|⇌|<->|->|→|=/g

/** Splits a side at its `+`, telling them from charges: in `Na++Cl-`, the second one only. */
function splitTerms(side: string): string[] {
  if (/\s\+\s/.test(side)) return side.split(/\s\+\s/)
  const terms: string[] = []
  let start = 0
  for (let i = 0; i < side.length; i++) {
    if (side[i] !== '+') continue
    const before = side.slice(start, i)
    const after = side.slice(i + 1).trimStart()
    if (before.trim() && !/\^\d*$/.test(before) && /^([A-Z0-9([]|e(?![a-z]))/.test(after)) {
      terms.push(before)
      start = i + 1
    }
  }
  terms.push(side.slice(start))
  return terms
}

function parseTerm(text: string): ParsedTerm {
  const term = text.trim()
  const [prefix, coefficientText] = /^(\d+(?:\/\d+)?(?![\d.,]))?\s*/.exec(term)!
  const species = term.slice(prefix.length)
  if (/^\d*[.,]\d/.test(term)) throw new ReactionSyntaxError({ code: 'coefficient', term })
  const fraction = coefficientText ? Fraction.parse(coefficientText)! : new Fraction(1)
  if (fraction.isZero()) throw new ReactionSyntaxError({ code: 'coefficient', term })
  const parsed = parseFormula(species)
  if (!parsed.success) throw new ReactionSyntaxError({ code: 'formula', term, issue: parsed.issue })
  return { coefficient: fraction.toNumber(), fraction, species, formula: parsed.formula }
}

function parse(input: string) {
  const arrows = [...input.matchAll(ARROWS)]
  if (arrows.length !== 1) throw new ReactionSyntaxError({ code: 'arrow' })
  const arrow = arrows[0]!
  const reversible = ['<=>', '⇌', '<->'].includes(arrow[0])
  const sides = [input.slice(0, arrow.index), input.slice(arrow.index + arrow[0].length)]
  const [reactants, products] = sides.map((text, i) => {
    const side: Side = i === 0 ? 'reactants' : 'products'
    if (!text.trim()) throw new ReactionSyntaxError({ code: 'empty-side', side })
    return splitTerms(text).map(parseTerm)
  }) as [ParsedTerm[], ParsedTerm[]]
  return { reactants, products, reversible }
}

/** Where a reaction is unbalanced: the atoms of each element, and the charges, on both sides. */
export type Imbalance<E extends Element = Element> = {
  readonly elements: Readonly<Partial<Record<E, { reactants: number; products: number }>>>
  readonly charge?: { reactants: number; products: number }
}

/** How a reaction differs from the expected one. */
export type ReactionIssue<E extends Element = Element> = ReactionMistake<E> & Described

export type ReactionMistake<E extends Element = Element> =
  | { code: 'missing-species'; side: Side; species: string }
  | { code: 'extra-species'; side: Side; species: string }
  /** A species on the wrong side of the arrow. */
  | { code: 'wrong-side'; species: string; expected: Side }
  /** Another formula with the same elements, as `FeO3` for `Fe2O3`: a subscript changed instead of a coefficient. */
  | { code: 'changed-formula'; side: Side; written: string; expected: string }
  /** The same atoms, written another way. */
  | { code: 'writing'; side: Side; written: string; expected: string }
  | { code: 'unbalanced'; imbalance: Imbalance<E> }
  /** Balanced, but not as expected: possible when a reaction can be balanced in several ways. */
  | { code: 'coefficients' }
  /** Coefficients that aren't all whole numbers, such as `1/2 O2`. */
  | { code: 'fractional' }
  /** Coefficients that can all be divided by `factor`. */
  | { code: 'not-simplest'; factor: number }
  | { code: 'state'; species: string; written: string | undefined; expected: string }

/** What `reaction` makes, whatever its species. */
export type AnyReaction<S extends string = string, E extends Element = Element> = {
  /** The reaction as it was given. */
  readonly rawInput: string
  readonly reactants: readonly Term<S>[]
  readonly products: readonly Term<S>[]
  /** Whether the arrow goes both ways, `<=>` or `⇌`. */
  readonly isReversible: boolean
  /**
   * The coefficient of a species, on either side.
   *
   * @example
   * reaction('2H2 + O2 -> 2H2O').coefficient('H2O') // 2
   */
  coefficient: (species: S) => number
  /** Whether each element, and the charge, are the same on both sides. */
  isBalanced: () => boolean
  /**
   * The elements, and the charge, that differ between the sides: empty when balanced.
   *
   * @example
   * reaction('Fe + O2 -> Fe2O3').imbalance()
   * // { elements: { O: { reactants: 2, products: 3 }, Fe: { reactants: 1, products: 2 } } }
   */
  imbalance: () => Imbalance<E>
  /**
   * The same species with the smallest whole coefficients that balance them.
   * Throws when no coefficients balance them, or when several unrelated ones do.
   *
   * @example
   * reaction('Fe + O2 -> Fe2O3').balance().toString() // 4Fe + 3O2 -> 2Fe2O3
   */
  balance: () => AnyReaction<S, E>
  /**
   * Whether the other reaction has the same species on the same sides, written the same way,
   * with coefficients in the same proportions: `H2 + 1/2 O2 -> H2O` and `2H2 + O2 -> 2H2O`.
   */
  isEquivalent: <const T extends string>(other: AnyReaction | CheckReaction<T>) => boolean
  /** Whether the coefficients are whole numbers without a common factor. */
  isSimplest: () => boolean
  /**
   * What differs from the expected reaction, from the most telling, empty when they are equivalent:
   * see `ReactionIssue`. The `description` of each says it to the student, in French.
   */
  diagnose: <const T extends string>(expected: AnyReaction | CheckReaction<T>) => ReactionIssue<E>[]
  /**
   * How much of a species reacts or forms, given how much of another does, in a balanced reaction:
   * an amount in mol, or a mass if `unit` measures one.
   *
   * @example
   * reaction('4Fe + 3O2 -> 2Fe2O3').stoichiometry({ given: ['Fe', ['5.585', 'g']], find: 'Fe2O3', unit: 'g' })
   * // 7.985 g
   */
  stoichiometry: (options: { given: [S, QuantityLike]; find: S; unit?: string }) => Quantity
  /** The reaction in LaTeX, with upright formulas and a long arrow. */
  latex: () => string
  /** The reaction in plain text, the same for every way of writing it, without states: `2H2 + O2 -> 2H2O`. */
  toString: () => string
  toJSON: () => string
}

/** A chemical reaction; `S` is the union of its species, and `E` of its elements, when it is written in the code. */
export type Reaction<S extends string = string, E extends Element = Element> = AnyReaction<S, E>

const brand = Symbol('reaction')

function build(rawInput: string): AnyReaction {
  const { reactants, products, reversible } = parse(rawInput)
  const terms = [...reactants, ...products]
  const findSide = (term: ParsedTerm): Side => (reactants.includes(term) ? 'reactants' : 'products')
  const key = (term: Term) => term.formula.toString()

  const find = (species: string) => {
    const wanted = parseFormula(species)
    const term = wanted.success && terms.find((t) => t.formula.isEqual(wanted.formula))
    if (!term) throw new Error(`${species} is not a species of ${rawInput}`)
    return term
  }

  const totals = (side: ParsedTerm[]) => {
    const atoms = new Map<Element, Fraction>()
    let charge = new Fraction(0)
    for (const term of side) {
      for (const [symbol, count] of Object.entries(term.formula.elements))
        atoms.set(
          symbol as Element,
          (atoms.get(symbol as Element) ?? new Fraction(0)).add(
            term.fraction.multiply(new Fraction(count)),
          ),
        )
      charge = charge.add(term.fraction.multiply(new Fraction(term.formula.charge)))
    }
    return { atoms, charge }
  }

  const imbalance = (): Imbalance => {
    const left = totals(reactants)
    const right = totals(products)
    const symbols = new Set([...left.atoms.keys(), ...right.atoms.keys()])
    const zero = new Fraction(0)
    const elements = Object.fromEntries(
      [...symbols]
        .filter(
          (symbol) => !(left.atoms.get(symbol) ?? zero).equals(right.atoms.get(symbol) ?? zero),
        )
        .map((symbol) => [
          symbol,
          {
            reactants: (left.atoms.get(symbol) ?? zero).toNumber(),
            products: (right.atoms.get(symbol) ?? zero).toNumber(),
          },
        ]),
    )
    return left.charge.equals(right.charge)
      ? { elements }
      : {
          elements,
          charge: { reactants: left.charge.toNumber(), products: right.charge.toNumber() },
        }
  }

  const isBalanced = () => {
    const { elements, charge } = imbalance()
    return Object.keys(elements).length === 0 && charge === undefined
  }

  const text = (coefficients: Fraction[], format: (term: ParsedTerm) => string) => {
    const write = (side: ParsedTerm[], offset: number) =>
      side
        .map((term, i) => {
          const c = coefficients[offset + i]!
          return (c.equals(new Fraction(1)) ? '' : `${c} `) + format(term)
        })
        .join(' + ')
    return `${write(reactants, 0)} ${reversible ? '<=>' : '->'} ${write(products, reactants.length)}`
  }

  const balance = () => {
    const symbols = [...new Set(terms.flatMap((t) => Object.keys(t.formula.elements)))] as Element[]
    const rows = [
      ...symbols.map((symbol) => (t: ParsedTerm) => t.formula.elements[symbol] ?? 0),
      (t: ParsedTerm) => t.formula.charge,
    ].map((count) => terms.map((t) => new Fraction(count(t) * (reactants.includes(t) ? 1 : -1))))
    const solution = nullVector(rows)
    if (!solution) throw new Error(`${rawInput} cannot be balanced in a single way`)
    const scale = new Fraction(computeLcm(solution.map((f) => f.d)))
    const integers = solution.map((f) => f.multiply(scale))
    const divisor = new Fraction(computeGcd(integers.map((f) => f.n)))
    const coefficients = integers.map((f) => f.divide(divisor))
    const signs = new Set(coefficients.map((f) => f.n > 0n))
    if (signs.size !== 1 || coefficients.some((f) => f.isZero()))
      throw new Error(`${rawInput} cannot be balanced with positive coefficients`)
    const positive = signs.has(true)
      ? coefficients
      : coefficients.map((f) => f.multiply(new Fraction(-1)))
    return build(text(positive, (term) => term.species))
  }

  const sameSpecies = (other: AnyReaction) =>
    (['reactants', 'products'] as const).every((side) => {
      const mine = (side === 'reactants' ? reactants : products)
        .map(key)
        .sort((a, b) => a.localeCompare(b))
      const theirs = other[side].map(key).sort((a, b) => a.localeCompare(b))
      return mine.length === theirs.length && mine.every((k, i) => k === theirs[i])
    })

  const isEquivalent = (other: AnyReaction) => {
    if (!sameSpecies(other)) return false
    const theirs = [...other.reactants, ...other.products]
    const ratio = (term: ParsedTerm) => {
      const match = theirs.find((t) => key(t) === key(term))!
      return term.fraction.divide(new Fraction(...rational(match.coefficient)))
    }
    const first = ratio(terms[0]!)
    return terms.every((term) => ratio(term).equals(first))
  }

  const isSimplest = () =>
    terms.every((t) => t.fraction.isInteger()) && computeGcd(terms.map((t) => t.fraction.n)) === 1n

  const diagnose = (expected: AnyReaction): ReactionIssue[] =>
    listMistakes(expected).map((issue) => ({ ...issue, description: describeReactionIssue(issue) }))

  const listMistakes = (expected: AnyReaction): ReactionMistake[] => {
    const issues: ReactionMistake[] = []
    const expectedTerms = { reactants: [...expected.reactants], products: [...expected.products] }
    const missing = (['reactants', 'products'] as const).flatMap((side) =>
      expectedTerms[side]
        .filter(
          (t) => !(side === 'reactants' ? reactants : products).some((m) => key(m) === key(t)),
        )
        .map((t) => ({ side, term: t })),
    )
    const extra = terms
      .filter((t) => !expectedTerms[findSide(t)].some((e) => key(e) === key(t)))
      .map((t) => ({ side: findSide(t), term: t }))
    for (const written of [...extra]) {
      const paired =
        missing.find((m) => m.side !== written.side && key(m.term) === key(written.term)) ??
        missing.find(
          (m) => m.side === written.side && m.term.formula.hasSameComposition(written.term.formula),
        ) ??
        missing.find(
          (m) =>
            m.side === written.side &&
            sameElements(m.term.formula.elements, written.term.formula.elements),
        )
      if (!paired) continue
      missing.splice(missing.indexOf(paired), 1)
      extra.splice(extra.indexOf(written), 1)
      if (paired.side !== written.side)
        issues.push({ code: 'wrong-side', species: written.term.species, expected: paired.side })
      else
        issues.push({
          code: paired.term.formula.hasSameComposition(written.term.formula)
            ? 'writing'
            : 'changed-formula',
          side: written.side,
          written: written.term.species,
          expected: paired.term.species,
        })
    }
    issues.push(
      ...missing.map(({ side, term }) => ({
        code: 'missing-species' as const,
        side,
        species: term.species,
      })),
      ...extra.map(({ side, term }) => ({
        code: 'extra-species' as const,
        side,
        species: term.species,
      })),
    )
    if (issues.length > 0) return issues

    if (!isBalanced()) issues.push({ code: 'unbalanced', imbalance: imbalance() })
    else if (!isEquivalent(expected)) issues.push({ code: 'coefficients' })
    else if (!terms.every((t) => t.fraction.isInteger())) issues.push({ code: 'fractional' })
    else if (!isSimplest())
      issues.push({
        code: 'not-simplest',
        factor: Number(computeGcd(terms.map((t) => t.fraction.n))),
      })

    for (const term of terms) {
      const match = [...expected.reactants, ...expected.products].find((t) => key(t) === key(term))
      const state = match?.formula.state
      if (state && term.formula.state !== state)
        issues.push({
          code: 'state',
          // As the student wrote it: the expected one would give the state away.
          species: term.species,
          written: term.formula.state,
          expected: state,
        })
    }
    return issues
  }

  const computeAmount = (term: ParsedTerm, given: QuantityLike) => {
    const value = quantity(given)
    return value.measuresSameAs('mol')
      ? value.convert('mol').magnitude.N()
      : term.formula.amount(given).magnitude.N()
  }

  const self: AnyReaction & { [brand]: true } = {
    [brand]: true,
    rawInput,
    reactants,
    products,
    isReversible: reversible,
    coefficient: (species) => find(species).coefficient,
    isBalanced,
    imbalance,
    balance,
    isEquivalent: (other) => isEquivalent(asReaction(other)),
    isSimplest,
    diagnose: (expected) => diagnose(asReaction(expected)),
    stoichiometry: ({ given: [givenSpecies, amount], find: target, unit = 'mol' }) => {
      if (!isBalanced()) throw new Error(`${rawInput} is not balanced`)
      const from = find(givenSpecies)
      const to = find(target)
      const moles = (computeAmount(from, amount) * to.coefficient) / from.coefficient
      const result = quantity(moles, 'mol')
      return result.measuresSameAs(unit)
        ? result.convert(unit)
        : to.formula.mass(result).convert(unit)
    },
    latex: () => {
      const side = (list: ParsedTerm[]) =>
        list
          .map(
            (t) =>
              (t.fraction.equals(new Fraction(1)) ? '' : fractionLatex(t.fraction)) +
              t.formula.latex(),
          )
          .join(' + ')
      return `${side(reactants)} ${reversible ? '\\rightleftharpoons' : '\\longrightarrow'} ${side(products)}`
    },
    toString: () =>
      text(
        terms.map((t) => t.fraction),
        (term) => term.formula.toString(),
      ).replace(/(\d) (?=[A-Z(e[])/g, '$1'),
    toJSON: () => rawInput,
  }
  return self
}

const fractionLatex = (f: Fraction) => (f.isInteger() ? `${f}\\,` : `\\tfrac{${f.n}}{${f.d}}\\,`)

/** A coefficient back to a fraction: they are whole numbers or fractions of small whole numbers. */
function rational(value: number): [bigint, bigint] {
  for (let d = 1; d <= 1000; d++) {
    const n = Math.round(value * d)
    if (Math.abs(n / d - value) < 1e-9) return [BigInt(n), BigInt(d)]
  }
  throw new Error(`${value} is not a simple fraction`)
}

const sameElements = (a: Composition, b: Composition) => {
  const [x, y] = [
    Object.keys(a).sort((a, b) => a.localeCompare(b)),
    Object.keys(b).sort((a, b) => a.localeCompare(b)),
  ]
  return x.length === y.length && x.every((k, i) => k === y[i])
}

/** The only direction, if there is one, of vectors x with rows · x = 0, by Gauss–Jordan elimination. */
function nullVector(rows: Fraction[][]): Fraction[] | undefined {
  const matrix = rows.map((row) => [...row])
  const width = matrix[0]?.length ?? 0
  const pivots: number[] = []
  let r = 0
  for (let c = 0; c < width && r < matrix.length; c++) {
    const p = matrix.findIndex((row, i) => i >= r && !row[c]!.isZero())
    if (p === -1) continue
    ;[matrix[r], matrix[p]] = [matrix[p]!, matrix[r]!]
    const pivot = matrix[r]![c]!
    matrix[r] = matrix[r]!.map((x) => x.divide(pivot))
    for (let i = 0; i < matrix.length; i++) {
      if (i === r || matrix[i]![c]!.isZero()) continue
      const factor = matrix[i]![c]!
      matrix[i] = matrix[i]!.map((x, j) => x.subtract(factor.multiply(matrix[r]![j]!)))
    }
    pivots.push(c)
    r++
  }
  const free = [...Array(width).keys()].filter((c) => !pivots.includes(c))
  if (free.length !== 1) return undefined
  const solution = Array.from({ length: width }, () => new Fraction(0))
  solution[free[0]!] = new Fraction(1)
  pivots.forEach((c, i) => {
    solution[c] = matrix[i]![free[0]!]!.multiply(new Fraction(-1))
  })
  return solution
}

export const isReaction = (value: unknown): value is AnyReaction =>
  typeof value === 'object' && value !== null && brand in value

function asReaction(value: AnyReaction | string): AnyReaction {
  return typeof value === 'string' ? build(value) : value
}

/**
 * A chemical reaction, as students type it or as mhchem writes it:
 * `2H2 + O2 -> 2H2O`, `Ag+(aq) + Cl-(aq) -> AgCl(s)`, `N2 + 3H2 <=> 2NH3`, `Fe^3+ + e- -> Fe^2+`.
 * Coefficients are whole numbers or fractions, `1/2 O2`.
 * Written in the code, it is checked by the compiler, species after species,
 * and its methods only take its own species: `reaction('2H2 + O2 -> 2H2O').coefficient('CO2')` doesn't compile.
 * Only known at run time, it throws on what can't be read: use `parseReaction` to tell why.
 *
 * @example
 * reaction('Fe + O2 -> Fe2O3').balance().toString() // 4Fe + 3O2 -> 2Fe2O3
 */
export function reaction<const S extends string>(
  input: CheckReaction<S>,
): Reaction<SpeciesOf<S>, ReactionElementsOf<S>> {
  return build(input) as unknown as Reaction<SpeciesOf<S>, ReactionElementsOf<S>>
}

/**
 * A reaction from text only known at run time, such as a student's answer:
 * the reaction, or why it can't be read.
 */
export function parseReaction(
  input: string,
): { success: true; reaction: Reaction } | { success: false; issue: ReactionSyntaxIssue } {
  try {
    return { success: true, reaction: build(input) }
  } catch (error) {
    if (error instanceof ReactionSyntaxError)
      return {
        success: false,
        issue: { ...error.issue, description: describeSyntaxIssue(error.issue) },
      }
    throw error
  }
}
