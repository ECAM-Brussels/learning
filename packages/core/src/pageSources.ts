import { deckTeachers, metaTeachers } from '@learning/mdx/brackets'

type Loader = () => Promise<string>
type PageTeachers = ReturnType<typeof deckTeachers> & { inherited?: string[] }

let pages = new Map<string, { load: Loader; dir: string }>()
let layouts = new Map<string, Loader>()
const cache = new Map<string, Promise<PageTeachers | undefined>>()

const normalize = (url: string) => (url.length > 1 ? url.replace(/\/+$/, '') : url)
const dirOf = (file: string) => file.slice(0, Math.max(file.lastIndexOf('/'), 0))

/**
 * Gives the server the source of every page and layout, so that it can read who may draw on a deck:
 * a list the browser sends cannot be trusted.
 * The app passes `import.meta.glob(…, { query: '?raw', import: 'default' })` and its route for each page;
 * a `_layout` file surrounds the pages of its folder and of the folders inside.
 */
export function registerPageSources(
  sources: Record<string, Loader>,
  toPath: (file: string) => string | undefined,
) {
  pages = new Map()
  layouts = new Map()
  cache.clear()
  for (const [file, load] of Object.entries(sources)) {
    if (/(^|\/)_layout\.[a-z]+$/.test(file)) {
      layouts.set(dirOf(file), load)
      continue
    }
    const path = toPath(file)
    if (path !== undefined) pages.set(normalize(path), { load, dir: dirOf(file) })
  }
}

async function read(url: string): Promise<PageTeachers | undefined> {
  const page = pages.get(url)
  if (!page) return undefined
  const source = await page.load()
  let inherited = metaTeachers(source)
  for (let dir = page.dir; inherited === undefined; dir = dirOf(dir)) {
    const layout = layouts.get(dir)
    if (layout) inherited = metaTeachers(await layout())
    if (dir === '') break
  }
  return { ...deckTeachers(source), inherited }
}

/**
 * The lowercase emails of a page's teachers, `[]` when it has none:
 * those of the page's metadata, or of the nearest layout's.
 * With `deck`, those who may draw on that deck: its own `teachers`, or else the page's.
 */
export async function teachersOf(url: string, deck?: string): Promise<string[]> {
  const key = normalize(url)
  // In development, pages change under the server: read them again every time.
  // import.meta.env exists only under Vite, not when Bun runs the tests.
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  const dev = import.meta.env?.DEV ?? false
  let page = dev ? undefined : cache.get(key)
  if (!page) {
    page = read(key)
    if (!dev) cache.set(key, page)
  }
  const found = await page
  if (deck === undefined) return found?.inherited ?? []
  if (!found?.decks.has(deck)) return []
  const teachers = found.decks.get(deck) ?? found.inherited ?? []
  if (teachers.length > 0 && found.duplicates.has(deck)) {
    throw new Error(`Two decks on ${url} draw with id="${deck}": give each its own id="…"`)
  }
  return teachers
}
