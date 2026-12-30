import { cleanup, render } from '@solidjs/testing-library'
import type { JSX } from '@solidjs/web'
import { Glob } from 'bun'
import { mock } from 'bun:test'
import { routePathFromFile } from 'filesystem-routing'
import { dirname, join } from 'node:path'
import type { Component } from 'solid-js'
import * as v from 'valibot'
import { pageFolders } from './pageFolders.js'

/**
 * Renders a page in happy-dom as a teacher sees it, its layouts around it,
 * for the tests that go through every page: `pages.test.tsx` and `solutions.test.tsx`.
 * Each runs apart, as its module mocks would reach the other tests of its run.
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
await mock.module(`${core}/auth/permissions`, () => ({
  hasPermissions: async () => true,
  getRole: async () => 'teacher',
}))
/**
 * The answers a page loads, by sequence, then position in it and in the conversation, as the server gives them:
 * `solutions.test.tsx` saves there the model answers it graded right, so that what follows them shows.
 */
export const savedAnswers = new Map<string, Record<number, Record<number, unknown>>>()

await mock.module(`${core}/exercise/context.remote`, () => ({
  default: {},
  fetchSequence: async ({ sequenceId }: { sequenceId: string }) =>
    savedAnswers.get(sequenceId) ?? null,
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
await mock.module(`${core}/pages/annotations.remote`, () => ({ annotations: {} }))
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
// It finds the courses' banners with Vite's `import.meta.glob`, which Bun lacks.
await mock.module('./src/courses', () => ({ courses: [], isCoursePage: () => false }))
// A preview's exercises are left out of the list, and playing their answers would ask SymAPI.
const preview = {
  ...((await import(
    `${core}/exercise/preview`
  )) as typeof import('../../packages/core/src/exercise/preview')),
}
await mock.module(`${core}/exercise/preview`, () => ({ ...preview, Preview: () => null }))
// The playground's pages and the documentation's examples are the visitor's, and Monaco needs a browser.
await mock.module('@learning/playground/Playground', () => ({ default: () => null }))
await mock.module('@learning/playground/Example', () => ({ default: () => null }))
// An MdxCode is listed as any exercise; only its editor, with Monaco, is left out.
await mock.module('../../packages/playground/src/PageEditor', () => ({ default: () => null }))

const { Meta, PageRecorder } = await import('@learning/components')
const { MDXProvider } = await import('@learning/mdx')
const { mdxComponents } = await import('./src/mdxComponents')

const { happyDOM } = window as unknown as { happyDOM: { setURL: (url: string) => void } }
/** Each page's file, at its path in its folder as the router reads it. */
export const sources = new Map(
  pageFolders.flatMap((folder) =>
    [...new Glob('**/*.{mdx,tsx}').scanSync(folder)]
      .filter((file) => !file.startsWith('node_modules/'))
      .map((file) => [file, join(folder, file)] as const),
  ),
)
export const files = [...sources.keys()].sort((a, b) => Number(a > b) - Number(a < b))
/** Renders only the pages whose file contains it, to debug them; nothing is written then. */
export const only = process.env.PAGES_ONLY
export const isPage = (file: string) => {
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

type Recorder = NonNullable<Parameters<typeof PageRecorder>[0]['value']>

/**
 * Renders a page with `recorder` around it, until `settled` says it has rendered what it records,
 * and gives its address and what it logged as an error: videos, editors and figures fail in happy-dom
 * inside their boundaries, which log the errors.
 */
export async function renderPage(
  file: string,
  recorder: Recorder,
  settled: () => Promise<void>,
): Promise<{ url: string; errors: unknown[][] }> {
  // As the router gives `location.pathname`, which answers are saved under.
  const url = routePathFromFile(`/${file.replace(/\.(mdx|tsx)$/, '')}`).replace(/(?<=.)\/$/, '')
  happyDOM.setURL(`http://localhost${url}`)
  if (process.env.PAGES_DEBUG) console.info('rendering', url)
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
  const { error, warn } = console
  const errors: unknown[][] = []
  console.error = console.warn = (...args: unknown[]) => {
    errors.push(args)
  }
  try {
    render(() => (
      <PageRecorder value={recorder}>
        <MDXProvider components={mdxComponents}>
          <Meta href="/" title="Accueil" canSeeUnreleased={() => true}>
            {content()}
          </Meta>
        </MDXProvider>
      </PageRecorder>
    ))
    await settled()
  } finally {
    cleanup()
    Object.assign(console, { error, warn })
  }
  if (process.env.PAGES_DEBUG) for (const args of errors) console.info(url, ...args)
  return { url, errors }
}
