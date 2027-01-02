import { describe, expect, test } from 'bun:test'
import { URI } from 'vscode-uri'
import { compileStep, fixStep, lintStep } from './index'
import { readPageSteps } from './src/page'
import { stepErrors } from './src/service'
import { compileErrors } from './src/volar'

const compile = (source: string) => compileStep(source, 'S.step', undefined, 'en')
/** A step whose value is the code given, which its prompt shows. */
const withValue = (code: string) =>
  `step S\n  data D\n\n  value = ${code}\n\n  prompt\n    Compute $#value$.\n  grade attempt == value\n`
const lint = (source: string) => lintStep(source, compile(source))
const fix = (code: string) => {
  const fixed = fixStep(withValue(code), compile)
  return fixed.slice(fixed.indexOf('value = ') + 'value = '.length, fixed.indexOf('\n\n  prompt'))
}

describe('what has an exact equivalent', () => {
  test.each([
    ['a.isEqual(b)', 'a == b'],
    ['a.isEqual(b, { tolerance: 0.01 })', 'a == b ± 0.01'],
    ["a.isEqual(b, { tolerance: '1%' })", 'a == b ± 1%'],
    ['a.add(b)', 'a + b'],
    ['u.dot(v)', 'u @ v'],
    ['a.pow(2)', 'a ** 2'],
    ['a && b || c', 'a and b or c'],
    ['!ready', 'not ready'],
    ['a === undefined', 'a is missing'],
    ['a != null', 'a is not missing'],
    ["kind === 'sum-rule'", 'kind is sum-rule'],
    ["kind !== 'two words'", "kind is not 'two words'"],
    ['n === 2', 'n == 2'],
    ["expr('a\\\\mathbf{x}').subs({ a: 2 })", '$a\\mathbf{x}$.subs({ a: 2 })'],
    ["quantity('9.81', 'm/s^2')", '9.81 m/s^2'],
  ])('%s is written %s', (written, better) => {
    expect(fix(written)).toBe(better)
    expect(lint(withValue(written)).every(({ severity }) => severity === 'error')).toBe(true)
    expect(lint(withValue(better))).toEqual([])
  })

  test.each([
    ['a.multiply(b.add(c))', 'a * (b + c)'],
    ['a.subtract(b.subtract(c))', 'a - (b - c)'],
    ['a.subtract(b).multiply(c)', '(a - b) * c'],
    ['a.add(b).simplify()', '(a + b).simplify()'],
    ['a.isEqual(ready ? b : c)', 'a == (ready ? b : c)'],
    ['!a.isEqual(b) && !(c || d)', 'not a == b and not (c or d)'],
    ['!a === b', '(not a) == b'],
  ])('%s keeps its meaning, %s', (written, better) => {
    expect(fix(written)).toBe(better)
  })

  test('stays as it is where the language has no other way', () => {
    for (const code of [
      "a.add('x^2')",
      'a.isEqual(b, { tolerance: 0.01, relative: true })',
      '!!a',
      "typeof a === 'number'",
      'a?.isEqual(b)',
      "a == '&& !b === c'",
      '$a && b$',
    ])
      expect(lint(withValue(code))).toEqual([])
  })

  test('is found in the values of a text, but a formula holds no other', () => {
    const say = (text: string) =>
      lint(`step S\n  data D\n  prompt\n    ${text}\n  grade attempt == a\n`).map(
        ({ rule }) => rule,
      )
    expect(say("It is #(n === 1 ? 'one' : 'many').")).toEqual(['equality'])
    expect(say("It is #(expr('x')).")).toEqual(['formula'])
    expect(say("It is $y = #(expr('x'))$.")).toEqual([])
  })

  test('the values of a step stand apart from its clauses, their comments with them, and those of a feedback stay', () => {
    const write = (empty: string) =>
      [
        'step S',
        `  data D${empty}`,
        '  // Doubled, then doubled again.',
        '  twice = 2 * a',
        `  four = 2 * twice${empty}`,
        '  // What the student reads.',
        '  prompt',
        '    Compute.',
        '  grade attempt == four',
        '  feedback',
        '    half = four / 2',
        '    if [positive] half > 0',
        '      example { attempt: $1$ }',
        '      say Try again.',
        '    go back',
        '',
      ].join('\n')
    expect(lint(write('')).map(({ rule, severity }) => `${rule} ${severity}`)).toEqual([
      'spacing error',
      'spacing error',
    ])
    expect(fixStep(write(''), compile)).toBe(write('\n'))
    expect(lint(write('\n'))).toEqual([])
  })

  test('is left alone below helpers, which are TypeScript', () => {
    expect(
      lint(`${withValue('half(a)')}\nhelpers\n\nconst half = (a: Expr) => a.divide(2)\n`),
    ).toEqual([])
  })

  test("is fixed in a page's step blocks, and nothing else of the page", () => {
    const page =
      '# A page\n\n`a === b`\n\n```step S\ndata D\nprompt\n  Compute.\ngrade attempt.isEqual(a)\n```\n'
    expect(fixStep(page, compile, readPageSteps)).toBe(
      page.replace('attempt.isEqual(a)', 'attempt == a'),
    )
  })
})

