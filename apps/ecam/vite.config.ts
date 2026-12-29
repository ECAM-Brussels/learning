import { mdx } from '@learning/mdx/vite'
import { playgroundTypes } from '@learning/playground/types.vite'
import { step } from '@learning/step/vite'
import { video } from '@learning/video/vite'
import solidPlugin from '@solidjs/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import { normalizePath, PageFileSystemRouter, routePathFromFile } from 'filesystem-routing'
import { fileRoutes } from 'filesystem-routing/vite'
import { readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import { findDevelopmentHeaders } from './csp.ts'
import { pageFolders } from './pageFolders.js'
import { stripForBrowser } from './strip.ts'

const extensions = ['mdx', 'tsx', 'ts']

/**
 * A file's address, from its path in its folder without the extension, or none:
 * a file with an extra dot in its name, or starting with _ besides _layout, is imported by a page, not one.
 * The dots of a catch-all, `[...id]`, don't count.
 */
function toPath(file: string) {
  if (file.replaceAll('[...', '[').includes('.') || /\/_(?!layout$)[^/]*$/.test(file))
    return undefined
  return routePathFromFile(file).replace(/\/_layout$/, '')
}

/** The files in a folder and its subfolders, but not in `node_modules`, whose links lead out of it. */
function* filesIn(folder: string): Generator<string> {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = normalizePath(join(folder, entry.name))
    if (entry.isDirectory() && entry.name !== 'node_modules') yield* filesIn(path)
    else if (entry.isFile()) yield path
  }
}

/** Routes from every folder of `pageFolders`, as if they were one. */
class PageFolders extends PageFileSystemRouter {
  folders = pageFolders.map((folder) => normalizePath(folder))

  constructor() {
    super({ dir: pageFolders[0]!, extensions })
  }

  override glob() {
    return `{${this.folders.join(',')}}/**/*.{${extensions.join(',')}}`
  }

  override isRoute(src: string) {
    return !src.includes('/node_modules/') && super.isRoute(src)
  }

  override toPath(src: string) {
    const folder = this.folders.find((folder) => src.startsWith(`${folder}/`))
    return folder && toPath(src.slice(folder.length).replace(/\.\w+$/, ''))
  }

  override async buildRoutes() {
    const files = new Map<string, string>()
    for (const folder of this.folders) {
      for (const src of filesIn(folder)) {
        const path = this.isRoute(src) ? this.toPath(src) : undefined
        if (path === undefined) continue
        const other = files.get(path)
        if (other) throw new Error(`${src} and ${other} are both the page ${path}`)
        files.set(path, src)
      }
    }
    for (const src of files.values()) await this.addRoute(src)
    return this.routes
  }
}

/** Vite watches its root, `apps/ecam`, so that a page added to `content` is seen. */
const watchPageFolders = (): Plugin => ({
  name: 'watch-page-folders',
  configureServer(server) {
    server.watcher.add(pageFolders)
  },
})

/**
 * The headers of production (`server.ts`), so that what the policy blocks shows while a page is written,
 * but for VS Code's preview, which shows pages in a frame.
 * Vite's `server.headers` leaves out the pages that the server renders.
 */
const sendSecurityHeaders = (): Plugin => ({
  name: 'security-headers',
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      const path = new URL(request.url ?? '/', 'http://localhost').pathname
      for (const [name, value] of Object.entries(findDevelopmentHeaders(path)))
        response.setHeader(name, value)
      next()
    })
  },
})

/**
 * On the server, `clientOnly` renders its fallback and never calls its loader:
 * its `import()` is left out of the server's bundle,
 * which would otherwise hold what only the browser runs, and fail on a module marked `client-only`.
 */
