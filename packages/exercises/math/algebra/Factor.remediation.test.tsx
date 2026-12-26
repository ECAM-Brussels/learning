import {
  answers,
  asks,
  ends,
  refuses,
  shows,
  testConversation,
  testFeedback,
} from '@learning/core/testing'
import { describe } from 'bun:test'
import { CommonFactor } from './CommonFactor'
import { Factor } from './Factor'
import { FactorFromRoot } from './FactorFromRoot'
import { Quotient } from './Quotient'
import { RemarkableIdentity } from './RemarkableIdentity'
import { Root } from './Root'

testFeedback(Factor)

describe("Factor's remediation", () => {
  testConversation(
    'a root, its factor, then the quotient, before factoring again',
    () => <Factor expr="x^2 - 5x + 6" />,
    [
      answers(Factor, '(x+2)(x+3)'),
      shows("Ta réponse n'est pas égale à x^2 - 5x + 6"),
      shows('\\left(x+2\\right)\\left(x+3\\right)&=x\\cdot x+x\\cdot3+2\\cdot x+2\\cdot3'),
      shows('Il y a un lien fort entre la factorisation de x^2 - 5x + 6 et ses racines'),
      asks(Root, 'Détermine une racine de x^2 - 5x + 6'),
      answers(Root, '1'),
      shows('essaie ses diviseurs'),
      answers(Root, '2'),
      shows('2 annule bien x^2 - 5x + 6 : cette racine donne un premier facteur.'),
      answers(FactorFromRoot, 'x-2'),
      shows("Il reste l'autre facteur : celui qui, multiplié par \\left(x - 2\\right), redonne"),
      refuses(Quotient, '\\frac{x^2-5x+6}{x-2}', { because: 'Il faut un polynôme' }),
      answers(Quotient, 'x-3'),
      shows('Tu as un facteur et le quotient'),
      answers(Factor, '(x-2)(x-3)'),
      ends(),
    ],
  )

  testConversation('a common factor, then the quotient', () => <Factor expr="6x^2 + 4x" />, [
    answers(Factor, '2x(3x+4)'),
    shows('Les termes de 6x^2 + 4x ont un facteur commun'),
    answers(CommonFactor, '2x'),
    answers(Quotient, '3x+2'),
    shows('utilise-les pour factoriser 6x^2 + 4x'),
    asks(Factor),
  ])

  testConversation('a difference of squares', () => <Factor expr="x^2 - 9" />, [
    answers(Factor, '(x-9)(x+1)'),
    shows(
      'x^2 - 9 est une différence de deux carrés, et a^2 - b^2 = \\left(a - b\\right)\\left(a + b\\right)',
    ),
    shows('x^2 - 9 = a^2 - b^2'),
    answers(RemarkableIdentity, { a: 'x', b: '9' }),
    shows('a^2-b^2&=x^2-9^2\\\\&=x^2-81'),
    shows('Ton a convient, mais b^2 = 81, et il faut b^2 = 9.'),
    answers(RemarkableIdentity, { a: 'x', b: '3' }),
    shows("Avec ces a et b, utilise l'identité pour factoriser x^2 - 9"),
    asks(Factor),
  ])

  testConversation('a perfect square', () => <Factor expr="x^2 - 6x + 9" />, [
    answers(Factor, '(x-3)(x+3)'),
    shows('x^2 - 6x + 9 est un carré parfait, et a^2 + 2ab + b^2 = \\left(a + b\\right)^2'),
    answers(RemarkableIdentity, { a: 'x', b: '3' }),
    shows('a^2 et b^2 conviennent, mais 2ab = 6x, et il faut -6x'),
    answers(RemarkableIdentity, { a: '3', b: 'x' }),
    shows('a^2 et b^2 conviennent'),
    answers(RemarkableIdentity, { a: 'x', b: '-3' }),
    shows("Avec ces a et b, utilise l'identité"),
    answers(Factor, '(x-3)^2'),
    ends(),
  ])

  testConversation(
    'a factor of the answer that can still be factored is factored first',
    () => <Factor expr="x^3 - x" />,
    [
      answers(Factor, 'x(x^2-1)'),
      shows('le facteur x^2-1 peut encore être factorisé'),
      asks(Factor, "l'expression suivante : x^2-1"),
    ],
  )
})

describe("RemarkableIdentity's diagnosis", () => {
  testConversation(
    'a wrong square, and a and b swapped',
    () => <RemarkableIdentity expr="4x^2 - 9" identity="a^2 - b^2" />,
    [
      answers(RemarkableIdentity, { a: 'x', b: '3' }),
      shows('Ton b convient, mais a^2 = x^2, et il faut a^2 = 4x^2.'),
      answers(RemarkableIdentity, { a: '3', b: '2x' }),
      shows('Tes a et b sont échangés'),
      answers(RemarkableIdentity, { a: '2x', b: '3' }),
      ends(),
    ],
  )
})
