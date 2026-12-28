import { describe, expect, test } from 'bun:test'
import { checkPage, checkStepFile } from './check'
import { allowed } from './components'
import { compileOnServer } from './parse.testing'
import { markdownSnippets, templates } from './templates'
import type { StepFile } from './tree'

/**
 * What the playground says is wrong with a page and its files, as its editors would underline it,
 * or that it doesn't compile.
 */
function findIssues(source: string, files: StepFile[] = []) {
  const { nodes, issues, page } = compileOnServer(source, files)
  const names = files.map((file) => file.name)
  const found = [
    ...issues,
    ...(nodes ? checkPage(nodes, names) : []),
    ...files.flatMap((file) => checkStepFile(file, names)),
  ].map((issue) => issue.message)
  return page ? found : [...found, 'compiles to nothing']
}

// A snippet as Monaco inserts it: its placeholders (`${1:qcm}`) hold their text, and `\$` is a dollar.
const fill = (snippet: string) =>
  snippet
    .replace(/(?<!\\)\$\{\d+:([^}]*)\}/g, '$1')
    .replace(/(?<!\\)\$\d+/g, '')
    .replaceAll('\\$', '$')

describe('A visitor starting from what the playground offers', () => {
  test.each(templates.map((template) => [template.name, template] as const))(
    'finds the template « %s » without a mistake',
    (_, template) => {
      expect(findIssues(template.source, template.files)).toEqual([])
    },
  )

  test.each(
    Object.entries(allowed)
      .filter(([name, entry]) => entry.snippet && !name.startsWith('Figure.'))
      .map(([name, entry]) => [name, fill(entry.snippet)]),
  )('inserts %s without a mistake', (_, snippet) => {
    expect(findIssues(snippet)).toEqual([])
  })

  test.each(markdownSnippets.map((entry) => [entry.name, fill(entry.snippet)]))(
    'inserts « %s » without a mistake',
    (_, snippet) => {
      expect(findIssues(snippet)).toEqual([])
    },
  )
})
