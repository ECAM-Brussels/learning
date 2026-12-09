import { describe, expect, it } from 'bun:test'

await import('../../../core/src/exercise/test.mocks')
const { factoringSkill, factorsOf, variableOfHighestDegree } = await import('./Factor')

const none = { commonFactor: false, differenceOfSquares: false, perfectSquare: false }

describe('factoringSkill', () => {
  it('takes out a common factor first', () => {
    expect(
      factoringSkill({ ...none, commonFactor: true, perfectSquare: true, variable: 'x' }),
    ).toBe('algebra/factoring/common-factor')
  })

  it('recognises the remarkable identities next', () => {
    expect(factoringSkill({ ...none, differenceOfSquares: true, variable: 'x' })).toBe(
      'algebra/factoring/difference-of-squares',
    )
    expect(factoringSkill({ ...none, perfectSquare: true, variable: undefined })).toBe(
      'algebra/factoring/perfect-square',
    )
  })

  it('falls back on the roots in a variable, or on factoring in general without one', () => {
    expect(factoringSkill({ ...none, variable: 't' })).toBe('algebra/factoring/from-roots')
    expect(factoringSkill({ ...none, variable: undefined })).toBe('algebra/factoring')
  })
})

describe('variableOfHighestDegree', () => {
  it('takes the unknown of highest degree, and none on a tie', () => {
    expect(variableOfHighestDegree(['a', 'x'], [1, 2])).toBe('x')
    expect(variableOfHighestDegree(['x', 'y'], [1, 1])).toBeUndefined()
  })
})

describe('factorsOf', () => {
  it('lists the factors of a product as the student wrote it', () => {
    const square = ['Subtract', ['Power', 'x', 2], 4] as const
    expect(factorsOf(['InvisibleOperator', 2, ['Delimiter', square]])).toEqual([2, square])
    expect(factorsOf(['Multiply', ['Negate', ['Delimiter', 'x']], ['Power', square, 2]])).toEqual([
      'x',
      square,
    ])
  })

  it('takes what is not a product as its own only factor', () => {
    const sum = ['Add', 'x', 1] as const
    expect(factorsOf(sum)).toEqual([sum])
    expect(factorsOf('x')).toEqual(['x'])
  })
})
