import { deckAnnotators, metaAnnotators, metaTitle } from '@learning/mdx/brackets'

type Loader = () => Promise<string>
type PageAnnotators = ReturnType<typeof deckAnnotators> & { inherited?: string[] }

let pages = new Map<string, { load: Loader; dir: string }>()
let layouts = new Map<string, Loader>()
const cache = new Map<string, Promise<PageAnnotators | undefined>>()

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

async function read(url: string): Promise<PageAnnotators | undefined> {
  const page = pages.get(url)
  if (!page) return undefined
  const source = await page.load()
  let inherited = metaAnnotators(source)
  for (let dir = page.dir; inherited === undefined; dir = dirOf(dir)) {
    const layout = layouts.get(dir)
    if (layout) inherited = metaAnnotators(await layout())
    if (dir === '') break
  }
  return { ...deckAnnotators(source), inherited }
}

/**
 * The lowercase emails of who may draw on a deck, `[]` when nobody may:
 * the deck's own `annotators`, or else those of the page's metadata, or of the nearest layout's.
 */
export async function annotatorsOf(url: string, deck: string): Promise<string[]> {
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
  if (!found?.decks.has(deck)) return []
  const annotators = found.decks.get(deck) ?? found.inherited ?? []
  if (annotators.length > 0 && found.duplicates.has(deck)) {
    throw new Error(`Two decks on ${url} draw with id="${deck}": give each its own id="…"`)
  }
  return annotators
}

/**
 * The titles a page and its course give themselves, when they are literal strings:
 * the course's is that of the outermost layout above the page.
 */
export async function titlesOf(url: string): Promise<{ page?: string; course?: string }> {
  const page = pages.get(normalize(url))
  if (!page) return {}
  let course: string | undefined
  for (let dir = page.dir; ; dir = dirOf(dir)) {
    const layout = layouts.get(dir)
    if (layout) course = metaTitle(await layout()) ?? course
    if (dir === '') break
  }
  return { page: metaTitle(await page.load()), course }
}
