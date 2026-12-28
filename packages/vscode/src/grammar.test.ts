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

  test('show a case whose name starts with from as named', async () => {
    const source = 'step S\n  feedback\n    guide from-roots\n      say Cherchons une racine.\n'
    expect(await listUncoloured(source)).toEqual([])
  })
})

describe("The colours of a page's step block", () => {
  /** The scopes of the first token of each line that holds `text`. */
  async function scopesOf(source: string, text: string) {
    await loadLanguage('mdx')
    const { tokens } = (await loadHighlighter()).codeToTokens(source, {
      lang: 'mdx',
      theme: 'github-light',
      includeExplanation: true,
    })
    const line = source.split('\n').findIndex((l) => l.includes(text))
    const token = tokens[line]!.find((t) => t.content.includes(text))
    return token?.explanation?.flatMap((e) => e.scopes.map((s) => s.scopeName)) ?? []
  }

  const page = [
    '```step',
    'step A',
    '  grade attempt.isEqual(4)',
    '',
    'helpers',
    'const a = 1',
    '```',
    '',
    'Then $y$ in prose',
  ].join('\n')

  test("show its clauses as a .step file's", async () => {
    expect(await scopesOf(page, 'grade')).toContain('keyword.control.step')
  })

  test('end at its closing fence, even after helpers, which run to the end of a .step file', async () => {
    expect(await scopesOf(page, 'y')).toContain('markup.math.inline.mdx')
  })
})
