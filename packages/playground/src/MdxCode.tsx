import { TestResults, type TestResult } from '@learning/components'
import { createStep, omitFromJSON } from '@learning/core'
import { clientOnly } from '@solidjs/web'
import { mapAsync } from 'es-toolkit'
import { createProjection } from 'solid-js'
import * as v from 'valibot'
import { compilePage } from './parse.remote'
import { readWrittenPage, type WrittenPage } from './written'

export type { WrittenBox, WrittenComponent, WrittenFence, WrittenPage } from './written'

/** A check's verdict: whether it passes, and why not, which the reader sees under it. */
export type PageVerdict = boolean | { passed: boolean; message?: string }

/** The checks of a page, each by the description the reader sees, with a check mark or a cross. */
export type PageChecks = Record<string, (page: WrittenPage) => PageVerdict | Promise<PageVerdict>>

const PageEditor = clientOnly(() => import('./PageEditor'), { lazy: true })

/** A page that shows: none of its issues is an error. */
const shows = (page: WrittenPage): PageVerdict => {
  const error = page.issues.find((issue) => issue.severity === 'error')
  return error
    ? { passed: false, message: `Ligne ${error.position.line}\u00a0: ${error.message}` }
    : true
}

async function check(checks: PageChecks, code: string): Promise<TestResult[]> {
  const page = readWrittenPage(code, await compilePage(code))
  const all: PageChecks = { "La page s'affiche sans erreur": shows, ...checks }
  return mapAsync(Object.entries(all), async ([desc, run]) => {
    const verdict = await run(page)
    return typeof verdict === 'boolean'
      ? { desc, passed: verdict }
      : { desc, passed: verdict.passed, message: verdict.message }
  })
}

/**
 * An exercise that asks for a page, or a part of one, in MDX: the reader writes it beside what it shows,
 * and the site's pipeline reads it, without running it, for `checks` to judge what it holds.
 * It is right when the page shows without an error, a box never closed or a `.step` block whose path doesn't end,
 * and every check passes.
 * Each check reads the page (`WrittenPage`): its boxes, its headings, the components it writes, its text and its source.
 *
 * @example
 * <MdxCode
 *   id="definition"
 *   prompt={<p>Écrivez la définition du discriminant dans un encadré.</p>}
 *   checks={{
 *     'Un encadré de définition': (page) => page.boxes('definition').length === 1,
 *     'Intitulé « Discriminant »': (page) => page.boxes('definition')[0]?.title === 'Discriminant',
 *   }}
 * />
 */
export const MdxCode = createStep({
  schema: {
    data: {
      /** The statement, shown above the editor. */
      prompt: 'jsx',
      /** The checks, each by its description: a function of the page that says whether it passes. Not saved. */
      checks: omitFromJSON(
        v.custom<PageChecks>((value) => typeof value === 'object' && value !== null),
      ),
      /** The page in the editor at first, to complete. */
      initialCode: v.optional(v.string(), ''),
    },
    inputs: { code: v.string() },
  },
  grade: async (ctx) =>
    (await check(ctx.data.checks, ctx.inputs.code)).every((test) => test.passed),
  initialState: (data) => ({ code: data.initialCode }),
  prompt: (ctx) => (
    <>
      {ctx.data.prompt}
      <PageEditor
        value={ctx.draft.current.code ?? ctx.data.initialCode}
        onChange={ctx.draft.set.bind(null, 'code')}
      />
    </>
  ),
  feedback: (ctx) => {
    const tests = createProjection(() => check(ctx.data.checks, ctx.inputs.code), [])
    return <TestResults tests={tests} />
  },
  name: 'playground/MdxCode',
})
