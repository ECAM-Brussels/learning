import { answers, ends, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { MakeSquaredBinomial } from './MakeSquaredBinomial'

describe("MakeSquaredBinomial's feedback", () => {
  testConversation('the right term, written out', () => <MakeSquaredBinomial expr="x^2 + 6x" />, [
    answers(MakeSquaredBinomial, '9'),
    shows('En effet, le terme correct est'),
    ends(),
  ])

  testConversation(
    'a wrong term: the identity it would mean, then tried again',
    () => <MakeSquaredBinomial expr="x^2 - 6x" />,
    [
      answers(MakeSquaredBinomial, '36'),
      shows('(x-6)^2'),
      shows('double produit'),
      answers(MakeSquaredBinomial, '9'),
      ends(),
    ],
  )

  testConversation('a half coefficient', () => <MakeSquaredBinomial expr="x^2 + 3x" />, [
    answers(MakeSquaredBinomial, '\\frac{9}{4}'),
    ends(),
  ])
})
