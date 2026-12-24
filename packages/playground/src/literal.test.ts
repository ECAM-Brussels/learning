import { describe, expect, test } from 'bun:test'
import { readLiteral, TexLiteral } from './literal'

describe('An attribute written as a value', () => {
  test.each([
    ['2', 2],
    ['-1.5', -1.5],
    ['"x^2"', 'x^2'],
    ['`x^2`', 'x^2'],
    ['true', true],
    ['[1, "b", [false]]', [1, 'b', [false]]],
    ['{ a: 1, "b-c": [2], 3: null }', { a: 1, 'b-c': [2], 3: null }],
  ])('%s is read as it is written', (code, value) => {
    expect(readLiteral(code)).toEqual({ value })
  })

  test('a tex template without values is a formula, displayed if tex.display', () => {
    expect(readLiteral('tex`\\frac{1}{2}`')).toEqual({ value: new TexLiteral('\\frac{1}{2}') })
    expect(readLiteral('{ A: tex.display`x^2` }')).toEqual({
      value: { A: new TexLiteral('x^2', true) },
    })
  })
})

describe('An attribute that would run code', () => {
  test.each([
    'alert(1)',
    '() => 1',
    'fetch("/_server")',
    'window.location',
    '[...items]',
    '{ ...rest }',
    '{ [key]: 1 }',
    '{ get a() { return 1 } }',
    '`${document.cookie}`',
    'tex`${x}`',
    'other`x`',
    '1; alert(1)',
    '1 + 1',
    '/a/',
    '{ a }',
  ])('%s is refused, never run', (code) => {
    const read = readLiteral(code)
    expect('error' in read && read.error).toContain('telles quelles')
  })
})
