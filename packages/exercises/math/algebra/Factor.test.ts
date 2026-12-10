import { describe, expect, it } from 'bun:test'

await import('../../../core/src/exercise/test.mocks')
const { expr } = await import('@learning/core')
const { techniqueFor } = await import('./Factor')

describe('techniqueFor', () => {
  it.each([
    ['2x^2 - 8', 'x', 'algebra/factoring/common-factor'],
    ['x^2 - 9', 'x', 'algebra/factoring/difference-of-squares'],
    ['4x^2 - 9', undefined, 'algebra/factoring/difference-of-squares'],
    ['x^2 - 6x + 9', 'x', 'algebra/factoring/perfect-square'],
    ['x^2 + 9', 'x', 'algebra/factoring/from-roots'],
    ['x^2 - 5x + 6', 'x', 'algebra/factoring/from-roots'],
    ['x^2 - 5x + 6', undefined, 'algebra/factoring'],
    ['6x^2', 'x', 'algebra/factoring/from-roots'],
  ] as const)('%p in %p calls for %p', async (polynomial, variable, technique) => {
    expect(await techniqueFor(expr(polynomial), variable)).toBe(technique)
  })
})
