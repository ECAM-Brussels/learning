import { describe, expect, it } from 'bun:test'

await import('../../../core/src/exercise/test.mocks')
const { identityLetters } = await import('./RemarkableIdentity.step.tsx')

describe('identityLetters', () => {
  it('keeps a and b unless the polynomial uses one of them', () => {
    expect(identityLetters(['x'])).toEqual(['a', 'b'])
    expect(identityLetters(['a', 'x'])).toEqual(['u', 'v'])
    expect(identityLetters(['b', 'u', 'x'])).toEqual(['p', 'q'])
  })
})
