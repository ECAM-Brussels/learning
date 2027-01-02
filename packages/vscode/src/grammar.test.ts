import { loadHighlighter, loadLanguage } from '@learning/components/src/Code/highlighter'
import { describeKeyword } from '@learning/step/keywords'
import { describe, expect, test } from 'bun:test'

const root = `${import.meta.dir}/../../..`
const files = Bun.spawnSync(['git', 'ls-files', '*.step'], { cwd: root })
  .stdout.toString()
  .trim()
  .split('\n')

/**
 * The lines of a `.step` file that start with a keyword the compiler reads there (`describeKeyword`)
 * which the grammar doesn't colour as one: the grammar is regular expressions written apart from the compiler,
 * and one that misreads a line, as Python's reading `#{a}` as a comment, may leave the rest of the file uncoloured.
 */
async function listUncoloured(source: string) {
  await loadLanguage('step')
  const { tokens } = (await loadHighlighter()).codeToTokens(source, {
    lang: 'step',
    theme: 'github-light',
    includeExplanation: true,
  })
  const missed: string[] = []
  let offset = 0
  source.split('\n').forEach((line, i) => {
    const at = offset + /^\s*/.exec(line)![0].length
    offset += line.length + 1
    if (!describeKeyword(source, at)) return
    const token = tokens[i]!.find((t) => t.offset <= at && at < t.offset + t.content.length)
    const scopes = token?.explanation?.flatMap((e) => e.scopes.map((s) => s.scopeName)) ?? []
    if (!scopes.some((scope) => /^(keyword|storage)\./.test(scope)))
      missed.push(`${i + 1}: ${line.trim()}`)
  })
  return missed
}

describe('The colours of a .step file', () => {
  test.each(files)(
    'show every keyword of %s as one, as VS Code and the site show it',
    async (file) => {
      expect(await listUncoloured(await Bun.file(`${root}/${file}`).text())).toEqual([])
    },
  )

  test('show a quantity as a number and its unit, and not a value it is divided by', async () => {
    await loadLanguage('step')
    const { tokens } = (await loadHighlighter()).codeToTokens(
      'step S\n  speed = 3 000 m/s^2 / t\n  grade attempt == speed\n',
      { lang: 'step', theme: 'github-light', includeExplanation: true },
    )
    const pieces = tokens[1]!.flatMap((token) => token.explanation ?? [])
    const findScopes = (text: string) =>
      pieces
        .find((piece) => piece.content.trim() === text)
        ?.scopes.map((scope) => scope.scopeName)
        .join(' ')
    expect(findScopes('3 000')).toContain('constant.numeric.step')
    expect(findScopes('m/s^2')).toContain('keyword.other.unit.step')
    expect(pieces.filter((piece) => JSON.stringify(piece.scopes).includes('unit'))).toHaveLength(1)
  })

  test('show a tolerance as an operator, a number and its percent sign, unlike a remainder', async () => {
    await loadLanguage('step')
    const { tokens } = (await loadHighlighter()).codeToTokens(
      'step S\n  grade attempt == a ± 0.5% && n % 2 == 0\n',
      { lang: 'step', theme: 'github-light', includeExplanation: true },
    )
    const pieces = tokens[1]!.flatMap((token) => token.explanation ?? [])
    const findScopes = (text: string) =>
      pieces
        .filter((piece) => piece.content.trim() === text)
        .map((piece) => piece.scopes.map((scope) => scope.scopeName).join(' '))
    expect(findScopes('±')[0]).toContain('keyword.operator.arithmetic.step')
    expect(findScopes('0.5')[0]).toContain('constant.numeric.step')
    expect(findScopes('%').map((scopes) => scopes.includes('unit'))).toEqual([true, false])
  })

  test('show where each path of a feedback ends, unlike the other keywords', async () => {
    const source = [
      'step S',
      '  feedback',
      '    if [stuck] mistake again',
      '      say Regarde.',
      '      move on',
      '    else if [sign] attempt == -x',
      '      mistake',
      '        description Le signe',
      '    else if [other] attempt == 0',
      '      go back',
      '    else',
      '      go back',
      'exercise E from PythonCode',
      '  mistake Il manque un `print`.',
    ].join('\n')
    await loadLanguage('step')
    const { tokens } = (await loadHighlighter()).codeToTokens(source, {
      lang: 'step',
      theme: 'github-light',
      includeExplanation: true,
    })
    const green = '#22863A'
    expect(
      tokens.flat().flatMap((token) => (token.color === green ? [token.content.trim()] : [])),
    ).toEqual(['move on', 'mistake', 'go back', 'go back'])
    expect(await listUncoloured(source)).toEqual([])
  })

  test('show a branch whose name starts with from as named', async () => {
    const source =
      'step S\n  feedback\n    if [from-roots] !equal\n      say Cherchons une racine.\n      again\n'
    expect(await listUncoloured(source)).toEqual([])
  })

  const listColoured = async (source: string, colour: string) => {
    await loadLanguage('step')
    const { tokens } = (await loadHighlighter()).codeToTokens(source, {
      lang: 'step',
      theme: 'github-light',
    })
    return tokens.flat().flatMap((t) => (t.color === colour ? [t.content.trim()] : []))
  }
  const red = '#D73A49'

  test('show the mistakes of a feedback, and what a diagnosis gives of them, as names', async () => {
    const source = [
      'step S',
      '  feedback',
      '    if [sign] attempt',
      '      mistake',
      '        description Le signe',
      '    else if [length] from distance.length',
      '      mistake',
      '        description La longueur',
      '    with { part, from: place } from diagnose(attempt)',
      '      case inner-forgotten',
      '        mistake',
      '          description L’intérieur',
    ].join('\n')
    expect(await listUncoloured(source)).toEqual([])
    expect(await listColoured(source, '#6F42C1')).toEqual([
      'S',
      'sign',
      'length',
      'distance.length',
      'diagnose',
      'inner-forgotten',
    ])
    const keywords = await listColoured(source, red)
    for (const word of ['if', 'else if', 'from', 'with', 'case', 'description'])
      expect(keywords).toContain(word)
    expect(keywords).not.toContain('mistake')
  })

  test('show a fragment, what it lists and what `use` gives it, as a step and its data', async () => {
    const source = [
      'step S',
      '  feedback',
      "    use compare { side: 'AB' }",
      '    use drawArea',
      '    go back',
      '    fragment compare { side }',
      '      say Compare $#side$.',
      'fragment eachTerm { terms }: FunctionTerms',
      '  use drawArea',
    ].join('\n')
    const named = await listColoured(source, '#6F42C1')
    for (const name of ['compare', 'drawArea', 'eachTerm', 'FunctionTerms'])
      expect(named).toContain(name)
    // What is given is a name, not a function's.
    expect(named).not.toContain('side')
    const keywords = await listColoured(source, red)
    for (const word of ['use', 'fragment']) expect(keywords).toContain(word)
  })

  test('show the if and else of an option as keywords, and the options as names', async () => {
    const source = [
      'step S',
      '  grade attempt is dependent if ratio > 0 else zero if (ratio == 0) else not-dependent',
    ].join('\n')
    const keywords = await listColoured(source, red)
    expect(keywords.filter((word) => /^(is|if|else)$/.test(word))).toEqual([
      'is',
      'if',
      'else',
      'if',
      'else',
    ])
    const names = await listColoured(source, '#032F62')
    for (const option of ['dependent', 'zero', 'not-dependent']) expect(names).toContain(option)
  })

  test('show the words of a condition as keywords, and not those of a sentence', async () => {
    const source = [
      'step S',
      '  prompt',
      '    This is not a sum, or a product #(type is dot ? `a` : `b`).',
      '  help',
      '    say Regarde la pente.',
      '  grade slope is not missing and (kind is sum-or-product or not equal)',
      '  feedback',
      '    if [stuck] mistake again',
      '      ask Root { x } as root',
      '      if root needed help',
      '        say Relis.',
      '      go back',
    ].join('\n')
    expect(await listColoured(source, red)).toEqual([
      'step',
      'prompt',
      'is',
      '?',
      ':',
      'help',
      'say',
      'grade',
      'is not',
      'missing',
      'and',
      'is',
      'or',
      'not',
      'feedback',
      'if',
      'again',
      'ask',
      'as',
      'if',
      'needed',
      'help',
      'say',
    ])
  })
})

