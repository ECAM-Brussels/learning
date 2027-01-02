import { listModuleFeedbackTests } from '@learning/core/testing'
import { readPageSteps } from '@learning/step/page'
import { describe, expect, test } from 'bun:test'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { checkPage, checkStepFile } from './check'
import { guideExamples, writeGuide } from './guide'
import { compileOnServer } from './parse.testing'
import { listErrors, writeErrors, writePrompt } from './prompt'
import type { Issue, StepFile } from './tree'

const served = path.resolve(import.meta.dirname, '../../../apps/ecam/public/llms.txt')

function findIssues(source: string, files: StepFile[] = []) {
  const { nodes, issues, page } = compileOnServer(source, files)
  const names = files.map((file) => file.name)
  return [
    ...issues,
    ...(nodes ? checkPage(nodes, names) : []),
    ...files.flatMap((file) => checkStepFile(file, names)),
    ...(page ? [] : [{ message: 'compiles to nothing' }]),
  ].map((issue) => issue.message)
}

// Outside CI, a stale guide is written again, to commit with what changed it.
test('the site serves the guide as the language is today', () => {
  const guide = writeGuide()
  const current = existsSync(served) ? readFileSync(served, 'utf8') : ''
  if (current !== guide && !process.env.CI) {
    mkdirSync(path.dirname(served), { recursive: true })
    writeFileSync(served, guide)
  } else expect(current).toBe(guide)
})

test.each(guideExamples.map((example) => [example.about, example] as const))(
  'an assistant learns from an example without a mistake: %s',
  (_, { source, files }) => {
    expect(findIssues(source, files)).toEqual([])
  },
)

test('an exercise whose French spaces are wrong, as an assistant writes them, still shows', () => {
  const { page, issues } = compileOnServer(
    '```step Sum\nprompt\n  Combien font $1 + 1$ ?\ngrade attempt == 2\n```\n',
  )
  expect(page).not.toBeNull()
  expect(issues.map(({ severity }) => severity)).toEqual(['warning'])
})

// An exercise that compiles may still fail once it shows, and an assistant repeats what it reads:
// each of the guide's answers the examples of its branches, as those of the platform do.
// Written below `node_modules`, where Git ignores them and their imports are found.
const played = path.resolve(import.meta.dirname, '../node_modules/.cache/guide')
for (const [i, { about, source, files = [] }] of guideExamples.entries()) {
  const steps = readPageSteps(source)
  const modules = [
    ...files,
    ...(/^step /m.test(steps) ? [{ name: 'Page.step', source: steps }] : []),
  ]
  for (const file of modules) {
    const address = path.join(played, String(i), file.name)
    mkdirSync(path.dirname(address), { recursive: true })
    writeFileSync(address, file.source)
    const module = (await import(address)) as Record<string, unknown>
    describe(`${about} ${file.name}`, () => {
      for (const [title, run] of listModuleFeedbackTests(module)) test(title, run)
    })
  }
}

describe('what a teacher gives an assistant', () => {
  const page = {
    source: '# Ma page\n\n```step Sum\nprompt\n  Calcule.\n```\n',
    files: [{ name: 'Half.step', source: 'step Half\n' }],
  }
  const position = { line: 3, column: 1, endLine: 3, endColumn: 5 }
  const issues: Issue[] = [
    { message: 'Il manque grade', position, severity: 'error', file: 'Half.step' },
    { message: 'Une espace manque', position, severity: 'warning' },
  ]

  test('holds the guide, the page whole, its files, and ends where the request is typed', () => {
    const prompt = writePrompt('LE GUIDE', page)
    expect(prompt).toContain('LE GUIDE')
    expect(prompt).toContain(`\`\`\`\`mdx\n${page.source.trimEnd()}\n\`\`\`\``)
    expect(prompt).toContain('step Half')
    expect(prompt).toEndWith('Ma demande\u00a0: ')
  })

  test('is, once the assistant has answered, only what is wrong and where', () => {
    const found = { message: 'Cannot find name Inconnu', position }
    // The editor of a `.step` file finds the compiler's mistakes too.
    const again = { message: 'Il manque grade', position }
    const errors = writeErrors(
      page,
      listErrors(issues, [found], [{ name: 'Half.step', errors: [again] }]),
      'Inconnu manque',
    )
    expect(errors.match(/Il manque grade/g)).toHaveLength(1)
    expect(errors).toContain('- La page, ligne 3\u00a0: Cannot find name Inconnu')
    expect(errors).toContain("Quand elle s'affiche\u00a0: Inconnu manque")
    expect(errors).toContain('- Half.step, ligne 3\u00a0: Il manque grade')
    expect(errors).not.toContain('Une espace manque')
    expect(errors).not.toContain('guide')
  })
})