const clientOnlyLoaders = (): Plugin => ({
  name: 'client-only-loaders',
  enforce: 'pre',
  applyToEnvironment: (environment) => environment.config.consumer === 'server',
  transform: {
    filter: { code: 'clientOnly(' },
    handler: (code) =>
      code.replace(
        /(clientOnly\(\s*\(\)\s*=>\s*)import\(\s*(['"])[^'"]+\2\s*\)/g,
        '$1new Promise(() => {})',
      ),
  },
})

/**
 * Steps' model answers (`solution`) and the examples of feedback's cases stay out of the browser's build (`stripForBrowser`).
 * A page's own JSX is read once `mdx()` has compiled it (`pages`), as JSX:
 * before, it is Markdown, which the parser can't read.
 */
const stripSolutions = ({ pages = false } = {}): Plugin => ({
  name: pages ? 'strip-page-solutions' : 'strip-solutions',
  // Before Solid's compiler, which runs before the other plugins; a page's after `mdx()`, which comes first in the list.
  enforce: 'pre',
  applyToEnvironment: (environment) => environment.config.consumer === 'client',
  transform: {
    filter: {
      id: pages ? [/\.mdx$/] : [/\.(tsx?|step)$/, /\.mdx\?step$/],
      code: /solution=|examples:/,
    },
    handler(code, id) {
      // The code of a `.step` file or of a page's `step` blocks (`page.mdx?step`), compiled by now, is TypeScript and JSX:
      // the parser reads it by its extension.
      const path = id.split('?')[0]!
      const stripped = stripForBrowser(
        code,
        pages ? `${path}.jsx` : /\.(?:step|mdx\?step)$/.test(id) ? `${path}.tsx` : id,
      )
      return stripped === null ? null : { code: stripped, map: null }
    },
  },
})

/**
 * Vite bundles a worker apart, without the app's plugins, which resolve the markers of a module's side:
 * a worker runs in the browser, so `client-only` is an empty module there, and `server-only` fails the build.
 */
const workerBoundaryMarkers = (): Plugin => ({
  name: 'worker-boundary-markers',
  enforce: 'pre',
  resolveId(id, importer) {
    if (id === 'client-only') return '\0client-only'
    if (id === 'server-only') {
      this.error(`${importer ?? 'A worker'} imports server-only, but a worker runs in the browser`)
    }
    return null
  },
  load: (id) => (id === '\0client-only' ? 'export {}' : null),
})

/**
 * ESLint, which the playground runs in the browser, reads Node's `path`: there it gets pathe's, which works the same,
 * rather than Vite's empty stand-in, which warns at each read. The server keeps Node's.
 */
const pathe = createRequire(import.meta.url).resolve('pathe')
const browserPath = {
  name: 'browser-path',
  resolveId: (source: string, importer?: string) =>
    /^(?:node:)?path$/.test(source) && importer?.includes('/eslint/') ? pathe : undefined,
}

export default defineConfig({
  plugins: [
    { ...browserPath, enforce: 'pre', applyToEnvironment: (env) => env.name === 'client' },
    sendSecurityHeaders(),
    clientOnlyLoaders(),
    step(),
    stripSolutions(),
    mdx(),
    stripSolutions({ pages: true }),
    playgroundTypes(),
    solidPlugin({
      ssr: true,
      diagnostics: true,
      env: './env.ts',
      extensions: ['.mdx', '.step'],
      start: {
        middleware: 'src/middleware.ts',
      },
      serverFunctions: {
        // Not `content`: lessons have no use for a server function, which reaches the database.
        filter: {
          include: [
            'src/**/*.ts',
            'src/**/*.tsx',
            '../../packages/**/*.ts',
            '../../packages/**/*.tsx',
          ],
          exclude: ['**/node_modules/**'],
        },
      },
    }),
    fileRoutes({ types: true, router: new PageFolders() }),
    watchPageFolders(),
    video(),
    tailwindcss(),
  ],
  worker: {
    // The step playground's worker holds TypeScript's lib files (`virtual:typescript-lib`).
    plugins: () => [workerBoundaryMarkers(), playgroundTypes()],
  },
  // Dependencies are bundled apart, as the browser loads them while developing.
  environments: { client: { optimizeDeps: { rolldownOptions: { plugins: [browserPath] } } } },
  server: {
    port: 3000,
    // The dev container sets it to 0.0.0.0, so that its published port reaches Vite.
    host: process.env.DEV_HOST,
    // The playground's frame loads the modules from an opaque origin, which it sends as `null`.
    cors: {
      origin: [/^https?:\/\/(?:(?:[^:]+\.)?localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/, 'null'],
    },
  },
  build: {
    target: 'esnext',
  },
  resolve: {
    alias: [
      // ESLint, which the playground runs in the browser, `require`s it: its ES module has a default export only.
      { find: /^esquery$/, replacement: 'esquery/dist/esquery.min.js' },
    ],
  },
  ssr: {
    // The server's image installs only what the server bundle leaves out, without optional peers (Dockerfile):
    // bundled, better-auth's Drizzle adapter doesn't need drizzle-orm installed beside it.
    noExternal: ['better-auth', /^@better-auth\//],
  },
})
