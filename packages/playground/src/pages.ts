import { findExamples } from '@learning/step/examples'
import { trim, trimEnd } from 'es-toolkit/string'
import * as v from 'valibot'
import type { StepFile } from './tree'

/** A page written in the playground, with its `.step` files, kept in the browser that wrote it. */
const PlaygroundPage = v.object({
  id: v.string(),
  source: v.string(),
  files: v.optional(v.array(v.object({ name: v.string(), source: v.string() })), []),
})
export type PlaygroundPage = v.InferOutput<typeof PlaygroundPage>

const PAGES = 'playground:pages'
const CURRENT = 'playground:current'

/** The address a page's answers are saved under, in `localStorage`, apart from every other page's. */
export const answersAddress = (id: string) => `/playground/${id}`

/** The pages this browser wrote, or none when it holds something else under their key. */
export function readPages(): PlaygroundPage[] {
  try {
    const parsed = v.safeParse(
      v.array(PlaygroundPage),
      JSON.parse(localStorage.getItem(PAGES) ?? '[]'),
    )
    return parsed.success ? parsed.output : []
  } catch {
    return []
  }
}

export function writePages(pages: readonly PlaygroundPage[]) {
  localStorage.setItem(PAGES, JSON.stringify(pages))
}

export const readCurrent = () => localStorage.getItem(CURRENT)
export const writeCurrent = (id: string) => localStorage.setItem(CURRENT, id)

export const createPage = (source: string, files: StepFile[] = []): PlaygroundPage => ({
  id: crypto.randomUUID().slice(0, 8),
  source,
  files,
})

/**
 * A page showing a `.step` file, as the step playground did before it joined this one:
 * its examples, or its first step without data, under the step's name.
 */
export function createStepPage(step: string) {
  const names = [...step.matchAll(/^step\s+(\w+)/gm)].map((match) => match[1]!)
  const name = names[0] ?? 'Exercice'
  const examples = findExamples(step).map((example) => example.code.trim())
  const shown = examples.length > 0 ? examples : [`<${name} id="exercice" />`]
  const imported = names.length > 0 ? names.join(', ') : name
  return createPage(
    `import { ${imported} } from './${name}.step'\n\n# ${name}\n\n${shown.join('\n\n')}\n`,
    [{ name: `${name}.step`, source: step }],
  )
}

/** Where the step playground, now a tab of this one, kept the file it showed. */
const STEP_PLAYGROUND = 'playground-step'

/** The file the step playground kept in this browser, as a page of its own, once, or none. */
export function adoptStepPlayground() {
  const step = localStorage.getItem(STEP_PLAYGROUND)
  if (step === null) return undefined
  localStorage.removeItem(STEP_PLAYGROUND)
  for (const key of Object.keys(localStorage))
    if (key.startsWith('/playground/step:')) localStorage.removeItem(key)
  return createStepPage(step)
}

/** Deletes the answers given on a page, as starting it again does, or as deleting it does. */
export function deleteAnswers(id: string) {
  const prefix = `${answersAddress(id)}:`
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(prefix)) localStorage.removeItem(key)
  }
}

/** A page's name, as its source gives it: the title of its frontmatter or of its deck, else its first heading. */
export function findTitle(source: string) {
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source)?.[1]
  const title = frontmatter && /^title:(.*)$/m.exec(frontmatter)?.[1]
  const deck = /^:{3,}deck\[[^\]]*\btitle="([^"]*)"/m.exec(source)?.[1]
  const heading = /^#{1,6}[ \t]+(\S.*)$/m.exec(source)?.[1]
  return (
    (title && trim(title.trim(), ['"', "'"])) ||
    deck ||
    (heading &&
      trimEnd(heading.trimEnd(), '#')
        .trimEnd()
        .replace(/[*_`$]/g, '')) ||
    'Page sans titre'
  )
}
