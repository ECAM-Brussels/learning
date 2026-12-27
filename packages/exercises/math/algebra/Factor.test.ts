import { describe, expect, it } from 'bun:test'

await import('../../../core/src/exercise/test.mocks')
const { expr } = await import('@learning/core')
const { FactorData, findTechnique } = await import('./Factor.step.tsx')
const v = await import('valibot')

describe('findTechnique', () => {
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
    expect(await findTechnique(expr(polynomial), variable)).toBe(technique)
  })
})

describe('FactorData', () => {
  const read = (data: object) => JSON.parse(JSON.stringify(v.parse(FactorData, data))) as object

  it('fills in the variable: the one given, or else the only unknown', () => {
    expect(read({ expr: 'x^2 - 5x + 6' })).toMatchObject({ variable: 'x' })
    expect(read({ expr: 'x^2 - (a + 1)x + a', variable: 'x' })).toMatchObject({ variable: 'x' })
    expect(read({ expr: 'x^2 - (a + 1)x + a' })).not.toHaveProperty('variable')
  })

  it('reads an answer saved without the variable as one saved with it', () => {
    const old = { expr: 'x^2 - 5x + 6' }
    expect(read(old)).toEqual(read(read(old)))
  })
})
