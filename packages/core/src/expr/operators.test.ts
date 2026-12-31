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
    expect([$.less(1, 2), $.atMost(2, 1), $.greater(2, 1), $.atLeast(1, 1)]).toEqual([
      true,
      false,
      true,
      true,
    ])
  })

  test('compute exactly on expressions, a number on either side', async () => {
    expect(await $.equals($.multiply(a, a), 2)).toBe(true)
    expect(await $.equals($.power(b, 2), 'x^2 + 2x + 1')).toBe(true)
    expect(await $.equals($.subtract(1, b), '-x')).toBe(true)
    expect(await $.equals($.divide(1, a), $.divide(a, 2))).toBe(true)
    expect(await $.equals($.power(2, expr('3')), 8)).toBe(true)
    expect(await $.equals($.add(b, $.negate(b)), 0)).toBe(true)
  })

  test('compare within a tolerance, its limit included', async () => {
    const root = expr('\\sqrt{2}')
    expect(await $.equals(root, 1.414, { tolerance: 0.001 })).toBe(true)
    expect(await $.equals(1.414, root, { tolerance: 0.001 })).toBe(true)
    expect(await $.equals(root, '1.4', { tolerance: expr('10^{-3}') })).toBe(false)
    expect(await $.differs(root, 1.4, { tolerance: 0.001 })).toBe(true)
    expect(await $.equals(expr('0.4'), 0.3, { tolerance: 0.1 })).toBe(true)
    expect($.equals(0.4, 0.3, { tolerance: 0.1 })).toBe(true)
    expect($.equals(0.41, 0.3, { tolerance: 0.1 })).toBe(false)
    expect(await $.equals(u, vector(['1.01', '2']), { tolerance: 0.01 })).toBe(true)
    expect(await $.equals(u, vector(['1.02', '2']), { tolerance: 0.01 })).toBe(false)
  })

  test('compare within a percentage of the second value, whichever is a number', async () => {
    // 1 % of 100 is 1, of 101.005 a little more.
    expect(await $.equals(expr('101'), 100, { tolerance: '1%' })).toBe(true)
    expect(await $.equals(101.005, expr('100'), { tolerance: '1%' })).toBe(false)
    expect(await $.equals(expr('100'), 101.005, { tolerance: '1%' })).toBe(true)
    expect(await $.equals(expr('-101'), -100, { tolerance: '1%' })).toBe(true)
    expect($.equals(101, 100, { tolerance: '1%' })).toBe(true)
  })

  test('compare quantities within a percentage, a number in the unit of the second, or a quantity', async () => {
    const g = quantity('9.81', 'm/s^2')
    const measured = quantity('9.9', 'm/s^2')
    expect(await $.equals(measured, g, { tolerance: '1%' })).toBe(true)
    expect(await $.equals(measured, g, { tolerance: '0.5%' })).toBe(false)
    expect(await $.equals(measured, g, { tolerance: 0.1 })).toBe(true)
    expect(await $.equals(measured, g, { tolerance: quantity('5', 'cm/s^2') })).toBe(false)
    expect(await $.equals(quantity('9.9', 'm'), g, { tolerance: '1%' })).toBe(false)
  })

  test('refuse a tolerance on what has none', () => {
    // @ts-expect-error -- Two texts are the same or not.
    expect(() => $.equals('a', 'b', { tolerance: 1 })).toThrow('`±`')
    // @ts-expect-error -- A percentage of a vector says nothing of its zeros.
    void $.equals.bind(undefined, u, v, { tolerance: '1%' })
    // @ts-expect-error -- Nor have formulas.
    expect(() => $.equals(formula('H2O'), formula('CO2'), { tolerance: 1 })).toThrow('`±`')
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

  test('invert a quantity that divides a number', async () => {
    expect(await $.equals($.divide(1, quantity('2', 's')), quantity('0.5', 'Hz'))).toBe(true)
    expect(await $.equals($.divide(expr('10'), quantity('2', 's')), quantity('5', 'Hz'))).toBe(true)
  })

  test('invert units into the one with a name, or tell that there is none', async () => {
    expect(await $.equals($.divide(1, quantity('20', 'ms')), quantity('50', 'Hz'))).toBe(true)
    expect(await $.equals($.divide(1, quantity('50', 'Hz')), quantity('20', 'ms'))).toBe(true)
    expect(await $.equals($.divide(1, quantity('2', 'm/s')), quantity('0.5', 's/m'))).toBe(true)
    expect(() => $.divide(1, quantity('2', 'm'))).toThrow('has no unit')
  })

  test('give the remainder the sign of the divisor, for numbers as for expressions', async () => {
    expect($.remainder(-7, 3)).toBe(2)
    expect(await $.equals($.remainder(expr('-7'), 3), 2)).toBe(true)
  })

  test('order expressions by their values, not by how they are written', async () => {
    expect(await $.less(expr('10'), expr('9'))).toBe(false)
    expect(await $.less(a, 2)).toBe(true)
    expect(await $.greater(expr('\\pi'), 3)).toBe(true)
    expect(await $.atLeast(3, expr('3'))).toBe(true)
  })

  test('leave undecided an order that depends on a symbol, and its contrary', async () => {
    expect(await $.less(expr('x'), 2)).toBeUndefined()
    expect(await $.atLeast(expr('x'), 2)).toBeUndefined()
  })

  test('order quantities in any unit, undecided when they measure different things', async () => {
    expect(await $.greater(quantity('1', 'km'), quantity('900', 'm'))).toBe(true)
    expect(await $.atMost(speed, quantity('25', 'm/s'))).toBe(true)
    expect(await $.less(speed, quantity('25', 'm/s'))).toBe(false)
    expect(await $.less(speed, quantity('25', 'm'))).toBeUndefined()
  })

  test('refuse to order vectors, or a value between two others in one go', () => {
    // @ts-expect-error -- The types refuse it too.
    expect(() => $.less(u, v)).toThrow('a < x && x < b')
    // @ts-expect-error -- The types refuse it too.
    expect(() => $.less($.less(0, 1), 1)).toThrow('a < x && x < b')
  })

  test('take two equations with the same solutions for equal, and an equation for no expression', async () => {
    expect(await $.equals(expr('2x = 4'), 'x = 2')).toBe(true)
    expect(await $.equals(expr('x = 2'), 'x = 3')).toBe(false)
    expect(await $.equals(expr('x = 2'), 2)).toBe(false)
    expect(await $.differs(expr('2'), 'x = 2')).toBe(true)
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
