import { ELEMENTS, type Element } from './elements'

export { describeFormulaIssue, describeReactionIssue, describeSyntaxIssue } from './describe'
export { ELEMENTS, isElement, type Element } from './elements'
export {
  formula,
  isFormula,
  parseFormula,
  type AnyFormula,
  type Formula,
  type FormulaIssue,
  type FormulaSyntaxIssue,
} from './formula'
export {
  isReaction,
  parseReaction,
  reaction,
  type AnyReaction,
  type Imbalance,
  type Reaction,
  type ReactionIssue,
  type ReactionSyntaxIssue,
  type Side,
  type Term,
} from './reaction'
export type { CheckFormula, CheckReaction, Composition, ElementsOf, State } from './types'

/**
 * An element of the periodic table, by its symbol, which the compiler checks.
 *
 * @example
 * element('Fe') // { symbol: 'Fe', number: 26, name: 'fer', mass: 55.845 }
 */
export function element<const E extends Element>(symbol: E) {
  return { symbol, ...ELEMENTS[symbol] }
}
