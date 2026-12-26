import { $ } from 'bun'
import { describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import { describeKeyword, keywords, listKeywords, texts } from './src/keywords'
import { parseLines, type Line } from './src/parse'

const source = [
  'step S',
  '  prompt',
  '    attempt #fields.y',
  '  feedback',
  '    ask D’où venait cette réponse ?',
  '    mistake sign',
  '      tell Attention au signe.',
  '      again Toujours le signe.',
  '    guide g',
  '      ask Root { expr } as root',
  '      again { expr: f }',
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
  test('tells what a keyword does where it is written, ask as the final question or as a step asked', () => {
    expect(describeAt(4)?.text).toContain('La question finale')
    expect(describeAt(9)?.text).toContain('Pose un autre exercice')
    expect(describeAt(7)?.text).toContain('si la même erreur revient')
    expect(describeAt(10)?.text).toContain('sur d’autres données')
  })

  test('covers the keyword only, not the text after it', () => {
    const at = source.indexOf('tell') + 'tell '.length
    expect(describeKeyword(source, at)).toBeUndefined()
  })
})

describe('listKeywords', () => {
  test('offers the keywords of the block that the indentation puts the line in', () => {
    const names = (offset: number) => listKeywords(source, offset).map((k) => k.name)
    const end = source.length
    expect(names(end)).toEqual(['step', 'fragment'])
    expect(names(source.indexOf('    mistake'))).toContain('guide')
    const inMistake = names(source.indexOf('      tell'))
    for (const name of ['tell', 'hint', 'choice', 'when', 'example', 'say', 'ask'])
      expect(inMistake).toContain(name)
  })
})

test('VS Code indents the line after a keyword that opens a block, or after a text clause written alone', async () => {
  const language = (await Bun.file(
    join(import.meta.dir, '../vscode/step-language.json'),
  ).json()) as {
    onEnterRules: { beforeText: string }[]
  }
  const [always, alone] = language.onEnterRules.map((rule) =>
    /\((.*?)\)/.exec(rule.beforeText)![1]!.split('|'),
  )
  const blocks = new Set(
    keywords.flatMap((keyword) => keyword.in).filter((block) => block !== 'top'),
  )
  expect(alone!.toSorted()).toEqual(texts.toSorted())
  expect(always!.toSorted()).toEqual(
    [...blocks].filter((block) => !texts.includes(block)).toSorted(),
  )
})

const root = join(import.meta.dir, '../..')
const listed = await $`git ls-files --cached --others --exclude-standard -- '*.step'`
  .cwd(root)
  .text()

for (const name of listed.split('\n').filter(Boolean))
  test(`every keyword of ${name} is documented on hover`, async () => {
    const text = await Bun.file(join(root, name)).text()
    // Every line of a step or a fragment is a clause, but for the prose of its prompt.
    const clauses = (all: Line[]): Line[] =>
      all.flatMap((line) => [
        line,
        ...clauses(
          line.keyword === 'prompt'
            ? line.children.filter((l) => l.keyword === 'attempt')
            : line.children,
        ),
      ])
    const blocks = parseLines(text).filter((l) => l.keyword === 'step' || l.keyword === 'fragment')
    const undocumented = clauses(blocks).filter((line) => !describeKeyword(text, line.start))
    expect(undocumented.map((line) => line.keyword)).toEqual([])
  })
