import { answers, ends, testConversation } from '@learning/core/testing'
import { describe } from 'bun:test'
import { Expand } from './Expand'

describe("Expand's remediation", () => {
  testConversation('a wrong expansion is asked again', () => <Expand expr="(x + 2)^2" />, [
    answers(Expand, 'x^2 + 4'),
    answers(Expand, 'x^2 + 4x + 4'),
    ends(),
  ])

  testConversation('an answer left factored is asked again', () => <Expand expr="(x + 2)^2" />, [
    answers(Expand, '(x+2)(x+2)'),
    answers(Expand, '4 + 4x + x^2'),
    ends(),
  ])
})
