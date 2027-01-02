import { describe, expect, test } from 'bun:test'
import { expr } from './expr'
import { areEqual, writeResult } from './local'

const compare = (a: string, b: string) => areEqual(expr(a).json, expr(b).json)

describe('an answer equal to the expected one is recognised in the browser', () => {
  test.each([
    ['(x + 1)^2', 'x^2 + 2x + 1'],
    ['\\frac{6}{4}', '\\frac{3}{2}'],
    ['0.5', '\\frac{1}{2}'],
    ['3\\frac{1}{2}', '\\frac{3}{2}'],
    ['\\sin(x)^2 + \\cos(x)^2', '1'],
    ['\\sqrt{12}', '2\\sqrt{3}'],
    ['e^{x + 1}', 'e \\cdot e^x'],
  ])('%s = %s', (a, b) => {
    expect(compare(a, b)).toBe(true)
  })

  test('a derivative, and its value at a point', () => {
    expect(areEqual(expr('\\sin(3x)').diff().json, expr('3\\cos(3x)').json)).toBe(true)
    expect(areEqual(expr('x^3').diff().subs({ x: 2 }).json, 12)).toBe(true)
  })
})

test('two different fractions or decimals are told apart in the browser', () => {
  expect(compare('\\frac{1}{3}', '0.333')).toBe(false)
  expect(compare('-0.5', '0.5')).toBe(false)
})

describe('what holds only for some values is left to SymAPI', () => {
  test.each([
    ['\\ln(x^2)', '2\\ln(x)'],
    ['\\ln(x y)', '\\ln(x) + \\ln(y)'],
    ['\\sqrt{x^2}', 'x'],
    ['(-1)^{\\frac{2}{3}}', '1'],
  ])('%s and %s', (a, b) => {
    expect(compare(a, b)).toBeUndefined()
  })
})

describe('a wrong answer is recognised in the browser, from its values', () => {
  test.each([
    ['x^2 + 1', 'x^2'],
    ['2\\cos(2x)', '-2\\cos(2x)'],
    ['\\ln(x + y)', '\\ln(x) + \\ln(y)'],
    ['\\sqrt{x^2 + 1}', 'x + 1'],
    ['\\sqrt{2}', '1.414'],
  ])('%s is not %s', (a, b) => {
    expect(compare(a, b)).toBe(false)
  })
})

test('a decimal too close to tell is left to SymAPI', () => {
  expect(compare('\\sqrt{2}', '1.41421356')).toBeUndefined()
})

test('what has no value, or no end, is left to SymAPI', () => {
  expect(compare('\\frac{1}{0}', '\\frac{2}{0}')).toBeUndefined()
  expect(compare('\\infty', '\\infty')).toBeUndefined()
})

test('a right answer with the root of a negative number is not refused', () => {
  const [a, b] = ['\\frac{1}{\\sqrt{x - 9}}', '\\frac{\\sqrt{x - 9}}{x - 9}']
  expect(compare(a, b)).not.toBe(false)
  expect(compare('\\frac{1}{\\sqrt{-2}}', '\\frac{\\sqrt{-2}}{-2}')).not.toBe(false)
})

test('a long computation is left to SymAPI, so that the page does not freeze', () => {
  expect(compare('(x + 1)^{40}', '(1 + x)^{39}(x + 1)')).toBeUndefined()
})

describe('the result of an operation shows without asking SymAPI', () => {
  test('an expansion and the derivative of a polynomial', () => {
    expect(writeResult(expr('(x + 1)^2').expand().json)).toBe('x^2+2x+1')
    expect(writeResult(expr('x^3 - 2x').diff().json)).toBe('3x^2-2')
  })

  test('but not what SymPy writes better', () => {
    expect(writeResult(expr('x^2 + 2x + 1').factor().json)).toBeUndefined()
    expect(writeResult(expr('x^2(x + 1)').diff().json)).toBeUndefined()
    expect(writeResult(expr('\\sin(x)').diff().json)).toBeUndefined()
  })
})
