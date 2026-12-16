import { describe, expect, test } from 'bun:test'
import { readStaticTex } from './config'

describe('formulas rendered as the page is built', () => {
  test('a tex template without values is displayed as tex displays it', () => {
    expect(readStaticTex('tex`3{,}14`')).toEqual({ latex: '3{,}14', displayMode: false })
    expect(readStaticTex(' tex`\\frac{a}{b}` ')).toEqual({
      latex: '\\frac{a}{b}',
      displayMode: false,
    })
    expect(readStaticTex('tex.display`x^2`')).toEqual({ latex: 'x^2', displayMode: true })
    expect(readStaticTex('tex`a \\\\\nb`')).toEqual({ latex: 'a \\\\\nb', displayMode: true })
    expect(readStaticTex('tex.inline`a`')).toEqual({ latex: 'a', displayMode: false })
    expect(readStaticTex('tex.inline`a +\nb`')).toEqual({ latex: 'a +\nb', displayMode: false })
    expect(readStaticTex('tex`\\$5`')).toEqual({ latex: '\\$5', displayMode: false })
  })

  test('a template with values waits for the browser, which computes them', () => {
    expect(readStaticTex('tex`f(x) = ${f}`')).toBeUndefined()
    expect(readStaticTex('tex.steps(lines)')).toBeUndefined()
    expect(readStaticTex('tex`a` + tex`b`')).toBeUndefined()
    expect(readStaticTex('other`x`')).toBeUndefined()
  })
})
