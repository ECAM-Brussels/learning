// The site as the browser tests load it (`site.ts` starts it): Vite's dev server, which renders on the server,
// over an in-memory database, without SymAPI. It prints `READY` and what the tests need, then serves until stopped.
import { createTestDatabase } from '@learning/db/testing'
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { servePglite } from './pglite'
import { admin } from './site'
import { symapiDown } from './symapi'

const app = fileURLToPath(new URL('..', import.meta.url))
const secret = randomBytes(32).toString('hex')

const database = await createTestDatabase()
// The app's driver needs a Postgres server.
const postgres = await servePglite(database.client)

// Formulas that need SymAPI fail the same way on the server and in the browser, which hydration expects,
// and their errors are told apart from the page's by `symapiDown`.
const symapi = Bun.serve({
  port: 0,
  fetch: () => Response.json({ detail: symapiDown }, { status: 503 }),
})

// Set here, before Vite starts, these win over the `.env` files, so that the test never reaches a real database.
Object.assign(process.env, {
  DATABASE_URL: postgres.url,
  SYMAPI_URL: symapi.url.origin,
  BETTER_AUTH_URL: 'http://127.0.0.1',
  BETTER_AUTH_SECRET: secret,
  MICROSOFT_CLIENT_ID: 'unused',
  MICROSOFT_CLIENT_SECRET: 'unused',
  ADMINS: admin,
})

const vite = await createServer({
  root: app,
  configFile: `${app}/vite.config.ts`,
  // Its own cache: sharing the dev server's would make it serve chunks that no longer exist.
  cacheDir: `${app}/node_modules/.vite-hydration`,
  server: { host: '127.0.0.1', port: 0 },
  // Scanned at startup: a dependency found while pages load is bundled again, and imports in flight then fail.
  optimizeDeps: {
    entries: [
      'src/**/*.tsx',
      '../../content/**/*.tsx',
      '../../packages/*/src/**/*.tsx',
      '../../packages/*/*.tsx',
      // Tests import Bun, which the scan can't resolve. A negation applies to the patterns of its own prefix.
      '!src/**/*.test.tsx',
      '!../../**/*.test.tsx',
      '!../../**/test.*.tsx',
    ],
    // Imported by Python's worker, which the scan doesn't read.
    include: ['@learning/repl > pyodide'],
  },
  clearScreen: false,
})
await vite.listen()
const address = vite.httpServer!.address()
if (!address || typeof address === 'string') throw new Error('Vite is not listening on a port')

console.log(
  `READY ${JSON.stringify({ url: `http://127.0.0.1:${address.port}`, database: postgres.url, secret })}`,
)

process.on('SIGTERM', () => {
  void Promise.all([vite.close(), postgres.stop(), symapi.stop()])
    .then(() => database.close())
    .finally(() => process.exit(0))
})
