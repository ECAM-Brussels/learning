import type { RecordedSolution } from '@learning/components'
import { findCodeSpans, findFencedBlocks, listStepFences } from '@learning/mdx/fence'
import { createTestPython } from '@learning/repl/python/testing'
import { describe, expect, mock, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'

/**
 * Grades the model answer (`solution`) of every step that gives one, on every page:
 * a step that refuses its own model answer is broken, by its grading or by what its page computes for it.
 * The model answers graded right are saved and the page is rendered again,
 * so that the next questions of a sequence, and the steps that follow an answer, show and are graded in turn.
 * The wrong answers each step knows (`wrongAnswers`), such as a Python check's mistakes, are graded too:
 * each graded wrong must be named by its feedback;
 * one graded right gives the right answer with the page's data, and the coach leaves it out.
 */

// Python is graded in the test's own process, with Pyodide.
const repl = await import('@learning/repl')
await mock.module('@learning/repl', () => ({ ...repl, python: createTestPython() }))
const { files, isPage, only, renderPage, savedAnswers, sources } = await import('./test.pages')

/** Whether a page, or a file beside it that only it uses (`_topic.tsx`, `_topic.step`), writes a model answer. */
function writesSolutions(file: string) {
  const path = sources.get(file)!
  const folder = dirname(path)
  const beside = basename(path).startsWith('index.')
    ? readdirSync(folder)
        .filter((name) => name.startsWith('_') && /\.(?:tsx|step)$/.test(name))
        .map((name) => join(folder, name))
    : []
  return [path, ...beside].some((source) => {
    const text = readFileSync(source, 'utf8')
    if (source.endsWith('.step')) return /^\s*solution\b/m.test(text)
    if (!source.endsWith('.mdx')) return text.includes('solution=')
    // In MDX, code may show the attribute, as the documentation does: only the page's JSX and its blocks count.
    let jsx = text
    for (const { start, end } of findFencedBlocks(text).toReversed())
      jsx = jsx.slice(0, start) + jsx.slice(end)
    for (const { start, end } of findCodeSpans(jsx).toReversed())
      jsx = jsx.slice(0, start) + jsx.slice(end)
    return (
      jsx.includes('solution=') ||
      listStepFences(text).some(({ codeStart, codeEnd }) =>
        /^\s*solution\b/m.test(text.slice(codeStart, codeEnd)),
      )
    )
  })
}

const name = (s: RecordedSolution) =>
  `${s.sequenceId}, question ${s.sequencePosition + 1}` +
  (s.position > 0 ? `, step ${s.position + 1}` : '')

/**
 * Each model answer of the page by the name of its step, and its grade: `null` when it doesn't parse;
 * and what goes wrong with the wrong answers the steps know: graded right, or another mistake named.
 */
async function gradeSolutions(file: string) {
  savedAnswers.clear()
  const grades = new Map<string, boolean | null>()
  const wrong: string[] = []
  for (;;) {
    const found = new Map<string, RecordedSolution>()
    let changed = Date.now()
    const recorder = {
      meta: () => {},
      sequence: () => {
        changed = Date.now()
      },
      solution: (solution: RecordedSolution) => {
        if (!found.has(name(solution))) changed = Date.now()
        found.set(name(solution), solution)
      },
    }
    let graded = 0
    await renderPage(file, recorder, async () => {
      // Steps show as their saved answers load: until none has shown for a while.
      const start = Date.now()
      while (Date.now() - changed < 1500 && Date.now() - start < 60_000) {
        await new Promise((resolve) => setTimeout(resolve, 100))
      }
      for (const [key, solution] of found) {
        if (grades.has(key)) continue
        const correct = await solution.grade()
        grades.set(key, correct)
        for (const answer of await solution.wrongAnswers()) {
          const grade = await answer.grade()
          // Graded right, the mistake gives the right answer with these data: the coach leaves it out.
          if (grade === true) continue
          const named = await answer.named()
          if (grade === null) wrong.push(`${key}: « ${answer.mistake} » does not parse`)
          else if (named !== answer.mistake)
            wrong.push(`${key}: « ${answer.mistake} » is named « ${named ?? 'nothing'} »`)
        }
        graded++
        if (!correct) continue
        const sequence = savedAnswers.get(solution.sequenceId) ?? {}
        sequence[solution.sequencePosition] = {
          ...sequence[solution.sequencePosition],
          [solution.position]: { ...(await solution.saved()), submitted: true, correct: true },
        }
        savedAnswers.set(solution.sequenceId, sequence)
      }
    })
    if (graded === 0) return { grades, wrong }
  }
}

const pages = files.filter(
  (file) => isPage(file) && (!only || file.includes(only)) && writesSolutions(file),
)

describe('every model answer is graded right, and every known wrong answer named', () => {
  for (const file of pages) {
    test(
      file,
      async () => {
        const { grades, wrong } = await gradeSolutions(file)
        console.info(`${file}: ${grades.size} model answers`)
        expect(grades.size).toBeGreaterThan(0)
        const refused = [...grades]
          .filter(([, correct]) => correct !== true)
          .map(([step, correct]) => `${step}: ${correct === null ? 'does not parse' : 'refused'}`)
        expect(refused).toEqual([])
        expect(wrong).toEqual([])
      },
      600_000,
    )
  }
})
