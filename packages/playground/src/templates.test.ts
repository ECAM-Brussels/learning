import { describe, expect, test } from 'bun:test'
import { checkPage, checkProps } from './check'
import { allowed } from './components'
import { parseOnServer } from './parse.testing'
import { markdownSnippets, templates } from './templates'

/** What the playground says is wrong with a page, as its editor would underline it. */
async function findIssues(source: string) {
  const { nodes, issues } = parseOnServer(source)
  if (!nodes) return issues.map((issue) => issue.message)
  return [...issues, ...checkPage(nodes), ...(await checkProps(nodes))].map(
    (issue) => issue.message,
  )
}

// A snippet as Monaco inserts it: its placeholders (`${1:qcm}`) hold their text, and `\$` is a dollar.
const fill = (snippet: string) =>
  snippet
    .replace(/(?<!\\)\$\{\d+:([^}]*)\}/g, '$1')
    .replace(/(?<!\\)\$\d+/g, '')
    .replaceAll('\\$', '$')

describe('A visitor starting from what the playground offers', () => {
  test.each(templates.map((template) => [template.name, template.source]))(
    'finds the template « %s » without a mistake',
    async (_, source) => {
      expect(await findIssues(source)).toEqual([])
    },
  )

  test.each(
    Object.entries(allowed)
      .filter(([name, entry]) => entry.snippet && !name.startsWith('Figure.'))
      .map(([name, entry]) => [name, fill(entry.snippet)]),
  )('inserts %s without a mistake', async (_, snippet) => {
    expect(await findIssues(snippet)).toEqual([])
  })

  test.each(markdownSnippets.map((entry) => [entry.name, fill(entry.snippet)]))(
    'inserts « %s » without a mistake',
    async (_, snippet) => {
      expect(await findIssues(snippet)).toEqual([])
    },
  )
})
