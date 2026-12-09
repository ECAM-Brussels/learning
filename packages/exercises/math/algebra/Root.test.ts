import { describe, expect, it } from 'bun:test'

await import('../../../core/src/exercise/test.mocks')
const { rootHint } = await import('./Root')

describe('rootHint', () => {
  const integers = { integers: true, constantIsZero: false, monic: true }

  it('follows the rational root theorem for integer coefficients', () => {
    expect(rootHint(integers)).toBe('divisors')
    expect(rootHint({ ...integers, monic: false })).toBe('fractions')
    expect(rootHint({ ...integers, constantIsZero: true })).toBe('zero')
  })

  it('gives no lead for other coefficients', () => {
    expect(rootHint({ ...integers, integers: false })).toBeNull()
  })
})
