/** A step's data written as a block, field by field, as `data` from `@learning/core` writes it in TypeScript. */
import { describe, expect, test } from 'bun:test'
import { compileStep } from './index'

const step = (data: string[], head = '  data') =>
  [
    'step S',
    head,
    ...data.map((line) => `    ${line}`),
    "  inputs { y: 'exact' }",
    '  prompt',
    '    attempt [y]',
    '  grade y.isEqual(1)',
    '',
    'helpers',
    'const drawable = (p: unknown) => p !== undefined',
    'const nameSides = <T,>(data: T) => data',
  ].join('\n')

const compile = (source: string) => compileStep(source, 'S.step').code

describe('a data block', () => {
  test('is the data of the step, exported with its type under the name of the step', () => {
    const code = compile(step(['A: point', 'B: point']))
    expect(code).toContain("export const SData = $data({\nA: 'point',\nB: 'point',\n})")
    expect(code).toContain('export type SData = $DataOf<typeof SData>')
    expect(code).toContain('schema: { data: SData, ')
  })

  test('copies the comment above each field, which the editor shows on hover', () => {
    const code = compile(step(['/** The coordinates of `A`. */', 'A: point']))
    expect(code).toContain("/** The coordinates of `A`. */\nA: 'point'")
  })

  test('writes TypeScript types as the schemas valibot reads them', () => {
    const code = compile(
      step([
        "unit: 'degrees' | 'radians'",
        'names: string[]',
        'pair: [number, number]',
        'sides: Record<string, expr>',
        'either: point | expr',
      ]),
    )
    expect(code).toContain("unit: $picklist(['degrees', 'radians', ])")
    expect(code).toContain('names: $array($schemas.string)')
    expect(code).toContain('pair: $tuple([$schemas.number, $schemas.number, ])')
    expect(code).toContain('sides: $record($string(), $schemas.expr)')
    expect(code).toContain('either: $union([$schemas.point, $schemas.expr, ])')
  })

  test('takes a schema of the module by its name', () => {
    expect(compile(step(['notation: notationSchema']))).toContain('notation: notationSchema,')
  })

  test('fills in a field left out with its default, which may read the other fields', () => {
    const code = compile(
      step(['A: point', 'decimals: number = 1', 'figure: boolean = [A].every(drawable)']),
    )
    expect(code).toContain("decimals: $field('number', { default: 1 })")
    expect(code).toContain("figure: $field('boolean', { optional: true })")
    expect(code).toContain(".default('figure', (scope) => ([scope.A].every(drawable)))")
  })

  test('lets a field marked ? be left out', () => {
    expect(compile(step(['A?: point']))).toContain("A: $field('point', { optional: true })")
  })

  test("finds an expression's variable, which may stay unknown when marked ?", () => {
    const code = compile(step(['f: expr', 'variable: variable of f']))
    expect(code).toContain("variable: $variableOf('f')")
    expect(compile(step(['f: expr', 'variable?: variable of f']))).toContain(
      "variable: $variableOf('f', { optional: true })",
    )
  })

  test('leaves an unsaved field out of what is saved', () => {
    expect(compile(step(['unsaved calculate: jsx']))).toContain("calculate: $unsaved('jsx')")
  })

  test('lets a page leave out an unsaved field marked ?, which has no default', () => {
    expect(compile(step(['unsaved calculate?: jsx']))).toContain(
      "calculate: $unsaved($field('jsx', { optional: true }))",
    )
    expect(() => compile(step(['unsaved count: number = 2']))).toThrow(
      'An unsaved field has no default',
    )
  })

  test('refuses data that a requirement refuses, with the message below it, on one line', () => {
    const code = compile(
      step([
        'A: point',
        'B: point',
        'require A.N().every((a, i) => a !== B.N()[i])',
        '  A and B on a parallel to an axis make no triangle:',
        '  change a coordinate',
      ]),
    )
    expect(code).toContain(
      '.require((scope) => (scope.A.N().every((a, i) => a !== scope.B.N()[i])), "A and B on a parallel to an axis make no triangle: change a coordinate")',
    )
  })

  test('completes the data with a helper, given the whole data or what it reads', () => {
    expect(compile(step(['a: number', 'complete nameSides']))).toContain('.complete(nameSides)')
    expect(compile(step(['a: number', 'complete nameSides(a)']))).toContain(
      '.complete((scope) => (nameSides(scope.a)))',
    )
  })

  test('keeps the name the step gives its data', () => {
    const code = compile(
      step(['a: number'], '  data as triangle').replace(
        'grade y.isEqual(1)',
        'grade y.isEqual(area(triangle))',
      ),
    )
    expect(code).toContain('schema: { data: SData, ')
    expect(code).toContain('scope.area(scope)')
  })

  test('writes the comment above it on the data it exports', () => {
    const code = compile(step(['a: number'], '  /** What a page gives. */\n  data'))
    expect(code).toContain('/** What a page gives.\n * @public\n */\nexport const SData')
  })
})

describe('data that steps share', () => {
  const shared = [
    '/** Two points. */',
    'data Points',
    '  A: point',
    '  B: point',
    '  require A !== B',
    '    Two points',
    '',
  ]

  test('is written before the steps that read it, whatever its place', () => {
    const code = compile(
      step(['...Points', 'c: number']).replace('helpers', `${shared.join('\n')}\nhelpers`),
    )
    expect(code.indexOf('export const Points')).toBeLessThan(code.indexOf('export const SData'))
    expect(code).toContain('/** Two points. */\nexport const Points = $data({')
  })

  test('is extended with its checks, and its fields filled in by the data that extends it', () => {
    const code = compile(
      [
        ...shared.toSpliced(4, 0, '  figure?: boolean'),
        step(['...Points', 'c: number', 'default figure = drawable(A)']),
      ].join('\n'),
    )
    expect(code).toContain("export const SData = Points.extend({\nc: 'number',\n})")
    expect(code).toContain(".default('figure', (scope) => (drawable(scope.A)))")
  })
})

describe('the mistakes a data block refuses', () => {
  const refuses = (lines: string[], message: string) =>
    expect(() => compile(step(lines))).toThrow(message)

  test('a field both optional and filled in', () => {
    refuses(['a?: number = 1'], 'remove `?`')
  })

  test('a requirement without its message', () => {
    refuses(['a: number', 'require a > 0'], 'what the teacher is told')
  })

  test('a comment that describes no field', () => {
    refuses(['a: number', '/** Nothing below. */'], 'describes the field below it')
  })

  test('a kind it can’t read', () => {
    refuses(['a: number & string'], "Write a field's kind")
  })

  test('a default of a field written below', () => {
    refuses(['a?: number', 'default a = 1'], 'Write the default of `a` on its field')
  })

  test('a field named as a name of the module, which its checks would read instead', () => {
    expect(() =>
      compile(['import { area } from "./area"', '', step(['area: number'])].join('\n')),
    ).toThrow('names a value of the step and one of the module')
  })
})
