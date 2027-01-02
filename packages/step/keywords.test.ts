import { $ } from 'bun'
import { describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import { compileStep } from './src/compile'
import { examples } from './src/keywordExamples'
import {
  CLOSING_MISTAKE,
  describeKeyword,
  describeText,
  findExamplePath,
  keywords,
  listDefaultClauses,
  listKeywords,
  listTexts,
  texts,
} from './src/keywords'
import { indentsAfter, stepLanguageConfiguration, typesPlusMinus } from './src/language'
import { parseLines, type Line, type StepError } from './src/parse'

const source = [
  'step S',
  '  prompt',
  '    attempt [y]',
  '  feedback',
  '    question D’où venait cette réponse ?',
  '    if [sign] attempt == -y',
  '      say Attention au signe.',
  '      mistake',
  '        description Je me suis trompé·e de signe',
  '    else [g]',
  '      ask Root { expr } as root',
  '      go back',
  '',
].join('\n')

const describeAt = (line: number) =>
  describeKeyword(
    source,
    source.split('\n').slice(0, line).join('\n').length +
      1 +
      source.split('\n')[line]!.search(/\S/),
  )

describe('describeKeyword', () => {
  test('tells what a keyword does where it is written: the final question, a step asked, a mistake and its clauses, and where a path ends', () => {
    expect(describeAt(4)?.text).toContain('writes the final question')
    expect(describeAt(10)?.text).toContain('asks the student another exercise')
    expect(describeAt(5)?.text).toContain('is followed by a condition')
    expect(describeAt(7)?.text).toContain('ends a path through the feedback')
    expect(describeAt(8)?.text).toContain('as the student would describe it')
    expect(describeAt(11)?.text).toContain('goes back to the question')
  })

  test("tells a feedback's if as a branch, the steps below it as steps of the feedback, and a text's if as a choice of lines", () => {
    const feedback = [
      'step S',
      '  feedback',
      '    if [names] names',
      '      say Écris le théorème.',
      '      go back',
      '    else',
      '      say',
      '        if exact',
      '          Exactement.',
      '      move on',
      '',
    ].join('\n')
    const at = (text: string) => describeKeyword(feedback, feedback.indexOf(text))?.text
    expect(at('if [names]')).toContain('the first that holds is played')
    expect(at('say Écris')).toContain('what the coach says at this step')
    expect(at('else\n')).toContain('when no condition of the `if` above holds')
    expect(at('if exact')).toContain('`if`, in a text')
    expect(at('go back')).toContain('ends a path')
  })

  test("tells what previous and mistake read in a branch's condition, but not a property or a branch's name", () => {
    const feedback = [
      'step S',
      '  feedback',
      '    if [stuck] previous is mistake and mistake',
      '      part = mistake.part',
      '      go back',
      '    else if [sign] previous is sign or mistake is sign',
      '      go back',
      '    else [mistake-free]',
      '      go back',
      '',
    ].join('\n')
    const at = (text: string, from = 0) =>
      describeKeyword(feedback, feedback.indexOf(text, from) + 1)?.text
    expect(at('previous is mistake')).toContain(
      'the branch that the previous answer to this question took',
    )
    expect(at('mistake and')).toContain('holds when the previous answer was a frequent mistake')
    expect(at('mistake\n')).toContain('the frequent mistake this answer comes from')
    expect(at('mistake is sign')).toContain('the frequent mistake this answer comes from')
    expect(at('mistake.part')).toBeUndefined()
    expect(at('part')).toBeUndefined()
    expect(at('mistake-free')).toBeUndefined()
  })

  test('tells when an exercise asked needed help, but not in what the coach says', () => {
    const feedback =
      'step S\n  feedback\n    ask Root { x } as root\n    if root needed help\n      say You needed help.\n    go back\n'
    const at = (text: string) => describeKeyword(feedback, feedback.indexOf(text) + 1)?.text
    expect(at('needed help\n')).toContain('gave a wrong answer to it before the right one')
    expect(at('needed help.')).toBeUndefined()
  })

  test('tells what the if and else of an option say', () => {
    const step = 'step S\n  grade attempt is zero if product == 0 else positive\n'
    const at = (text: string) => describeKeyword(step, step.indexOf(text) + 1)?.text
    expect(at('if product')).toContain('says when it is the right one')
    expect(at('else positive')).toContain('the option that is right when the condition')
    expect(at('positive')).toBeUndefined()
  })

  test('tells what the words of a condition say, but not of a sentence or a name', () => {
    const step = [
      'step S',
      '  ready = attempt is not missing',
      '  grade attempt.isFactored() and not (kind is sum-or-product or ready)',
      '  feedback',
      '    say This is not a sum or a product.',
      '    if [stuck] mistake again',
      '      go back',
      '    else if [sign] attempt == -1',
      '      mistake',
      '      say Non.',
      '',
    ].join('\n')
    const at = (text: string) => describeKeyword(step, step.indexOf(text) + 1)?.text
    expect(at('is not missing')).toContain('when there is no value')
    expect(at('and not')).toContain('both hold')
    expect(at('not (')).toContain("doesn't")
    expect(at('is sum')).toContain('compares with a name')
    expect(at('or ready')).toContain('or both')
    expect(at('or-product')).toBeUndefined()
    expect(at('is not a sum')).toBeUndefined()
    expect(at('mistake again')).toContain('the same or another')
    expect(at('mistake\n')).toContain('ends a path through the feedback')
  })

  test('covers the keyword only, not the text after it', () => {
    const at = source.indexOf('say') + 'say '.length
    expect(describeKeyword(source, at)).toBeUndefined()
  })
})

describe('the example of a keyword', () => {
  test.each(Object.entries(examples))('%s compiles without an error', (name, source) => {
    const errors: StepError[] = []
    compileStep(source, `${name}.step`, (error) => errors.push(error))
    expect(errors.map((error) => error.message)).toEqual([])
  })

  const squeeze = (code: string) => code.replace(/\s+/g, '')
  test.each(keywords.map((keyword) => [`${keyword.name} in ${keyword.in.join(', ')}`, keyword]))(
    'of %s uses it, and compiles to what its hover shows',
    (_, keyword) => {
      expect(findExamplePath(keyword)).toBeDefined()
      if (!keyword.compiled) return
      const example = examples[keyword.example]
      expect(example).toContain(keyword.compiled.source)
      const code = squeeze(compileStep(example, 'Example.step').code)
      let from = 0
      for (const piece of keyword.compiled.code.split('…').map(squeeze).filter(Boolean)) {
        const at = code.indexOf(piece, from)
        expect(at === -1 ? piece : '').toBe('')
        from = at + piece.length
      }
    },
  )
})

describe('listKeywords', () => {
  test('offers the keywords of the block that the indentation puts the line in', () => {
    const names = (offset: number) => listKeywords(source, offset).map((k) => k.name)
    const end = source.length
    expect(names(end)).toEqual(['step', 'helpers', 'fragment', 'text', 'data', 'exercise'])
    for (const name of ['question', 'if', 'else', 'say', 'go', 'mistake'])
      expect(names(source.indexOf('    if [sign]'))).toContain(name)
    const inBranch = names(source.indexOf('      say'))
    for (const name of ['example', 'possible if', 'say', 'ask', 'use', 'go', 'move', 'mistake'])
      expect(inBranch).toContain(name)
    for (const name of ['description', 'tip']) expect(inBranch).not.toContain(name)
    expect(names(source.indexOf('        description'))).toEqual(['description', 'tip'])
    // A Python exercise's `mistake` takes `when`, which a feedback's refuses.
    expect(inBranch).not.toContain('when')
  })

  test('offers another condition after `else`, only cases below `with`, their steps below them, and a fragment in a feedback', () => {
    const names = (text: string) => listKeywords(text, text.length).map((k) => k.name)
    const feedback =
      'step S\n  feedback\n    if [sign] attempt == -1\n      say Non.\n      mistake\n'
    expect(new Set(names(`${feedback}    else i`))).toEqual(new Set(['if']))
    expect(new Set(names('step S\n  grade\n    if a\n      b\n    else '))).toEqual(new Set(['if']))
    expect(names(`${feedback}    with { part } from diagnose(y)\n      `)).toEqual(['case'])
    // A fragment goes in the feedback whose branches share it, or outside the exercises.
    for (const file of [`${feedback}    `, 'step S\n  grade true\n'])
      expect(names(file)).toContain('fragment')
    for (const name of ['example', 'say', 'go', 'mistake'])
      expect(names(`${feedback}    with diagnose(y)\n      case two\n        `)).toContain(name)
  })

  test("offers in a page's block its step's clauses and what it may declare, then the clauses of what it declares", () => {
    const page = [
      '```step Sine',
      'prompt',
      '  Dérive.',
      '',
      'step Inner',
      '  prompt',
      '    Combien\u202f?',
      '  ',
      '',
      '```',
    ].join('\n')
    const names = (at: number) => listKeywords(page, at).map((k) => k.name)
    const clause = names(page.indexOf('\n\nstep Inner') + 1)
    for (const name of ['grade', 'feedback', 'step', 'fragment', 'text'])
      expect(clause).toContain(name)
    expect(clause).not.toContain('helpers')
    expect(names(page.indexOf('  \n\n```') + 2)).toContain('grade')
    expect(names(page.lastIndexOf('\n```'))).toEqual(['step', 'fragment', 'text'])
    expect(describeKeyword(page, page.indexOf('step Inner'))?.text).toBeDefined()
    expect(listDefaultClauses(page)).toEqual([
      { offset: page.indexOf('\nprompt'), text: 'data {} · inputs attempt: expr' },
      { offset: page.indexOf('\n  prompt'), text: 'data {} · inputs attempt: expr' },
    ])
  })

  test('offers no keyword below helpers, where TypeScript completes the code', () => {
    const withHelpers = `${source}\nhelpers\n\nexport const half = (n: number) => n / 2\n  `
    expect(listKeywords(withHelpers, withHelpers.length)).toEqual([])
    expect(describeKeyword(withHelpers, withHelpers.indexOf('helpers'))?.text).toContain(
      'TypeScript',
    )
  })
})

test('VS Code and the playground indent the line after a keyword that opens a block, or after a text clause written alone', () => {
  const [always, alone] = stepLanguageConfiguration.onEnterRules
    .slice(0, 2)
    .map((rule) => /\(([^()]*)\)/.exec(rule.beforeText)![1]!.split('|'))
  const blocks = new Set(
    keywords.flatMap((keyword) => keyword.in).filter((block) => block !== 'top'),
  )
  // A grade opens a block only when written alone: `grade attempt.isEqual(1)` holds its verdict on its line.
  const aloneBlocks = [...texts, 'grade', 'data', 'inputs']
  expect(alone!.toSorted()).toEqual(aloneBlocks.toSorted())
  // The steps below a `case` are the feedback's.
  expect(always!.toSorted()).toEqual(
    [...blocks, 'case']
      .filter((block) => !aloneBlocks.includes(block) && block !== CLOSING_MISTAKE)
      .toSorted(),
  )
  expect(indentsAfter('  prompt')).toBe(true)
  // An exercise of a page's sequence, its props below it.
  expect(indentsAfter('Calculator')).toBe(true)
  expect(indentsAfter('  grade attempt.isEqual(1)')).toBe(false)
})

const root = join(import.meta.dir, '../..')
const listed = await $`git ls-files --cached --others --exclude-standard -- '*.step'`
  .cwd(root)
  .text()

for (const name of listed.split('\n').filter(Boolean))
  test(`every keyword of ${name} is documented on hover`, async () => {
    const text = await Bun.file(join(root, name)).text()
    // The lines of a block are clauses; those of prose (a prompt, a text, a branch) are, but for its prose.
    const holders = new Set(keywords.flatMap((keyword) => keyword.in))
    const prose = new Set(['prompt', ...texts, 'if', 'else'])
    // The lines of a Python exercise's `check` are what it checks, and those of its `mistake` the wrong value.
    const inCheck = new Set(keywords.filter((k) => k.in.includes('check')).map((k) => k.name))
    const clauses = (all: Line[], checking = false): Line[] =>
      all.flatMap((line) => [
        line,
        ...(holders.has(line.keyword)
          ? clauses(
              prose.has(line.keyword)
                ? line.children.filter(
                    // `attempt == expected`, a verdict of a grade, is a condition rather than the answer's line.
                    (l) =>
                      ['attempt', 'if', 'else'].includes(l.keyword) &&
                      !/^(?:[!=<>]=|[<>]|is\b)/.test(l.rest),
                  )
                : line.keyword === 'check'
                  ? line.children.filter((l) => inCheck.has(l.keyword))
                  : line.keyword === 'mistake' && checking
                    ? []
                    : line.children,
              checking || line.keyword === 'check',
            )
          : []),
      ])
    const stepKeywords = new Set(keywords.filter((k) => k.in.includes('step')).map((k) => k.name))
    // The other lines of a derived step, `step T from MultipleChoice`, are its base's props, which TypeScript describes.
    const blocks = parseLines(text)
      .filter((l) => ['step', 'fragment', 'exercise'].includes(l.keyword))
      .map((l) =>
        l.rest.includes(' from ')
          ? { ...l, children: l.children.filter((c) => stepKeywords.has(c.keyword)) }
          : l,
      )
    // A value, `expected = …`, is defined by no keyword.
    const definition = (line: Line) => /^\w+\s*=(?!=)/.test(text.slice(line.start, line.end))
    // A field of data, its comment and the data it extends are TypeScript's, which describes them on hover.
    const field = (line: Line) =>
      /^(unsaved\s+)?\w+\??\s*:|^\/\*\*|^\.\.\./.test(text.slice(line.start, line.end))
    const undocumented = clauses(blocks).filter(
      (line) => !definition(line) && !field(line) && !describeKeyword(text, line.start),
    )
    expect(undocumented.map((line) => line.keyword)).toEqual([])
  })

describe('a shared text', () => {
  const source = [
    'step S',
    '  feedback',
    '    if [m] x',
    '      mistake',
    '    with { part } from diagnose(y)',
    '      case square',
    '        mistake',
    '          tip #squareHint(side)',
    '',
    '/** What the coach asks after a square given for a length. */',
    'text squareHint(side)',
    '  Ta réponse est-elle $#side$, ou $#side^2$\u202f?',
    '',
  ].join('\n')

  test('shows on hover what it says, with its doc comment', () => {
    const described = describeText(source, source.indexOf('#squareHint') + 3)
    expect(described?.text).toBe(
      'What the coach asks after a square given for a length.\n\n```step\ntext squareHint(side)\n  Ta réponse est-elle $#side$, ou $#side^2$\u202f?\n```',
    )
    expect(describeText(source, source.indexOf('(side)') + 2)).toBeUndefined()
  })

  test('is offered after #, by its name and the values it takes', () => {
    expect(listTexts(source).map((text) => text.signature)).toEqual(['squareHint(side)'])
  })
})

test('an editor shows, after a step that leaves them out, the data and inputs it has', () => {
  const source = [
    'step A',
    '  prompt',
    '    Combien\u202f?',
    '',
    'step B',
    '  data',
    '    n: number',
    '  prompt',
    '    Combien\u202f?',
  ].join('\n')
  expect(listDefaultClauses(source)).toEqual([
    { offset: 'step A'.length, text: 'data {} · inputs attempt: expr' },
    { offset: source.indexOf('\n  data'), text: 'inputs attempt: expr' },
  ])
  const page = '# P\n\n```step Sine id="sinus"\nprompt\n  Dérive.\n```\n'
  expect(listDefaultClauses(page)).toEqual([
    { offset: page.indexOf('\nprompt'), text: 'data {} · inputs attempt: expr' },
  ])
  expect(listDefaultClauses('step C from Root\n  data { f: x }\n')).toEqual([])
})

describe('+- typed on a keyboard', () => {
  test.each([
    'grade attempt == expected +-',
    '  if [near] attempt != 9.81 m/s^2 +-',
    'grade attempt == $\\sqrt{2}$ +-',
    "grade kind === 'a' && attempt == b +-",
  ])('is ± where a tolerance goes: %s', (line) => {
    expect(typesPlusMinus(line)).toBe(true)
  })

  test.each([
    'value = a +-',
    'when attempt === b +-',
    'grade a == b && c +-',
    'grade a == b and c +-',
    'grade attempt == $x +-',
    "grade attempt == 'a +-",
    'grade attempt == a + -',
    '  say Une erreur de +-',
  ])('stays as typed elsewhere: %s', (line) => {
    expect(typesPlusMinus(line)).toBe(false)
  })
})
