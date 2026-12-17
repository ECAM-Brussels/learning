import { loadRootEnv } from '../../../packages/core/symapi.testing'

/**
 * What SymAPI answers in the hydration test, where it doesn't run: errors that contain it are expected.
 * Short, so that it survives Chrome's preview of a logged object, which cuts its strings.
 */
export const symapiDown = 'SymAPI is down'

/** The SymAPI the scenarios ask, the root `.env`'s unless SYMAPI_URL is set, as in CI. */
export function findSymapi() {
  loadRootEnv()
  const url = process.env.SYMAPI_URL
  if (!url)
    throw new Error('The scenarios ask the SymAPI at SYMAPI_URL: set it, as the root .env does')
  return url
}

/**
 * A SymAPI that answers every request with an error, as the hydration test expects: it visits every page,
 * and formulas that need SymAPI then fail the same way on the server and in the browser.
 */
export function serveSymapiDown() {
  const server = Bun.serve({
    port: 0,
    fetch: () => Response.json({ detail: symapiDown }, { status: 503 }),
  })
  return { url: server.url.origin, stop: () => server.stop() }
}
