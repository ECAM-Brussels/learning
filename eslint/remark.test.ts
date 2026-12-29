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
