/** The folders whose files are the site's pages, from the repository's root (`apps/ecam/pageFolders.js`). */
const pageFolders = ['content/', 'apps/ecam/src/routes/']

/**
 * The address of the page a file shows, from its path in the repository, or none.
 * A page's own file gives its address: `content/MN1M/limits.mdx` is `/MN1M/limits`, an `index` its folder's.
 * A file a page imports gives that page's:
 * `_demo.tsx` or `_layout.tsx` its folder's, and `exercises-2.exercises.tsx` that of `exercises-2`.
 * An address with parameters, `[id]`, can't be shown without them.
 */
export function findAddress(path: string): string | undefined {
  const folder = pageFolders.find((prefix) => path.startsWith(prefix))
  if (!folder || !/\.(mdx|tsx|ts)$/.test(path)) return undefined
  const parts = path.slice(folder.length).split('/')
  const file = parts.pop()!
  const name = file.startsWith('_') ? 'index' : file.slice(0, file.indexOf('.'))
  if ([...parts, name].some((part) => part.includes('['))) return undefined
  // A folder in parentheses groups pages without being part of their address.
  const segments = [...parts.filter((part) => !/^\(.*\)$/.test(part)), name]
  if (segments.at(-1) === 'index') segments.pop()
  return `/${segments.join('/')}`
}

/**
 * The id of the heading a line of a page is under, as the site numbers them, or none above it:
 * the page gives its headings of levels 1 to 3 their place among them, from 0 (`Page`).
 * Headings in code blocks, in the frontmatter or in a component's JSX don't count.
 */
export function findHeading(source: string, line: number): number | undefined {
  const lines = source.split('\n')
  let index = -1
  let fence: string | undefined
  let start = 0
  if (lines[0]?.trim() === '---') {
    const end = lines.findIndex((text, i) => i > 0 && text.trim() === '---')
    if (end > 0) start = end + 1
  }
  for (let i = start; i <= line && i < lines.length; i++) {
    const text = lines[i]!
    const marker = /^\s*(`{3,}|~{3,})/.exec(text)?.[1]
    if (marker && (!fence || marker.startsWith(fence))) {
      fence = fence ? undefined : marker
      continue
    }
    if (!fence && /^#{1,3}\s/.test(text)) index++
  }
  return index >= 0 ? index : undefined
}
