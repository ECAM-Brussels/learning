import { answers, ends, shows, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { CompleteSquare } from '../algebra/CompleteSquare'
import { ParabolaVertex } from './ParabolaVertex'

describe("ParabolaVertex's remediation", () => {
  testConversation(
    'the vertex at once, explained by the completed square',
    () => <ParabolaVertex expr="x^2 - 6x + 2" />,
    [answers(ParabolaVertex, { x: '3', y: '-7' }), shows('en complétant le carré'), ends()],
  )

  testConversation(
    'a wrong y only: said so, then tried again',
    () => <ParabolaVertex expr="x^2 - 6x + 2" />,
    [
      answers(ParabolaVertex, { x: '3', y: '2' }),
      shows('La translation en x est correcte, mais pas celle en y'),
      answers(ParabolaVertex, { x: '3', y: '-7' }),
      ends(),
    ],
  )

  testConversation(
    'both wrong: the square completed, then the same question about it',
    () => <ParabolaVertex expr="x^2 - 6x + 2" />,
    [
      answers(ParabolaVertex, { x: '-3', y: '2' }),
      shows("je te propose d'abord l'exercice suivant"),
      answers(CompleteSquare, '(x - 3)^2 - 7'),
      shows('Tu as bien complété le carré'),
      answers(ParabolaVertex, { x: '3', y: '-7' }),
      ends(),
    ],
  )

  testConversation(
    'both wrong about a completed square: said so, then tried again',
    () => <ParabolaVertex expr="(x - 3)^2 - 7" />,
    [
      answers(ParabolaVertex, { x: '-3', y: '7' }),
      shows('Les deux translations sont fausses'),
      answers(ParabolaVertex, { x: '3', y: '-7' }),
      ends(),
    ],
  )
})
