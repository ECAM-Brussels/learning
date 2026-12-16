import type { RecordedSequence } from '@learning/components'
import type { PageEntry } from '@learning/core'
import { cleanup, render } from '@solidjs/testing-library'
import type { JSX } from '@solidjs/web'
import { Glob } from 'bun'
import { expect, mock, test } from 'bun:test'
import { routePathFromFile } from 'filesystem-routing'
import { dirname, join, relative } from 'node:path'
import type { Component } from 'solid-js'
import * as v from 'valibot'
import { pageFolders } from './pageFolders.js'

/**
 * Renders every page to list its exercises in `src/pages.json`, the list the router preloads
 * and the server counts students' progress against.
 * Outside CI, a stale list is written again: commit it with the pages that changed it.
 */

// happy-dom can't run mathlive nor draw JSXGraph's SVG: the component tests' stand-ins.
await import('../../packages/components/src/fakeMathfield')
await import('../../packages/components/src/jsxgraphStubs')

/** The page's search parameters, read with its route's `search` schema as the router does. */
let search: Record<string, unknown> = {}

// Dates such as '2026-11-24 07:00' are read where the readers are, whatever the machine running this.
process.env.TZ = 'Europe/Brussels'

// What a server would answer, for a teacher: an exam shows its exercises to a signed-in teacher only.
const core = '../../packages/core/src'

await mock.module(`${core}/auth`, () => ({
  getUser: async () => ({ id: 'pages-test' }),
  login: () => {},
  logout: () => {},
}))
await mock.module(`${core}/permissions`, () => ({
  hasPermissions: async () => true,
  getRole: async () => 'teacher',
}))
await mock.module(`${core}/exercise/context.remote`, () => ({
  default: {},
  fetchSequence: async () => null,
  getProgress: async () => null,
  getStats: async () => [],
}))
await mock.module(`${core}/exercise/progress.remote`, () => ({
  getMyProgress: async () => null,
  getMyMastery: async () => null,
  getStudents: async () => [],
  getStudentProgress: async () => null,
  getCourseProgress: async () => ({ pages: [], students: [] }),
}))
await mock.module(`${core}/annotations.remote`, () => ({ annotations: {} }))
await mock.module(`${core}/exercise/grading.remote`, () => ({
  canRegrade: async () => false,
  getMyReport: async () => null,
  getStepReports: async () => [],
  listReports: async () => [],
  countOpenReports: async () => 0,
  fetchAnswers: async () => [],
  reportGrading: async () => {},
  applyRegrade: async () => ({ changed: 0, skipped: 0, closed: 0 }),
  rejectReport: async () => {},
}))
await mock.module('@solidjs/router', () => ({
  query: <A extends unknown[], R>(fn: (...args: A) => R, name: string) =>
    Object.assign(fn, { key: name, keyFor: (...args: unknown[]) => name + JSON.stringify(args) }),
  revalidate: () => {},
  formAction: <F,>(fn: F) => fn,
  action: <F,>(fn: F) => fn,
  useLocation: () => ({
    pathname: location.pathname,
    search: location.search,
    hash: location.hash,
    query: {},
  }),
  useSearchParams: () => [search, () => {}],
  useParams: () => ({}),
  useNavigate: () => () => {},
  useIsRouting: () => () => false,
}))

/** `paths.MN1M.exam`, `paths.skills(id)` and the like, as the address they stand for. */
const pathTo = (path: string): unknown =>
  new Proxy((param?: string) => (param === undefined ? path || '/' : pathTo(`${path}/${param}`)), {
    get: (_, key) =>
      key === Symbol.toPrimitive || key === 'toString'
        ? () => path || '/'
        : typeof key === 'string'
          ? pathTo(`${path}/${key}`)
          : undefined,
  })
// pageEntry reads the list this test writes: pages that show other pages' titles go without them.
await mock.module('./src/router', () => ({ paths: pathTo(''), pageEntry: () => undefined }))
// A preview's exercises are left out of the list, and playing their answers would ask SymAPI.
const preview = {
  ...((await import(
    `${core}/exercise/preview`
  )) as typeof import('../../packages/core/src/exercise/preview')),
}
await mock.module(`${core}/exercise/preview`, () => ({ ...preview, Preview: () => null }))

const { Meta, PageRecorder } = await import('@learning/components')
const { MDXProvider } = await import('@learning/mdx')
const { mdxComponents } = await import('./src/mdxComponents')

