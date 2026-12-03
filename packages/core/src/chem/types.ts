import type { Element } from './elements'

// Formulas written in the code are checked by the compiler, with the same rules as the parser at run time:
// `formula('Xx2')` doesn't compile, and `formula('H2O').elements` has exactly the keys H and O.
// Strings only known at run time, such as a student's answer, are typed `string` and checked by the parser.

type Upper =
  | 'A'
  | 'B'
  | 'C'
  | 'D'
  | 'E'
  | 'F'
  | 'G'
  | 'H'
  | 'I'
  | 'J'
  | 'K'
  | 'L'
  | 'M'
  | 'N'
  | 'O'
  | 'P'
  | 'Q'
  | 'R'
  | 'S'
  | 'T'
  | 'U'
  | 'V'
  | 'W'
  | 'X'
  | 'Y'
  | 'Z'
type Lower = Lowercase<Upper>
type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
type Subscript = '₀' | '₁' | '₂' | '₃' | '₄' | '₅' | '₆' | '₇' | '₈' | '₉'
type Superscript = '⁰' | '¹' | '²' | '³' | '⁴' | '⁵' | '⁶' | '⁷' | '⁸' | '⁹' | '⁺' | '⁻'
/** What a formula may hold besides element symbols and its state. */
type Other =
  | Digit
  | Subscript
  | Superscript
  | '('
  | ')'
  | '['
  | ']'
  | '{'
  | '}'
  | '^'
  | '_'
  | '+'
  | '-'
  | '−'
  | '·'
  | '•'
  | '∙'
  | '.'
  | '*'
  | ' '

/** The physical state that may end a species: solid, liquid, gas, or dissolved in water. */
export type State = 's' | 'l' | 'g' | 'aq'

type FormulaError<Message extends string> = { error: Message }

type Scan<S extends string, Found extends Element> = S extends '' | `(${State})`
  ? Found
  : S extends `${infer C}${infer Rest}`
    ? C extends Upper
      ? Rest extends `${infer D extends Lower}${infer After}`
        ? `${C}${D}` extends Element
          ? Scan<After, Found | `${C}${D}`>
          : FormulaError<`Unknown element "${C}${D}"`>
        : C extends Element
          ? Scan<Rest, Found | C>
          : FormulaError<`Unknown element "${C}"`>
      : C extends Lower
        ? FormulaError<`An element symbol starts with a capital letter, not "${C}"`>
        : C extends Other
          ? Scan<Rest, Found>
          : FormulaError<`Unexpected "${C}"`>
    : Found

type Electron = 'e-' | 'e^-' | 'e^{-}' | 'e⁻'

/** The elements of a formula, as a union of symbols, or a `FormulaError`. */
type ParseFormula<S extends string> = S extends ''
  ? FormulaError<'Empty formula'>
  : S extends Electron | `${Electron}(${State})`
    ? never
    : S extends `${Digit}${string}`
      ? FormulaError<`A formula doesn't start with a number: "${S}"`>
      : S extends `${string}${Upper | Lower | ')' | ']' | '·' | '.' | '*'}0${string}`
        ? FormulaError<`A number of atoms doesn't start with 0, the digit: "${S}"`>
        : Scan<S, never>

/** `S` when it is a valid formula, or a string literal saying what is wrong, to read in the compiler's error. */
export type CheckFormula<S extends string> = string extends S
  ? S
  : FormulaMessage<ParseFormula<S>> extends never
    ? S
    : FormulaMessage<ParseFormula<S>>

// The electron has no elements: its parse is `never`, which must not read as an error.
type FormulaMessage<Parsed> = [Parsed] extends [never]
  ? never
  : Parsed extends FormulaError<infer Message>
    ? Message
    : never

/** The elements of the formula `S`, all of them when `S` is only known at run time. */
export type ElementsOf<S extends string> = string extends S
  ? Element
  : ParseFormula<S> extends FormulaError<string>
    ? never
    : ParseFormula<S>

/**
 * The number of atoms of each element:
 * for a formula written in the code, exactly its elements;
 * otherwise, any element, which may be absent.
 */
export type Composition<E extends Element = Element> = [Element] extends [E]
  ? Readonly<Partial<Record<Element, number>>>
  : Readonly<Record<E, number>>

type Side<S extends string> = S extends `${infer Term} + ${infer Rest}`
  ? [Term, ...Side<Rest>]
  : [S]

type Sides<S extends string> = S extends `${infer L} -> ${infer R}`
  ? [Side<L>, Side<R>]
  : S extends `${infer L} → ${infer R}`
    ? [Side<L>, Side<R>]
    : S extends `${infer L} <=> ${infer R}`
      ? [Side<L>, Side<R>]
      : S extends `${infer L} ⇌ ${infer R}`
        ? [Side<L>, Side<R>]
        : never

/** A term without its coefficient, such as `2`, `3/2` or `2 `: the species itself. */
export type StripCoefficient<S extends string> = S extends `${Digit | '/' | ' '}${infer Rest}`
  ? StripCoefficient<Rest>
  : S

type TermError<Term extends string> =
  StripCoefficient<Term> extends `${string}+${Upper | Digit}${string}`
    ? `Write " + ", with spaces, between the species of "${Term}"`
    : [FormulaMessage<ParseFormula<StripCoefficient<Term>>>] extends [never]
      ? never
      : `In "${Term}": ${FormulaMessage<ParseFormula<StripCoefficient<Term>>>}`

type FirstError<Terms extends string[]> = Terms extends [
  infer Term extends string,
  ...infer Rest extends string[],
]
  ? [TermError<Term>] extends [never]
    ? FirstError<Rest>
    : TermError<Term>
  : never

type ReactionError<S extends string> = [Sides<S>] extends [never]
  ? 'Write the arrow " -> ", with spaces, between the reactants and the products'
  : FirstError<[...Sides<S>[0], ...Sides<S>[1]]>

/** `S` when it is a valid reaction, or a string literal saying what is wrong. */
export type CheckReaction<S extends string> = string extends S
  ? S
  : [ReactionError<S>] extends [never]
    ? S
    : ReactionError<S>

/** The species of the reaction `S`, without their coefficients: any string when `S` is only known at run time. */
export type SpeciesOf<S extends string> = string extends S
  ? string
  : StripCoefficient<[...Sides<S>[0], ...Sides<S>[1]][number]>

/** The elements of the reaction `S`. */
export type ReactionElementsOf<S extends string> = string extends S
  ? Element
  : ElementsOf<SpeciesOf<S>>
