import { describe, expect, test } from 'bun:test'

await import('./test.helpers')
const { writeLatex } = await import('../../../../packages/core/src/substitution')
const { scaleFactorTo, writtenDot } = await import('./_vectors')

const squeeze = (latex: string | number) => String(latex).replace(/\s+/g, '')

describe('scaleFactorTo', () => {
  test('gives the λ for which y = λx, exactly', async () => {
    expect(await scaleFactorTo(['2', '-4'], ['-3', '6'])!.isEqual('-\\frac{3}{2}')).toBe(true)
    expect(await scaleFactorTo(['0', '2'], ['0', '-6'])!.isEqual(-3)).toBe(true)
  })

  test('refuses what is not a whole number, rather than guess', () => {
    expect(() => scaleFactorTo(['a', 'b'], ['b', 'a'])).toThrow(/whole numbers/)
  })

  test('gives nothing when there is no such λ', () => {
    expect(scaleFactorTo(['1', '2'], ['2', '1'])).toBeUndefined()
    expect(scaleFactorTo(['0', '0'], ['1', '2'])).toBeUndefined()
    expect(scaleFactorTo(['1', '0'], ['1', '1'])).toBeUndefined()
  })
})

describe('writtenDot', () => {
  test('writes the products out, negative numbers in parentheses', async () => {
    const written = writtenDot(['1', '3'], ['5', '-2'])
    expect(squeeze(await writeLatex(written))).toBe('1\\cdot5+3\\cdot\\left(-2\\right)')
    expect(await written.isEqual(-1)).toBe(true)
  })

  test('writes a vector with itself as a sum of squares', async () => {
    const written = writtenDot(['-1', '2'], ['-1', '2'])
    expect(squeeze(await writeLatex(written))).toBe('\\left(-1\\right)^2+2^2')
    expect(await written.isEqual(5)).toBe(true)
  })
})
