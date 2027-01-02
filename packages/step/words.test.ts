import { describe, expect, test } from 'bun:test'
import { splitConditions, writeWords } from './src/words'

describe('an option that is right under a condition', () => {
  const write = (code: string) => {
    const { code: written, mistakes } = writeWords(code)
    expect(mistakes).toEqual([])
    return written
  }
  const refuse = (code: string) => {
    const [mistake] = writeWords(code).mistakes
    return { message: mistake?.message, at: code.slice(mistake?.at) }
  }

  test('is the answer compared with each option, so that TypeScript checks them all', () => {
    expect(write('attempt is dependent if areDependent else independent')).toBe(
      "(areDependent ? attempt === 'dependent' : attempt === 'independent')",
    )
  })

  test('may be one of several, each with its condition', () => {
    expect(write('attempt is positive if x > 0 else negative if (x < 0) else zero')).toBe(
      "(x > 0 ? attempt === 'positive' : (x < 0) ? attempt === 'negative' : attempt === 'zero')",
    )
  })

  test('takes a condition written in words, and joins others in brackets', () => {
    expect(write('(attempt is a if x is missing or not y else b) and ready')).toBe(
      "((x == null || !y ? attempt === 'a' : attempt === 'b')) && ready",
    )
  })

  test('is a single condition, whatever joins those of its if', () => {
    const code = 'attempt is a if x and y else b'
    expect(splitConditions(code)).toEqual([{ text: code, start: 0 }])
  })

  test('reports an option at its name, from its first letter to its last', () => {
    const code = 'attempt is a if x else typo'
    const { code: written, toInput } = writeWords(code)
    expect(toInput(written.lastIndexOf('attempt'))).toBe(code.indexOf('typo'))
    expect(toInput(written.length - 1)).toBe(code.length)
  })

  test('needs the option that is right otherwise', () => {
    const message = 'Write the option that is right otherwise: `attempt is a if … else …`'
    expect(refuse('attempt is a if x')).toEqual({ message, at: 'if x' })
    expect(refuse('attempt is a if x else')).toEqual({ message, at: 'else' })
    expect(refuse('attempt is a if x else b.c')).toEqual({ message, at: 'else b.c' })
  })

  test('follows `is` alone', () => {
    expect(refuse('attempt is not a if x else b').message).toContain(
      'Only an answer `is` an option',
    )
    expect(refuse('not attempt is a if x else b').message).toContain('Write brackets after `not`')
  })
})
