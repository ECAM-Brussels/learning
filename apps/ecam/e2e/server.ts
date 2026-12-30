// The site as the browser tests load it (`site.ts` starts it), over an in-memory database:
// Vite's dev server, or with E2E_BUILD=1 the site's build (`vite build` first), served as in production (`../server.ts`).
// The dev server reports hydration mismatches, which the build doesn't; the build is faster and steadier.
// It prints `READY` and what the tests need, then serves until stopped.
import { previewUsers } from '@learning/auth/preview'
import { createTestDatabase } from '@learning/db/testing'
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { servePglite } from './pglite'
import { admin } from './site'
import { findSymapi, serveSymapiDown } from './symapi'

const app = fileURLToPath(new URL('..', import.meta.url))
const secret = randomBytes(32).toString('hex')

const database = await createTestDatabase()
// The app's driver needs a Postgres server.
const postgres = await servePglite(database.client)

// Down for the hydration test, whose errors from it are told apart from the page's by `symapiDown`;
// the scenarios ask the SymAPI that is running.
const down = Bun.env.E2E_SYMAPI === 'live' ? undefined : serveSymapiDown()

// Set here, before Vite starts, these win over the `.env` files, so that the test never reaches a real database.
Object.assign(process.env, {
  DATABASE_URL: postgres.url,
  SYMAPI_URL: down?.url ?? findSymapi(),
  BETTER_AUTH_URL: 'http://127.0.0.1',
  BETTER_AUTH_SECRET: secret,
  // A preview runs without Microsoft's keys, as in development.
  ...(!Bun.env.PREVIEW && { MICROSOFT_CLIENT_ID: 'unused', MICROSOFT_CLIENT_SECRET: 'unused' }),
  // A preview deployment's admin is one of the test users it offers.
  ADMINS: Bun.env.PREVIEW ? `${admin},${previewUsers.admin}` : admin,
})

async function serveDev() {
  const vite = await createServer({
    root: app,
    configFile: `${app}/vite.config.ts`,
    // Its own cache: sharing the dev server's would make it serve chunks that no longer exist.
    cacheDir: `${app}/node_modules/.vite-hydration`,
    // A failing test's screenshots and traces would reload its pages.
    server: { host: '127.0.0.1', port: 0, watch: { ignored: ['**/e2e/artifacts/**'] } },
    // Scanned at startup: a dependency found while pages load is bundled again, and imports in flight then fail.
    optimizeDeps: {
      entries: [
        'src/**/*.tsx',
        '../../content/**/*.tsx',
        '../../packages/*/src/**/*.tsx',
        '../../packages/*/*.tsx',
        // Workers, which pages load with `?worker` and the scan doesn't follow, such as the editor's for `.step` files.
        '../../packages/*/src/**/*.worker.ts',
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
  return { url: `http://127.0.0.1:${address.port}`, close: () => vite.close() }
}

async function serveBuild() {
  // The production server reads the build's static files from the app's folder.
  process.chdir(app)
  const { default: site } = (await import('../server')) as {
    default: { fetch: (request: Request) => Response | Promise<Response> }
  }
  const server = Bun.serve({ fetch: site.fetch, hostname: '127.0.0.1', port: 0 })
  return { url: server.url.origin, close: () => server.stop() }
}

const site = Bun.env.E2E_BUILD ? await serveBuild() : await serveDev()

console.log(`READY ${JSON.stringify({ url: site.url, database: postgres.url, secret })}`)

process.on('SIGTERM', () => {
  void Promise.all([site.close(), postgres.stop(), down?.stop()])
    .then(() => database.close())
    .finally(() => process.exit(0))
})
