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

describe('± in a comparison', () => {
  test.each([
    ['attempt == a ± 0.01', 'equals(attempt, a, { tolerance: 0.01 })'],
    ['attempt == a ± 1%', "equals(attempt, a, { tolerance: '1%' })"],
    ['attempt == a ± 0.5 % && ok', "equals(attempt, a, { tolerance: '0.5%' }) && ok"],
    ['attempt != a + b ± error', 'differs(attempt, add(a, b), { tolerance: error })'],
    ['attempt == a ± 10 ** -n', 'equals(attempt, a, { tolerance: power(10, negate(n)) })'],
    ['names.length == 3 ± 1', 'equals(names.length, 3, { tolerance: 1 })'],
    ['!(a == b ± 1%) || c == d', "!(equals(a, b, { tolerance: '1%' })) || equals(c, d)"],
    ['a == b ± 5 % n', 'equals(a, b, { tolerance: remainder(5, n) })'],
  ])('reads %s', (code, expected) => {
    const written = writeOperators(code)
    expect(written.code.replaceAll('$operators.', '')).toBe(expected)
    expect(written.mistakes).toEqual([])
  })

  test('takes quantities and formulas', () => {
    expect(writeValues('attempt == 9.81 m/s^2 ± 0.05 m/s^2').code).toBe(
      "$operators.equals(attempt, $quantity('9.81', 'm/s^2'), { tolerance: $quantity('0.05', 'm/s^2') })",
    )
    expect(writeValues('attempt == $\\sqrt{2}$ ± 1%').code).toBe(
      "$operators.equals(attempt, $expr($tex.raw`\\sqrt{2}`), { tolerance: '1%' })",
    )
  })

  test.each(['a ± 0.01', 'a < b ± 1', 'a === b ± 1', 'a ± 1% == b', 'f(a ± 1)', 'a == b ± 1% + 2'])(
    'says where it goes, instead of %s',
    (code) => {
      const { mistakes } = writeValues(code)
      expect(mistakes).toHaveLength(1)
      expect(mistakes[0]).toEqual({
        at: code.indexOf('±'),
        message: expect.stringContaining('`attempt == expected ± 0.01`') as string,
      })
    },
  )

  test.each(["'3 ± 1' === name", '<p>3 ± 1 %</p>', '`3 ± 1`', 'a // ± 1'])(
    'leaves %s as it is',
    (code) => {
      expect(writeValues(code)).toMatchObject({ code, mistakes: [] })
    },
  )

  test('tells where the tolerance comes from', () => {
    const code = 'attempt == 30 km ± error'
    const written = writeValues(code)
    const at = (piece: string) => written.toInput(written.code.indexOf(piece))
    expect(at('tolerance')).toBe(code.indexOf('±'))
    expect(at('error')).toBe(code.indexOf('error'))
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

  test('reads a tolerance in its correction and its feedback, and reports one elsewhere at its place', () => {
    const code = compile(
      'tolerance = 0.1',
      'prompt',
      '  Combien.',
      'grade attempt == a ± 1% && attempt != b ± tolerance',
      'feedback',
      '  if [near] attempt == a ± 5%',
      '    go back',
      '  else',
      '    go back',
    )
    expect(code).toContain("$operators.equals(scope.attempt, scope.a, { tolerance: '1%' })")
    expect(code).toContain('scope.b, { tolerance: scope.tolerance })')
    expect(code).toContain("scope.a, { tolerance: '5%' })")
    const source = 'step S\n  prompt\n    Combien.\n  grade attempt < 3 ± 1'
    let error: unknown
    try {
      compileStep(source, 'S.step')
    } catch (e) {
      error = e
    }
    expect(error).toMatchObject({ offset: source.indexOf('±') })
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
