import { answers, asks, ends, refuses, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { CommonFactor } from './CommonFactor'
import { Factor } from './Factor'
import { FactorFromRoot } from './FactorFromRoot'
import { Quotient } from './Quotient'
import { RemarkableIdentity } from './RemarkableIdentity'
import { Root } from './Root'

describe("Factor's remediation", () => {
  testConversation(
    'a root, its factor, then the quotient, before factoring again',
    () => <Factor expr="x^2 - 5x + 6" />,
    [
      answers('(x+2)(x+3)'),
      shows("Ta réponse n'est pas égale à x^2 - 5x + 6"),
      asks(Root, 'Détermine une racine de x^2 - 5x + 6'),
      answers('1'),
      shows('essaie ses diviseurs'),
      answers('2'),
      asks(FactorFromRoot),
      answers('x-2'),
      asks(Quotient),
      refuses('\\frac{x^2-5x+6}{x-2}', { because: 'Il faut un polynôme' }),
      answers('x-3'),
      asks(Factor),
      answers('(x-2)(x-3)'),
      ends(),
    ],
  )

  testConversation('a common factor, then the quotient', () => <Factor expr="6x^2 + 4x" />, [
    answers('2x(3x+4)'),
    asks(CommonFactor),
    answers('2x'),
    asks(Quotient),
    answers('3x+2'),
    asks(Factor),
  ])

  testConversation('a difference of squares', () => <Factor expr="x^2 - 9" />, [
    answers('(x-9)(x+1)'),
    asks(RemarkableIdentity),
    shows('x^2 - 9 = a^2 - b^2'),
    answers({ a: 'x', b: '9' }),
    shows('a^2 - b^2 = x^2 - 81'),
    answers({ a: 'x', b: '3' }),
    asks(Factor),
  ])

  testConversation(
    'a factor of the answer that can still be factored is factored first',
    () => <Factor expr="x^3 - x" />,
    [
      answers('x(x^2-1)'),
      shows('le facteur x^2-1 peut encore être factorisé'),
      asks(Factor, "l'expression suivante : x^2-1"),
    ],
  )
})
