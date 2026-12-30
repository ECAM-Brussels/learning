import { describe, expect, test } from 'bun:test'
import { expr, vector } from './expr'
import { writeLatex } from './substitution'

describe('writeLatex, what tex writes of a value', () => {
  test('a set, in French notation', async () => {
    expect(await writeLatex(expr(']2, 5]', 'set'))).toBe(']2 ; 5]')
  })

  test('a promised value, once it arrives', async () => {
    expect(await writeLatex(Promise.resolve(expr('[0, 1[', 'set')))).toBe('[0 ; 1[')
  })

  test('a vector, as a column', async () => {
    expect(await writeLatex(vector(['1', '2']))).toBe('\\begin{bmatrix}1\\\\2\\end{bmatrix}')
  })

  test('coordinates, as the page writes them', async () => {
    const point = vector(['1', '-2']).coordinates()
    expect(await writeLatex(point, { lang: 'fr' })).toBe('\\left(1\\,;\\,-2\\right)')
    expect(await writeLatex(point, { lang: 'en' })).toBe('\\left(1,\\,-2\\right)')
  })

  test('an expression, as written', async () => {
    expect(await writeLatex(expr('\\frac{1}{2}'))).toBe('\\frac{1}{2}')
  })

  test('MathJSON that is a number or a symbol, not only a list', async () => {
    expect(await writeLatex({ json: 3 })).toBe('3')
    expect(await writeLatex({ json: 'Pi' })).toBe('\\pi')
  })

  test('a variable named after a Greek letter, as the letter, like an expression of it', async () => {
    expect(await writeLatex('theta')).toBe('\\theta')
    expect(await writeLatex('Omega')).toBe('\\Omega')
    expect(await writeLatex('theta')).toBe(await expr('\\theta').latex())
    expect(await writeLatex('x')).toBe('x')
    expect(await writeLatex('thetas')).toBe('thetas')
  })
})
