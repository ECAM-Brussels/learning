import { fileURLToPath } from 'node:url'

/**
 * The folders whose files are the site's pages, each file at its path in its folder:
 * teachers' courses and documentation in `content`, the app's own pages in `src/routes`.
 * The router fails on an address that both give.
 */
export const pageFolders = [
  fileURLToPath(new URL('../../content', import.meta.url)),
  fileURLToPath(new URL('./src/routes', import.meta.url)),
]
