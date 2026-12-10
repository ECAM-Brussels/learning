import { answers, ends, refuses, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { CommonFactor } from './CommonFactor'

describe("CommonFactor's feedback", () => {
  testConversation('a factor too small', () => <CommonFactor expr="6x^2 + 4x" />, [
    answers(CommonFactor, '2'),
    shows('6x^2+4x=2\\cdot\\underbrace\\left(3x^2+2x\\right)'),
    shows('Les termes entre parenthèses ont-ils encore un facteur commun'),
    answers(CommonFactor, '2x'),
    ends(),
  ])

  testConversation('a factor of some terms only', () => <CommonFactor expr="6x^2 + 4x" />, [
    answers(CommonFactor, '2x^2'),
    shows('6x^2+4x=2x^2\\cdot\\underbrace\\left(3+\\frac2x\\right)'),
    shows('2x^2 est-il un facteur de chacun des termes'),
    answers(CommonFactor, '3x'),
    shows('3x est-il un facteur de chacun des termes'),
    answers(CommonFactor, '-2x'),
    ends(),
  ])

  testConversation('a sum, bracketed', () => <CommonFactor expr="6x^2 + 4x" />, [
    answers(CommonFactor, 'x+1'),
    shows('6x^2+4x=\\left(x+1\\right)\\cdot'),
    shows('x+1 est-il un facteur de chacun des termes'),
  ])

  testConversation('0, refused', () => <CommonFactor expr="6x^2 + 4x" />, [
    refuses(CommonFactor, '0', { because: "0 n'est un facteur d'aucun terme" }),
  ])
})
