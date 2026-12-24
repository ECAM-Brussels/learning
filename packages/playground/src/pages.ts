import { localAnswers } from '@learning/core'
import { revalidate } from '@solidjs/router'
import * as v from 'valibot'

/** A page written in the playground, kept in the browser that wrote it. */
const PlaygroundPage = v.object({ id: v.string(), source: v.string() })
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

export const createPage = (source: string): PlaygroundPage => ({
  id: crypto.randomUUID().slice(0, 8),
  source,
})

/** Deletes the answers given on a page, as starting it again does, or as deleting it does. */
export function deleteAnswers(id: string) {
  const prefix = `${answersAddress(id)}:`
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(prefix)) localStorage.removeItem(key)
  }
  // The router's queries still hold what they read before: steps read them, not the storage.
  revalidate([localAnswers.fetchSequence.key, localAnswers.getProgress.key])
}

/** A page's name, as its source gives it: the title of its frontmatter or of its deck, else its first heading. */
export function findTitle(source: string) {
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source)?.[1]
  const title = frontmatter && /^title:\s*["']?(.*?)["']?\s*$/m.exec(frontmatter)?.[1]
  const deck = /^:{3,}deck\[[^\]]*\btitle="([^"]*)"/m.exec(source)?.[1]
  const heading = /^#{1,6}\s+(.+?)\s*#*\s*$/m.exec(source)?.[1]
  return title || deck || heading?.replace(/[*_`$]/g, '') || 'Page sans titre'
}
