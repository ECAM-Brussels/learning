import { expect, test } from 'bun:test'
import { ESLint } from 'eslint'

// Through the repository's own configuration, as `bun run lint` reads a page.
const eslint = new ESLint({ cwd: `${import.meta.dir}/..` })
const unused = async (text: string) => {
  const [result] = await eslint.lintText(text, { filePath: 'content/doc/lint-test.mdx' })
  return result!.messages
    .filter((message) => message.ruleId === 'no-unused-vars')
    .map((message) => message.message)
}

test("an import that a page's exercise or step block uses is used", async () => {
  const page = [
    '---',
    'title: Test',
    '---',
    '',
    "import { PythonCode } from '@learning/exercises/python/Code'",
    "import { dedent } from 'es-toolkit/string'",
    '',
    '```exercise ZeroToTen from PythonCode',
    'prompt',
    '  Créez `x`.',
    '```',
    '',
  ].join('\n')
  expect(await unused(page)).toEqual(["'dedent' is defined but never used."])
}, 60_000)

test('a formula with braces is rewritten with tex, imported below the frontmatter', async () => {
  const page = ['---', 'title: Test', '---', '', '# Test', '', 'Soit $\\frac{6}{4}$.', ''].join(
    '\n',
  )
  const [result] = await eslint.lintText(page, { filePath: 'content/doc/lint-test.mdx' })
  const fixed = await new ESLint({ cwd: `${import.meta.dir}/..`, fix: true }).lintText(page, {
    filePath: 'content/doc/lint-test.mdx',
  })
  expect(result!.messages.map((message) => message.ruleId)).toContain('tex/braces')
  expect(fixed[0]!.output).toBe(
    [
      '---',
      'title: Test',
      '---',
      '',
      "import { tex } from '@learning/core'",
      '',
      '# Test',
      '',
      'Soit {tex`\\frac{6}{4}`}.',
      '',
    ].join('\n'),
  )
}, 60_000)

test("an MdxCode's starting code is MDX, not Python", async () => {
  const code = [
    "import { MdxCode } from '@learning/playground/MdxCode'",
    '',
    'export const Box = () => <MdxCode id="encadre" prompt="Un encadré" initialCode={\'## Le titre\\n\\n\'} checks={{}} />',
    '',
  ].join('\n')
  // As a file of the TypeScript project, which typed rules need.
  const [result] = await eslint.lintText(code, { filePath: 'content/doc/pages/_exercises.tsx' })
  const rules = result!.messages.map((message) => message.ruleId)
  expect(rules).not.toContain(null)
  expect(rules).not.toContain('code/language')
}, 60_000)
