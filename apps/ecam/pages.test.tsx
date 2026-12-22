import type { RecordedSequence } from '@learning/components'
import type { PageEntry } from '@learning/core'
import { expect, test } from 'bun:test'
import { join, relative } from 'node:path'

/**
 * Renders every page to list its exercises in `src/pages.json`, the list the router preloads
 * and the server counts students' progress against, and every course's home page, for the site's.
 * Outside CI, a stale list is written again: commit it with the pages that changed it.
 */

const { files, isPage, only, renderPage } = await import('./test.pages')

async function record(file: string): Promise<{ url: string; page: PageEntry } | undefined> {
  const levels: { title: string; release?: string }[] = []
  const sequences = new Map<string, RecordedSequence>()
  const skills = new Map<string, (string | null)[]>()
  const practices = new Map<string, string[]>()
  const gradedOnServer = new Map<string, Set<number>>()
  const questionsGradedOnServer = new Map<string, string[]>()
  let changed = Date.now()
  const recorder = {
    meta: (level: number, meta: { title: string; release?: string }) => {
      levels[level] = meta
    },
    sequence: (sequence: RecordedSequence) => {
      sequences.set(sequence.id, sequence)
      changed = Date.now()
    },
    step: ({
      sequenceId,
      position,
      skill,
      gradedOnServer: onServer,
    }: {
      sequenceId: string
      position: number
      skill?: string
      gradedOnServer?: boolean
    }) => {
      const recorded = skills.get(sequenceId) ?? []
      recorded[position] = skill ?? null
      skills.set(sequenceId, recorded)
      if (onServer) {
        gradedOnServer.set(sequenceId, (gradedOnServer.get(sequenceId) ?? new Set()).add(position))
      }
    },
    practice: (practice: {
      sequenceId: string
      skills: string[]
      questionsGradedOnServer?: string[]
    }) => {
      practices.set(practice.sequenceId, practice.skills)
      if (practice.questionsGradedOnServer?.length) {
        questionsGradedOnServer.set(practice.sequenceId, practice.questionsGradedOnServer)
      }
    },
  }
  const pending = () => [...sequences.values()].filter((s) => s.exercises === undefined)
  // Exercises appear as their saved answers load: wait until every sequence has counted its own,
  // and no exercise has appeared for a while.
  const { url } = await renderPage(file, recorder, async () => {
    changed = Date.now()
    const start = Date.now()
    while ((pending().length > 0 || Date.now() - changed < 1000) && Date.now() - start < 30_000) {
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  })
  const stuck = pending().map((s) => s.id)
  if (stuck.length > 0) throw new Error(`${url}: ${stuck.join(', ')} never showed their exercises`)
  // A course's home page is listed even without exercises: the site's home page finds the course by it.
  if (sequences.size === 0 && !/^\/[A-Z][A-Z\d]+$/.test(url)) return undefined
  const page = levels.at(-1)!
  return {
    url,
    page: {
      title: page.title,
      course: levels[1]?.title,
      release: levels.findLast((level) => level.release)?.release,
      sequences: [...sequences.values()].map((sequence) => {
        const recorded = skills.get(sequence.id)
        const exercises = sequence.exercises!
        const practises = practices.get(sequence.id)
        const onServer = questionsGradedOnServer.get(sequence.id)
        if (practises) {
          return {
            ...sequence,
            exercises,
            practises,
            ...(onServer && { questionsGradedOnServer: onServer }),
          }
        }
        const positions = gradedOnServer.get(sequence.id)
        return {
          ...sequence,
          exercises,
          ...(recorded?.some(Boolean) && {
            skills: Array.from({ length: exercises }, (_, i) => recorded[i] ?? null),
          }),
          ...(positions && { gradedOnServer: [...positions].sort((a, b) => a - b) }),
        }
      }),
    },
  }
}

test(
  'pages.json lists every exercise on every page',
  async () => {
    const pages: Record<string, PageEntry> = {}
    for (const file of files.filter((file) => isPage(file) && (!only || file.includes(only)))) {
      const entry = await record(file)
      if (entry) pages[entry.url] = entry.page
    }
    if (only) return console.info(JSON.stringify(pages, null, 2))
    const target = join(import.meta.dir, 'src/pages.json')
    const written = `${JSON.stringify(pages, null, 2)}\n`
    const current = await Bun.file(target)
      .text()
      .catch(() => '')
    if (current !== written && !process.env.CI) {
      await Bun.write(target, written)
      console.info(`${relative(process.cwd(), target)} was out of date: written again`)
      return
    }
    expect(current).toBe(written)
  },
  { timeout: 600_000 },
)