const { happyDOM } = window as unknown as { happyDOM: { setURL: (url: string) => void } }
/** Each page's file, at its path in its folder as the router reads it. */
const sources = new Map(
  pageFolders.flatMap((folder) =>
    [...new Glob('**/*.{mdx,tsx}').scanSync(folder)]
      .filter((file) => !file.startsWith('node_modules/'))
      .map((file) => [file, join(folder, file)] as const),
  ),
)
const files = [...sources.keys()].sort()
/** Renders only the pages whose file contains it, to debug them; nothing is written then. */
const only = process.env.PAGES_ONLY
const isPage = (file: string) => {
  const name = file
    .split('/')
    .pop()!
    .replace(/\.(mdx|tsx)$/, '')
  return !name.replaceAll('[...', '[').includes('.') && !name.startsWith('_')
}
/** The layouts around a page, outermost first. */
const findLayouts = (file: string) =>
  files.filter(
    (other) =>
      other.endsWith('/_layout.tsx') && file.startsWith(`${dirname(other)}/`) && other !== file,
  )

async function record(file: string): Promise<{ url: string; page: PageEntry } | undefined> {
  // As the router gives `location.pathname`, which answers are saved under.
  const url = routePathFromFile(`/${file.replace(/\.(mdx|tsx)$/, '')}`).replace(/(?<=.)\/$/, '')
  happyDOM.setURL(`http://localhost${url}`)
  if (process.env.PAGES_DEBUG) console.info('rendering', url)
  const levels: { title: string; release?: string }[] = []
  const sequences = new Map<string, RecordedSequence>()
  const skills = new Map<string, (string | null)[]>()
  const practices = new Map<string, string[]>()
  let changed: number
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
    }: {
      sequenceId: string
      position: number
      skill?: string
    }) => {
      const recorded = skills.get(sequenceId) ?? []
      recorded[position] = skill ?? null
      skills.set(sequenceId, recorded)
    },
    practice: (practice: { sequenceId: string; skills: string[] }) => {
      practices.set(practice.sequenceId, practice.skills)
    },
  }
  const load = async (path: string) =>
    ((await import(sources.get(path)!)) as { default: Component<{ children?: JSX.Element }> })
      .default
  const module = (await import(sources.get(file)!)) as {
    default: Component
    route?: { search?: v.GenericSchema }
  }
  const Page = module.default
  search = module.route?.search
    ? (v.parse(
        module.route.search,
        Object.fromEntries(new URLSearchParams(location.search)),
      ) as Record<string, unknown>)
    : {}
  const layouts = await Promise.all(findLayouts(file).map(load))
  const content = layouts.reduceRight<() => JSX.Element>(
    (children, Layout) => () => <Layout>{children()}</Layout>,
    () => <Page />,
  )
  // Videos, editors and figures fail in happy-dom inside their boundaries, which log the errors.
  const { error, warn } = console
  const errors: unknown[][] = []
  console.error = console.warn = (...args: unknown[]) => {
    errors.push(args)
  }
  render(() => (
    <PageRecorder value={recorder}>
      <MDXProvider components={mdxComponents}>
        <Meta href="/" title="Accueil" canSeeUnreleased={() => true}>
          {content()}
        </Meta>
      </MDXProvider>
    </PageRecorder>
  ))
  // Exercises appear as their saved answers load: wait until every sequence has counted its own,
  // and no exercise has appeared for a while.
  changed = Date.now()
  const pending = () => [...sequences.values()].filter((s) => s.exercises === undefined)
  const start = Date.now()
  while ((pending().length > 0 || Date.now() - changed < 1000) && Date.now() - start < 30_000) {
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  cleanup()
  Object.assign(console, { error, warn })
  if (process.env.PAGES_DEBUG) for (const args of errors) console.info(url, ...args)
  const stuck = pending().map((s) => s.id)
  if (stuck.length > 0) throw new Error(`${url}: ${stuck.join(', ')} never showed their exercises`)
  if (sequences.size === 0) return undefined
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
        if (practises) return { ...sequence, exercises, practises }
        return recorded?.some(Boolean)
          ? {
              ...sequence,
              exercises,
              skills: Array.from({ length: exercises }, (_, i) => recorded[i] ?? null),
            }
          : { ...sequence, exercises }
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
