import { describe, expect, it } from 'bun:test'

await import('../../../core/src/exercise/test.mocks')
const { factoringSkill } = await import('./Factor')

describe('factoringSkill', () => {
  it('takes out a common factor first', () => {
    expect(factoringSkill([0, 4, 6])).toBe('algebra/factoring/common-factor')
    expect(factoringSkill([2, 4, 2])).toBe('algebra/factoring/common-factor')
  })

  it('recognises the remarkable identities', () => {
    expect(factoringSkill([-9, 0, 1])).toBe('algebra/factoring/difference-of-squares')
    expect(factoringSkill([1, -2, 1])).toBe('algebra/factoring/perfect-square')
  })

  it('falls back on the roots', () => {
    expect(factoringSkill([6, -5, 1])).toBe('algebra/factoring/from-roots')
    expect(factoringSkill([-6, 11, -6, 1])).toBe('algebra/factoring/from-roots')
    expect(factoringSkill([0.5, 1.5, 1])).toBe('algebra/factoring/from-roots')
  })

  it('leaves to factoring in general what it cannot tell', () => {
    expect(factoringSkill([Number.NaN, 0, 1])).toBe('algebra/factoring')
    expect(factoringSkill([0, 0, 1])).toBe('algebra/factoring')
  })
})
