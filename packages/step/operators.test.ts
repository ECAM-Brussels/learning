import { describe, expect, test } from 'bun:test'
import { compileStep } from './index'
import { writeOperators, writeValues } from './src/operators'

const write = (code: string) => writeOperators(code).code.replaceAll('$operators.', '')

describe('writeOperators', () => {
  test.each([
    ['a + b', 'add(a, b)'],
    ['a - b * c', 'subtract(a, multiply(b, c))'],
    ['(a - b) / c', 'divide((subtract(a, b)), c)'],
    ['-a + b', 'add(negate(a), b)'],
    ['a ** 2 + 1', 'add(power(a, 2), 1)'],
    ['(B - A).norm()', '(subtract(B, A)).norm()'],
    ['f.subs({ x: a + b })', 'f.subs({ x: add(a, b) })'],
    ['points.map((p) => p - q)', 'points.map((p) => subtract(p, q))'],
    ['attempt == a - b && ok', 'equals(attempt, subtract(a, b)) && ok'],
    ['!done || a != 0', '!done || differs(a, 0)'],
    ['0 < a && a <= b', 'less(0, a) && atMost(a, b)'],
    ['a > b || a >= 2 * b', 'greater(a, b) || atLeast(a, multiply(2, b))'],
    ['n % 2', 'remainder(n, 2)'],
    ['1 / T', 'divide(1, T)'],
  ])('reads %s as mathematics writes it', (code, expected) => {
    expect(write(code)).toBe(expected)
  })

  test('raises to a power before it takes the opposite, as mathematics and Python do', () => {
    expect(write('-a ** 2')).toBe('negate(power(a, 2))')
    expect(write('b - a ** 2')).toBe('subtract(b, power(a, 2))')
  })

  test('writes the contrary of an order, so that neither holds when it cannot be told', () => {
    expect(write('!(a < b)')).toBe('atLeast(a, b)')
    expect(write('!(a >= b) && !(a > 1)')).toBe('less(a, b) && atMost(a, 1)')
    expect(write('!(a == b)')).toBe('!(equals(a, b))')
  })

  test('reads @ as the dot product, which binds as * does', () => {
    expect(write('u @ v')).toBe('dot(u, v)')
    expect(write('1 + 2 * u @ v')).toBe('add(1, dot(multiply(2, u), v))')
    expect(write('`${u @ v} m`')).toBe('`${dot(u, v)} m`')
  })

  test.each(["'a@b' === name", '/a@b/.test(name)', '<p>nom@ecam.be</p>', '`a@b`', 'a // u @ v'])(
    'leaves %s as it is',
    (code) => {
      expect(write(code)).toBe(code)
    },
  )

  test.each([
    "'x' + y + 'z'",
    'names.length - 1',
    'Math.PI / 2',
    '-1',
    'a === b',
    'a !== undefined',
    'a == null',
    'names.length < 2',
    'a as Record<string, B>',
    'i++',
  ])('leaves JavaScript its own: %s', (code) => {
    expect(write(code)).toBe(code)
  })

  test('tells where each character comes from, a call standing for its operator', () => {
    const code = 'attempt == a - b'
    const written = writeOperators(code)
    const at = (piece: string) => written.toInput(written.code.indexOf(piece))
    expect(at('equals(')).toBe(code.indexOf('=='))
    expect(at('subtract(')).toBe(code.indexOf('-'))
    expect(at('a, b')).toBe(code.indexOf('a - b'))
  })

  test('computes on formulas, whose own signs are theirs', () => {
    expect(writeValues('$x$ - a == $a + b$').code).toBe(
      '$operators.equals($operators.subtract($expr($tex.raw`x`), a), $expr($tex.raw`a + b`))',
    )
  })
})

const compile = (...clauses: string[]) =>
  compileStep(
    ['step S', '  data', '    a: expr', '    b: expr', ...clauses.map((c) => `  ${c}`)].join('\n'),
    'S.step',
  ).code

describe('a step', () => {
  test('waits for each == of its correction, which asks SymAPI', () => {
    const code = compile(
      'prompt',
      '  Combien ?'.replace(' ?', '\u202f?'),
      'grade attempt == a && attempt != b',
    )
    expect(code).toContain('grade: async (ctx)')
    expect(code).toContain('(await Promise.resolve($operators.equals(scope.attempt, scope.a)))')
    expect(code).toContain('(await Promise.resolve($operators.differs(scope.attempt, scope.b)))')
  })

  test('waits for what a comparison reads, which may ask SymAPI too', () => {
    const code = compile('prompt', '  Combien.', 'grade attempt.degree() > 1 && attempt == a')
    expect(code).toContain('$operators.greater((await Promise.resolve(scope.attempt.degree())), 1)')
  })

  test('computes in the values its texts and tags show', () => {
    const code = compile(
      'prompt',
      '  Soit $#(a - b)$ et <Figure size={a * b} />.',
      'grade attempt == a',
    )
    expect(code).toContain('${($operators.subtract(scope.a, scope.b))}')
    expect(code).toContain('size={$operators.multiply(scope.a, scope.b)}')
  })
})
