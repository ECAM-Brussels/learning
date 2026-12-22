import { grade } from '@learning/core/testing'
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
