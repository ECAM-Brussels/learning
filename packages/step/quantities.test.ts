import { describe, expect, test } from 'bun:test'
import { compileStep, StepError } from './index'
import { writeValues } from './src/operators'
import { listProperties, writeQuantities, writeTyped } from './src/quantities'

const write = (code: string) => writeQuantities(code).code

describe('writeQuantities', () => {
  test.each([
    ['30 km', "$quantity('30', 'km')"],
    ['3 000 m', "$quantity('3000', 'm')"],
    ['3\u202f000\u00a0m', "$quantity('3000', 'm')"],
    ['1.5e3 kg*m^2/s^2', "$quantity('1.5e3', 'kg*m^2/s^2')"],
    ['4185 J/(kg*K)', "$quantity('4185', 'J/(kg*K)')"],
    ['5 N/m', "$quantity('5', 'N/m')"],
    ['3 kN*m', "$quantity('3', 'kN*m')"],
    ['90 km / h', "$quantity('90', 'km') / h"],
    ["(20 degC).convert('K')", "($quantity('20', 'degC')).convert('K')"],
    ['[1 km, 2 km]', "[$quantity('1', 'km'), $quantity('2', 'km')]"],
    ['`${3 km} de plus`', "`${$quantity('3', 'km')} de plus`"],
    ['30 000 + n', '30000 + n'],
  ])('reads %s', (code, expected) => {
    expect(write(code)).toBe(expected)
  })

  test.each([
    "'3 km' === text",
    '`3 km`',
    '<p>3 km et 3 000 m</p>',
    'a // 3 km',
    'n > 3 && m',
    '3 as number',
    '[1, 2]',
    'x3 + 2',
    '/3 km/.test(text)',
  ])('leaves %s as it is', (code) => {
    expect(write(code)).toBe(code)
  })

  test('computes on quantities with the operators', () => {
    expect(writeValues('attempt == 90 km/h * 20 min').code).toBe(
      "$operators.equals(attempt, $operators.multiply($quantity('90', 'km/h'), $quantity('20', 'min')))",
    )
    expect(writeValues('3 km == 3 000 m').code).toBe(
      "$operators.equals($quantity('3', 'km'), $quantity('3000', 'm'))",
    )
  })

  test('gives the LaTeX that a student types, sign included, where an answer is written', () => {
    expect(writeTyped('{ attempt: -30 km/h }').code).toBe(
      '{ attempt: $tex.raw`-30\\,\\mathrm{km/h}` }',
    )
    expect(listProperties('{ attempt: 30 km/h, d: 5 m }')).toMatchObject([
      { name: 'attempt', text: 'attempt: 30 km/h' },
      { name: 'd', text: 'd: 5 m' },
    ])
  })

  test.each([
    ['3 kms', '`kms` is not a unit'],
    ['90 km/v', 'put spaces around the sign, `3 km / v`'],
    ['20 °C', 'Write `degC`'],
    ['3 m²', '`m^2`'],
    ['5 USD', '`USD` is not a unit'],
    ['5 s^-1', '`Hz`'],
    ['4185 J/kg/K', '`J/(kg*K)`'],
  ])('says what to write instead of %s', (code, message) => {
    const { mistakes } = writeQuantities(code)
    expect(mistakes).toHaveLength(1)
    expect(mistakes[0]!.message).toContain(message)
    expect(mistakes[0]!.at).toBe(code.indexOf(' ') + 1)
  })
})

describe('a step', () => {
  const compile = (grade: string, prompt = 'Combien.') => {
    const source = [
      'step S',
      '  inputs',
      '    attempt: quantity',
      '  prompt',
      `    ${prompt}`,
      `  grade ${grade}`,
    ]
    return {
      source: source.join('\n'),
      compiled: () => compileStep(source.join('\n'), 'S.step').code,
    }
  }

  test('reads quantities in its correction and its texts, without importing anything', () => {
    const code = compile('attempt == 30 km', 'À #(90 km/h) pendant 3 km.').compiled()
    expect(code).toContain("$operators.equals(scope.attempt, $quantity('30', 'km'))")
    expect(code).toContain("À {($quantity('90', 'km/h'))} pendant")
    expect(code).toContain('pendant 3 km.')
    expect(code).toContain('quantity as $quantity')
  })

  test.each([
    ['attempt == 30 kms', 'Combien.'],
    ['attempt == 30 km', 'À #(90 kms).'],
  ])('reports an unknown unit where it is written: %s, %s', (grade, prompt) => {
    const { source, compiled } = compile(grade, prompt)
    let error: unknown
    try {
      compiled()
    } catch (e) {
      error = e
    }
    expect(error).toBeInstanceOf(StepError)
    expect((error as StepError).offset).toBe(source.indexOf('kms'))
  })
})
