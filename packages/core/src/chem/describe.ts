import { ELEMENTS, type Element } from './elements'
import type { FormulaIssue, FormulaSyntaxIssue } from './formula'
import type { ReactionIssue, ReactionSyntaxIssue, Side } from './reaction'

// Feedback for students, in French: whatever the expected answer, it never gives it away.

/** "de fer", "d'oxygène". */
const of = (symbol: Element) => {
  const name = ELEMENTS[symbol].name
  return /^[aeiouyhéèêâîô]/i.test(name) ? `d'${name}` : `de ${name}`
}

const number = (n: number) => n.toLocaleString('fr-BE')

const atoms = (n: number, symbol: Element) =>
  `${number(n)} atome${Math.abs(n) > 1 ? 's' : ''} ${of(symbol)}`

const sideName = (side: Side) => (side === 'reactants' ? 'les réactifs' : 'les produits')

/** Why a formula or a reaction can't be read, for the student who typed it. */
export function describeSyntaxIssue(issue: FormulaSyntaxIssue | ReactionSyntaxIssue): string {
  switch (issue.code) {
    case 'empty':
      return 'La formule est vide.'
    case 'unknown-element':
      return `« ${issue.symbol} » n'est pas un élément.`
    case 'lowercase':
      return issue.suggestions.length > 0
        ? `Un symbole d'élément commence par une majuscule : vouliez-vous écrire ${issue.suggestions.join(' ou ')} ?`
        : `Un symbole d'élément commence par une majuscule, pas par « ${issue.text} ».`
    case 'unexpected':
      return `Le caractère « ${issue.character} » est inattendu.`
    case 'brackets':
      return 'Les parenthèses ou les crochets ne se referment pas.'
    case 'leading-number':
      return "Une formule ne commence pas par un nombre : le coefficient appartient à l'équation."
    case 'zero':
      return "Un nombre d'atomes ne commence pas par 0, le chiffre zéro : vouliez-vous écrire la lettre O ?"
    case 'arrow':
      return 'Il faut une seule flèche, ->, entre les réactifs et les produits.'
    case 'empty-side':
      return `Il manque ${sideName(issue.side)}.`
    case 'coefficient':
      return `Le coefficient de « ${issue.term} » doit être un nombre entier positif, ou une fraction.`
    case 'formula':
      return `Dans « ${issue.term} » : ${describeSyntaxIssue(issue.issue)}`
  }
}

/** How a formula differs from the expected one, for the student who wrote it: only that it does, without an issue. */
export function describeFormulaIssue(issue: FormulaIssue | undefined): string {
  if (!issue) return "Cette formule n'est pas la bonne."
  switch (issue.code) {
    case 'case':
      return 'Attention aux majuscules et aux minuscules : elles changent les éléments.'
    case 'charge-without-caret':
      return 'Écrivez la charge après un ^, comme dans Fe^3+ : sans lui, le nombre est lu comme un indice.'
    case 'writing':
      return "Les atomes sont les bons, mais la formule ne s'écrit pas ainsi."
    case 'composition':
      return (
        Object.entries(issue.differences) as [Element, { written: number; expected: number }][]
      )
        .map(([symbol, { written, expected }]) =>
          written === 0
            ? `Il manque l'élément ${ELEMENTS[symbol].name}.`
            : expected === 0
              ? `L'élément ${ELEMENTS[symbol].name} ne devrait pas y figurer.`
              : `Le nombre d'atomes ${of(symbol)} n'est pas le bon.`,
        )
        .join(' ')
    case 'charge':
      return issue.expected === 0
        ? "Cette espèce n'est pas chargée."
        : issue.written === 0
          ? 'Il manque la charge.'
          : "La charge n'est pas la bonne."
    case 'state':
      return issue.written === undefined
        ? "Il manque l'état physique, comme (aq)."
        : "L'état physique n'est pas le bon."
  }
}

/** How a reaction differs from the expected one, for the student who wrote it: only that it does, without an issue. */
export function describeReactionIssue(issue: ReactionIssue | undefined): string {
  if (!issue) return "Cette équation n'est pas la bonne."
  switch (issue.code) {
    case 'missing-species':
      return `Il manque une espèce parmi ${sideName(issue.side)}.`
    case 'extra-species':
      return `${issue.species} ne participe pas à la réaction.`
    case 'wrong-side':
      return `${issue.species} n'est pas du bon côté de la flèche.`
    case 'changed-formula':
      return `On équilibre avec les coefficients, sans changer les formules : ${issue.written} n'est pas la bonne formule.`
    case 'writing':
      return `${issue.written} contient les bons atomes, mais ne s'écrit pas ainsi.`
    case 'unbalanced': {
      const { elements, charge } = issue.imbalance
      const lines = (
        Object.entries(elements) as [Element, { reactants: number; products: number }][]
      ).map(
        ([symbol, { reactants, products }]) =>
          `Il y a ${atoms(reactants, symbol)} à gauche, mais ${number(products)} à droite.`,
      )
      if (charge)
        lines.push(
          `La charge totale vaut ${number(charge.reactants)} à gauche, mais ${number(charge.products)} à droite.`,
        )
      return lines.join(' ')
    }
    case 'coefficients':
      return "L'équation est équilibrée, mais pas avec les coefficients attendus."
    case 'fractional':
      return 'Les coefficients doivent être des nombres entiers.'
    case 'not-simplest':
      return `Les coefficients peuvent encore être divisés par ${issue.factor}.`
    case 'state':
      return issue.written === undefined
        ? `Il manque l'état physique de ${issue.species}.`
        : `L'état physique de ${issue.species} n'est pas le bon.`
  }
}
