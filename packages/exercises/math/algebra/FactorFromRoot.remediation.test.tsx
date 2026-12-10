import { answers, ends, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { FactorFromRoot } from './FactorFromRoot'

describe("FactorFromRoot's feedback", () => {
  testConversation(
    'a factor that is not 0 at the root, its value calculated step by step',
    () => <FactorFromRoot root="2" variable="x" />,
    [
      answers(FactorFromRoot, '2x+1'),
      shows('en remplaçant x par 2 dans 2x+1, on obtient'),
      shows('2\\cdot2+1&=4+1\\\\&=5\\neq0'),
      answers(FactorFromRoot, 'x-2'),
      ends(),
    ],
  )

  testConversation(
    'a negative root, in parentheses',
    () => <FactorFromRoot root="-1" variable="x" />,
    [
      answers(FactorFromRoot, '2x-1'),
      shows('2\\cdot\\left(-1\\right)-1&=-2-1\\\\&=-3\\neq0'),
      answers(FactorFromRoot, '2x+2'),
      ends(),
    ],
  )

  testConversation('a factor of another degree', () => <FactorFromRoot root="2" variable="x" />, [
    answers(FactorFromRoot, 'x^2-4'),
    shows(
      'Ta réponse est de degré 2 en x, or le facteur associé à une racine est du premier degré',
    ),
  ])
})
