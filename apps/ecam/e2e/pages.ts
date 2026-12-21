import { Glob } from 'bun'
import { routePathFromFile } from 'filesystem-routing'
import { pageFolders } from '../pageFolders.js'

/** Every page's address, as `pages.test.tsx` finds them, and a missing one; pages with parameters are left out. */
export const pages = pageFolders
  .flatMap((folder) => [...new Glob('**/*.{mdx,tsx}').scanSync(folder)])
  .filter((file) => !file.startsWith('node_modules/'))
  .filter((file) => {
    const name = file
      .split('/')
      .pop()!
      .replace(/\.(mdx|tsx)$/, '')
    return !name.startsWith('_') && !name.includes('.') && !file.includes('[')
  })
  .map((file) => routePathFromFile(`/${file.replace(/\.(mdx|tsx)$/, '')}`).replace(/(?<=.)\/$/, ''))
  .concat('/no-page-here')
  .toSorted((a, b) => a.localeCompare(b))

/** Pages that refuse a guest by failing their query: an error they show by design. */
export const membersOnly = ['/reports']
