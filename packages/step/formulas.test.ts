import { describe, expect, test } from 'bun:test'
import { writeValues } from './src/operators'
import { writeTyped } from './src/quantities'

const write = (code: string) => {
  const { code: written, mistakes } = writeValues(code)
  expect(mistakes).toEqual([])
  return written
}
/** What the compiler says of its only mistake. */
const refuse = (code: string) => {
  const { mistakes } = writeValues(code)
  expect(mistakes).toHaveLength(1)
  return mistakes[0]!.message
}

describe('a formula in the code of a step takes values with #', () => {
  test('each as a symbol that the value fills, never as text', () => {
    expect(write('$\\sin(#a x)$')).toBe('$expr($tex.raw`\\sin({v_{1}} x)`).fill({ v_1: a, })')
  })

  test('the same value by the same symbol, several at once', () => {
    expect(write('$\\frac{#a x + #b}{#a}$')).toBe(
      '$expr($tex.raw`\\frac{{v_{1}} x + {v_{2}}}{{v_{1}}}`).fill({ v_1: a, v_2: b, })',
    )
  })

  test('with what is read or computed from it, as in a text', () => {
    expect(write('$\\sin(#a.expand() + #a.diff())$')).toBe(
      '$expr($tex.raw`\\sin({v_{1}} + {v_{2}})`).fill({ v_1: a.expand(), v_2: a.diff(), })',
    )
    expect(write('$x^#(a + b)$')).toContain('.fill({ v_1: ($operators.add(a, b)), })')
  })

  test('by a symbol that the formula does not write itself', () => {
    expect(write('$v_1 + v_{2} + #a$')).toContain('{v_{3}}`).fill({ v_3: a, })')
  })

  test('in a bound or the base of a logarithm', () => {
    expect(write('$\\int_#a^#b x dx$')).toContain('\\int_{v_{1}}^{v_{2}} x dx')
    expect(write('$\\log_{#b}(x)$')).toContain('.fill(')
    expect(write('$\\sum_{k=#a}^{#b} k$')).toContain('.fill(')
    expect(write('$\\lim_{x \\to #a} x$')).toContain('.fill(')
  })

  test('but not where it wants a name: an index, or the variable of an integral, a derivative, a sum or a limit', () => {
    for (const formula of ['$x_#i$', '$x_{#i}$', '$x_{i + #(j)}$', '$\\alpha_{#i}$'])
      expect(refuse(formula)).toContain('an index is a part of a name')
    for (const formula of [
      '$\\int x d#x$',
      '$\\frac{d}{d#x} x^2$',
      '$\\sum_{#k = 1}^{3} k$',
      '$\\lim_{#x \\to 0} x$',
    ])
      expect(refuse(formula)).toContain('the name of a variable')
  })

  test('nor in what a student types, nor without a value, and \\# is the sign', () => {
    expect(writeTyped('{ attempt: $#a x$ }').mistakes).toEqual([
      { message: expect.stringContaining('as a student types it') as string, at: 12 },
    ])
    expect(refuse('$# + 1$')).toContain('A # starts a value')
    expect(write('$\\# x$')).toBe('$expr($tex.raw`\\# x`)')
  })

  test('each value keeps its place in the file, for the editor, and the others theirs', () => {
    const code = 'attempt == $\\sin(#a x + #b)$ + c'
    const written = writeValues(code)
    const place = (name: string) =>
      written.toInput(written.code.search(new RegExp(`\\b${name}\\b`)))
    expect(place('a')).toBe(code.indexOf('#a') + 1)
    expect(place('b')).toBe(code.indexOf('#b') + 1)
    expect(written.toInput(written.code.lastIndexOf('c'))).toBe(code.length - 1)
  })
})