describe("The colours of a page's step block", () => {
  /** The scopes of the first token holding `token`, `text` by default, on the first line that holds `text`. */
  async function scopesOf(source: string, text: string, token = text) {
    await loadLanguage('mdx')
    const { tokens } = (await loadHighlighter()).codeToTokens(source, {
      lang: 'mdx',
      theme: 'github-light',
      includeExplanation: true,
    })
    const line = source.split('\n').findIndex((l) => l.includes(text))
    const found = tokens[line]!.find((t) => t.content.includes(token))
    return found?.explanation?.flatMap((e) => e.scopes.map((s) => s.scopeName)) ?? []
  }

  const page = [
    '```step SineDerivative id="derivee"',
    'expected = $3\\cos(3x)$',
    'prompt',
    '  Dérive $f(x)$.',
    'grade attempt.isEqual(expected)',
    'feedback',
    '  if [chain-rule] attempt.isEqual(0)',
    '    say Non.',
    '```',
    '',
    'Then $y$ in prose',
  ].join('\n')

  test('show the step its fence names, and its clauses from the first column as those of a .step file', async () => {
    expect(await scopesOf(page, 'SineDerivative')).toContain('entity.name.type.step')
    expect(await scopesOf(page, 'grade')).toContain('keyword.control.step')
    expect(await scopesOf(page, 'feedback')).toContain('keyword.control.step')
    expect(await scopesOf(page, 'say')).toContain('keyword.control.step')
    expect(await scopesOf(page, 'chain-rule')).toContain('entity.name.function.step')
    expect(await scopesOf(page, 'expected')).toContain('variable.other.constant.step')
    expect(await scopesOf(page, '\\cos')).toContain('markup.math.inline.step')
  })

  test('colour a value put in a formula of the code as one in a text', async () => {
    const written = '```step Sine\nf = $\\sin(#slope x)$\n```\n'
    expect(await scopesOf(written, 'slope')).toContain('meta.embedded.expression.step')
    expect(await scopesOf(written, 'x)$')).not.toContain('meta.embedded.expression.step')
  })

  test('show what it declares below its clauses as a .step file shows it, up to its closing fence', async () => {
    const declaring = [
      '```step SineDerivative',
      'prompt',
      '  Dérive.',
      '',
      'step InnerDerivative',
      '  data',
      '    u: expr',
      '  prompt',
      '    Dérive $#u$.',
      '  grade attempt.isEqual(u)',
      '```',
      '',
      'Then $y$ in prose',
    ].join('\n')
    expect(await scopesOf(declaring, 'step Inner', 'step')).toContain('storage.type.step')
    expect(await scopesOf(declaring, 'InnerDerivative')).toContain('entity.name.type.step')
    expect(await scopesOf(declaring, '  grade', 'grade')).toContain('keyword.control.step')
    expect(await scopesOf(declaring, 'y')).toContain('markup.math.inline.mdx')
  })

  test('end at its closing fence', async () => {
    expect(await scopesOf(page, 'in prose', 'y')).toContain('markup.math.inline.mdx')
  })
})
