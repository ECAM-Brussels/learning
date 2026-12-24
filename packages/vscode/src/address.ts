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
