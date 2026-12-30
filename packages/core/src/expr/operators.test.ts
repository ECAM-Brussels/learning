import { describe, expect, test } from 'bun:test'
import { formula } from '../chem'
import { operators as $, expr, quantity, vector } from './index'

const [a, b] = [expr('\\sqrt{2}'), expr('x + 1')]
const [u, v] = [vector(['1', '2']), vector(['3', '-1'])]
const speed = quantity('90', 'km/h')

describe('operators', () => {
  test('compute on JavaScript numbers as JavaScript does', () => {
    expect($.add(1, 2)).toBe(3)
    expect($.subtract(1, 2)).toBe(-1)
    expect($.multiply(3, 2)).toBe(6)
    expect($.divide(1, 2)).toBe(0.5)
    expect($.power(2, 3)).toBe(8)
    expect($.negate(2)).toBe(-2)
    expect($.add('x', 1)).toBe('x1')
  })

  test('compute exactly on expressions, a number on either side', async () => {
    expect(await $.equals($.multiply(a, a), 2)).toBe(true)
    expect(await $.equals($.power(b, 2), 'x^2 + 2x + 1')).toBe(true)
    expect(await $.equals($.subtract(1, b), '-x')).toBe(true)
    expect(await $.equals($.divide(1, a), $.divide(a, 2))).toBe(true)
    expect(await $.equals($.power(2, expr('3')), 8)).toBe(true)
    expect(await $.equals($.add(b, $.negate(b)), 0)).toBe(true)
  })

  test('add, subtract and scale vectors, by a factor on either side', async () => {
    expect(await $.equals($.add(u, v), vector(['4', '1']))).toBe(true)
    expect(await $.equals($.subtract(v, u), vector(['2', '-3']))).toBe(true)
    expect(await $.equals($.multiply(2, u), $.multiply(u, expr('2')))).toBe(true)
    expect(await $.equals($.divide(u, 2), vector(['\\frac{1}{2}', '1']))).toBe(true)
    expect(await $.equals($.negate(u), vector(['-1', '-2']))).toBe(true)
    expect(await $.equals($.dot(u, v), 1)).toBe(true)
  })

  test('compute on quantities with their units', async () => {
    expect(await $.equals($.multiply(speed, quantity('2', 'h')), quantity('180', 'km'))).toBe(true)
    expect(await $.equals($.multiply(2, speed), quantity('50', 'm/s'))).toBe(true)
    expect(await $.equals($.power(quantity('3', 'm'), 2), quantity('9', 'm^2'))).toBe(true)
    expect(await $.equals($.negate(speed), quantity('-90', 'km/h'))).toBe(true)
  })

  test('tell two vectors multiplied with * which product to write', () => {
    // @ts-expect-error -- The types refuse it too.
    expect(() => $.multiply(u, v)).toThrow('u @ v')
  })

  test('compare what values mean, however each is written', async () => {
    expect(await $.equals(expr('(x + 1)^2'), 'x^2 + 2x + 1')).toBe(true)
    expect(await $.equals(0, expr('x - x'))).toBe(true)
    expect(await $.differs(a, b)).toBe(true)
    expect(await $.differs(u, u)).toBe(false)
    expect($.equals(formula('H2O(l)'), 'H2O')).toBe(true)
    expect($.differs(formula('H2O'), 'CO2')).toBe(true)
  })

  test('compare numbers and texts as JavaScript does, at once', () => {
    expect($.equals('sum', 'sum')).toBe(true)
    expect($.differs(1, 2)).toBe(true)
  })
})