describe('what a person judges', () => {
  const rules = (source: string) =>
    lint(source).map(({ rule, severity, message }) => ({ rule, severity, message }))

  test('a tolerance written by hand', () => {
    expect(rules(withValue('(a - b).abs() < 0.01'))).toEqual([
      {
        rule: 'tolerance',
        severity: 'warning',
        message: 'Write a tolerance with `±`: `a == b ± 0.01`',
      },
    ])
  })

  test('a number asked of a value to compare it', () => {
    expect(rules(withValue('x.norm().N() == 0'))[0]?.message).toContain('`x.norm() == 0`')
  })

  test('an if that only picks an option, which fits on one line', () => {
    const grade = (lines: string[]) =>
      ['step S', '  data D', '  prompt', '    Compute.', '  grade', ...lines, ''].join('\n')
    const source = grade([
      '    if x > 0',
      '      attempt is positive',
      '    else if x < 0',
      '      attempt is negative',
      '    else',
      '      attempt is zero',
    ])
    expect(rules(source).map(({ rule }) => rule)).toEqual(['pick'])
    expect(fixStep(source, compile)).toContain(
      '\n  grade attempt is positive if x > 0 else negative if x < 0 else zero\n',
    )
    expect(
      rules(grade(['    if exact', '      attempt is a', '    else', '      attempt == b'])),
    ).toEqual([])
  })

  test('a paragraph between tags, unless an element holds it', () => {
    const prompt = (lines: string[]) =>
      ['step S', '  data D', '  prompt', ...lines, '  grade attempt == a', ''].join('\n')
    expect(rules(prompt(['    <p>One.</p>', '    $$x$$'])).map(({ rule }) => rule)).toEqual([
      'paragraph',
    ])
    expect(rules(prompt(['    <div>', '      <p>One.</p>', '    </div>']))).toEqual([])
  })

  test('a long text said twice', () => {
    const text =
      'Multiply the components two by two, then add the results: this is the dot product.'
    const source = [
      'step S',
      '  data D',
      '  prompt',
      '    Compute.',
      '  grade attempt == a',
      '  feedback',
      '    example { attempt: $1$ }',
      `    show ${text}`,
      '    move on',
      '    correct',
      `      show ${text}`,
      '',
    ].join('\n')
    expect(rules(source).map(({ rule }) => rule)).toEqual(['repeated'])
  })

  test('a function without a name in a condition, except in a page, which has no helpers', () => {
    const source =
      'step S\n  data D\n  prompt\n    Compute.\n  grade list.some((n) => attempt == n)\n'
    expect(rules(source).map(({ rule }) => rule)).toEqual(['function'])
    expect(lintStep(source, compile(source), true)).toEqual([])
  })
})

test('the editor offers the fix of a mistake, in the file itself', () => {
  const source = withValue('a.isEqual(b)')
  const [issue] = lint(source)
  const uri = URI.file('/S.step')
  // A document whose positions are its offsets.
  const document = {
    uri: 'volar://S',
    positionAt: (character: number) => ({ line: 0, character }),
    offsetAt: ({ character }: { character: number }) => character,
  }
  compileErrors.set(String(uri), [
    { error: new Error() as never, generated: 0, length: 12, issue: issue! },
  ])
  const plugin = stepErrors.create({
    decodeEmbeddedDocumentUri: () => [uri, 'root'],
    language: { scripts: { get: () => ({ languageId: 'step', snapshot: undefined }) } },
    documents: { get: () => document },
  } as never)
  const offer = (at: number) =>
    plugin.provideCodeActions!(
      document as never,
      { start: document.positionAt(at), end: document.positionAt(at) },
      { diagnostics: [] },
      {} as never,
    ) as { title: string; edit: { changes: Record<string, unknown[]> } }[]
  const [action, ...others] = offer(3)
  expect(others).toEqual([])
  expect(action?.title).toBe('Write `a == b` rather than `a.isEqual(b)`')
  const start = source.indexOf('a.isEqual')
  expect(action?.edit.changes[String(uri)]).toEqual([
    {
      range: { start: document.positionAt(start + 1), end: document.positionAt(start + 10) },
      newText: ' == ',
    },
    {
      range: { start: document.positionAt(start + 11), end: document.positionAt(start + 12) },
      newText: '',
    },
  ])
  expect(offer(15)).toEqual([])
  compileErrors.delete(String(uri))
})
