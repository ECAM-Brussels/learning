import { answers, conversation, ends, grade, shows } from '@learning/core/testing'
import { describe, expect, test } from 'bun:test'
import { Representable } from './Representable'

describe('Representable', () => {
  test.each([
    ['\\frac{3}{4}', 'true'],
    ['\\frac{5}{10}', 'true'],
    ['\\frac{1}{3}', 'false'],
    ['\\frac{1}{10}', 'false'],
  ])(
    '%p: a student who answers %p is right, whose denominator in lowest terms is a power of 2',
    async (x, right) => {
      const wrong = right === 'true' ? 'false' : 'true'
      expect(await grade(Representable, { x }, { selection: [right] })).toBe(true)
      expect(await grade(Representable, { x }, { selection: [wrong] })).toBe(false)
    },
  )
})

describe('What a student reads after answering whether a number is representable', () => {
  test(
    'a right answer: the fraction in lowest terms, whose denominator is a power of 2',
    conversation(
      () => <Representable x="\frac{6}{8}" />,
      [
        answers(Representable, 'Vrai'),
        shows('Correct'),
        shows('on obtient \\frac{3}{4}, et le dénominateur 4 est une puissance de 2'),
        ends(),
      ],
    ),
  )

  test(
    'a wrong answer: why its denominator rules it out',
    conversation(
      () => <Representable x="\frac{1}{10}" />,
      [
        answers(Representable, 'Vrai'),
        shows("le dénominateur 10 n'est pas une puissance de 2"),
        shows("n'est pas représentable avec un nombre fini de bits"),
      ],
    ),
  )
})
