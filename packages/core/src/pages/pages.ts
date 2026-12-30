import type { RecordedSequence } from '@learning/components'

/** What `apps/ecam/pages.test.tsx` records of a page with exercises, or of a course's home page, by address, in `pages.json`. */
export type PageEntry = {
  title: string
  course?: string
  release?: string
  sequences: (RecordedSequence & {
    exercises: number
    /** The skill of each exercise, by position, null without one. */
    skills?: (string | null)[]
    /** The skills that the random questions of a generated sequence practise, without end. */
    practises?: string[]
  })[]
}

let pages: Record<string, PageEntry> = {}

/** Gives the server the exercises of every page, which the app records in `pages.json`. */
export function registerPages(manifest: Record<string, PageEntry>) {
  pages = manifest
}

/** The address without its final slashes, but for the root's. */
export function normalizeUrl(url: string) {
  let end = url.length
  while (end > 1 && url[end - 1] === '/') end--
  return url.slice(0, end)
}

const isOpen = (release: string | undefined, now: Date) =>
  release === undefined || new Date(release) <= now

/** The pages published at `now`, each with only the sequences that have opened. */
export function openPages(now = new Date()): [string, PageEntry][] {
  return Object.entries(pages)
    .filter(([, page]) => isOpen(page.release, now))
    .map(([url, page]): [string, PageEntry] => [
      url,
      { ...page, sequences: page.sequences.filter((s) => isOpen(s.release, now)) },
    ])
    .filter(([, page]) => page.sequences.length > 0)
}
