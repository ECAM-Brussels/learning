import { getAuth } from '@learning/auth'
import { getRole, registerPages, registerPageSources } from '@learning/core'
import type { RequestEvent } from '@solidjs/web'
import { routePathFromFile } from 'filesystem-routing'
import 'server-only'
import { PLAYGROUND_FRAME } from '../csp'
import pages from './pages.json'

// Who may draw on a deck is written in its page or its layouts: the server reads them rather than trust the browser.
// Both folders of pages are given as one, each file at its path in its folder, so that a layout wraps the pages of either.
const sources = import.meta.glob<string>(
  ['../../../content/**/*.{mdx,tsx}', './routes/**/*.{mdx,tsx}'],
  {
    query: '?raw',
    import: 'default',
  },
)
registerPageSources(
  Object.fromEntries(
    Object.entries(sources).map(([file, load]) => [
      file.replace(/^(\.\.\/)+content|^\.\/routes/, ''),
      load,
    ]),
  ),
  (file) => {
    const route = file.replace(/\.(mdx|tsx)$/, '')
    const name = route.split('/').pop()!
    if (name.includes('.') || name.startsWith('_')) return undefined
    return routePathFromFile(route)
  },
)

// Students' progress counts the exercises of every page, which `pages.test.tsx` lists.
registerPages(pages)

export default async (event: RequestEvent, next: () => Promise<Response>) => {
  const request = event.request
  const locals = event.locals
  const pathname = new URL(request.url, 'http://localhost').pathname

  if (pathname.startsWith('/api/auth')) return getAuth().handler(request)
  // A visitor's page runs there, and reads whatever the server writes into it: nothing of who is signed in.
  if (!request.headers.get('cookie') || pathname === PLAYGROUND_FRAME) {
    locals.user = null
    locals.role = 'guest'
    return next()
  }

  locals.user = (await getAuth().api.getSession({ headers: request.headers }))?.user ?? null
  locals.role = await getRole()
  return next()
}
