/** A step's inputs written as a block, as a step's inputs are written in TypeScript, and the fields a prompt binds. */
import { describe, expect, test } from 'bun:test'
import { compileStep } from './index'

const step = (inputs: string[], prompt = ['attempt [attempt]']) =>
  [
    'step S',
    '  data',
    '    f: expr',
    '    initialCode: string',
    '  inputs',
    ...inputs.map((line) => `    ${line}`),
    '  prompt',
    ...prompt.map((line) => `    ${line}`),
    '  grade attempt.isEqual(f)',
    '',
  ].join('\n')

const compile = (source: string) => compileStep(source, 'S.step').code

describe('an inputs block', () => {
  test('writes each input as its schema', () => {
    const code = compile(step(['attempt: polynomial', 'point: [number, number]']))
    expect(code).toContain(
      "inputs: {\nattempt: 'polynomial',\npoint: $tuple([$schemas.number, $schemas.number, ]),\n}",
    )
  })

  test('refuses an answer that a check refuses, with the message the student reads', () => {
    const code = compile(
      step(['attempt: expr', 'require attempt.isEquation()', '  Écris une égalité.']),
    )
    expect(code).toContain(
      'attempt: $field(\'expr\')\n.require((attempt) => {\nconst scope = { attempt }\nreturn (scope.attempt.isEquation())\n}, "Écris une égalité.")',
    )
  })

  test('awaits a check that asks the CAS', () => {
    const code = compile(
      step([
        'attempt: polynomial',
        'require !attempt.isEqual(0)',
        "  0 n'est un facteur d'aucun terme.",
      ]),
    )
    expect(code).toContain('.requireAsync(async (attempt) => {')
    expect(code).toContain('!(await Promise.resolve(scope.attempt.isEqual(0)))')
  })

  test('awaits a comparison alone, whose promise would let every answer through', () => {
    for (const [written, name] of [
      ['attempt != 0', 'differs'],
      ['(attempt == 0)', 'equals'],
    ]) {
      const code = compile(
        step(['attempt: polynomial', `require ${written}`, "  0 n'est un facteur d'aucun terme."]),
      )
      expect(code).toContain('.requireAsync(async (attempt) => {')
      expect(code).toContain(`$operators.${name}(scope.attempt, 0)`)
    }
  })

  test('lets an input marked ? be left empty, and starts one with a value of the data', () => {
    const code = compile(step(['attempt: expr', 'code?: string = initialCode']))
    expect(code).toContain("code: $field('string', { optional: true })")
    expect(code).toContain('initialState: (scope) => ({ code: scope.initialCode, })')
  })

  test('lists the options of a choice, each a key and its label', () => {
    const code = compile(
      step([
        'attempt: expr',
        'technique: choice',
        '  table: La table et la linéarité',
        "  'cyclic-parts': Deux intégrations par parties",
        '  trigonometric: Avec $\\sin$',
      ]),
    )
    expect(code).toContain('technique: $choice({\ntable: "La table et la linéarité",')
    expect(code).toContain('\'cyclic-parts\': "Deux intégrations par parties",')
    expect(code).toContain('trigonometric: () => <>Avec {$tex`\\sin`}</>,')
  })

  test('gives a field of the prompt its input by bind', () => {
    const code = compile(
      step(
        ['attempt: [number, number]'],
        ['attempt', '  <PointInput bind="attempt" start={[1, 1]} />'],
      ),
    )
    expect(code).toContain("<PointInput {...scope.bind('attempt')} start={[1, 1]} />")
    expect(code).toContain('bind: ctx.bind')
  })
})

describe('the mistakes an inputs block refuses', () => {
  const refuses = (lines: string[], message: string) =>
    expect(() => compile(step(lines))).toThrow(message)

  test('a check that reads the data, which a saved answer is read again without', () => {
    refuses(
      ['attempt: expr', 'require attempt.isEqual(f)', '  Non.'],
      'reads its inputs only, not `f`',
    )
  })

  test('a check of two inputs, which tells the student neither to change', () => {
    refuses(
      ['attempt: expr', 'other: expr', 'require attempt.isEqual(other)', '  Non.'],
      'A check reads one input',
    )
  })

  test('a check without the message the student reads', () => {
    refuses(['attempt: expr', 'require attempt.isEquation()'], 'what the student is told')
  })

  test('a choice without options', () => {
    refuses(['attempt: expr', 'technique: choice'], 'List the options below it')
  })

  test('a message in French without its no-break space', () => {
    refuses(
      ['attempt: expr', 'require attempt.isEquation()', '  Une égalité ?'],
      'narrow no-break space',
    )
  })
})
