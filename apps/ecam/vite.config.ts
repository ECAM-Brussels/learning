import { mdx } from '@learning/mdx/vite'
import { playgroundTypes } from '@learning/playground/types.vite'
import { video } from '@learning/video/vite'
import solidPlugin from '@solidjs/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import { normalizePath, PageFileSystemRouter, routePathFromFile } from 'filesystem-routing'
import { fileRoutes } from 'filesystem-routing/vite'
import { readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { defineConfig, parseSync, type Plugin } from 'vite'
import { findDevelopmentHeaders } from './csp.ts'
import { pageFolders } from './pageFolders.js'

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

/** The ranges of the `solution={…}` attributes of a module's JSX. */
function findSolutions(node: unknown, found: [number, number][] = []) {
  if (Array.isArray(node)) for (const child of node) findSolutions(child, found)
  else if (node && typeof node === 'object') {
    const n = node as { type?: string; name?: { name?: unknown }; start: number; end: number }
    if (n.type === 'JSXAttribute' && n.name?.name === 'solution') found.push([n.start, n.end])
    else for (const child of Object.values(node)) findSolutions(child, found)
  }
  return found
}

/**
 * Steps' model answers (`solution`) stay out of the browser's build, where students could read them:
 * the attribute is blanked out, its line breaks kept, so that the rest keeps its place and needs no source map.
 * What it refers to stays: a model answer is written in the attribute itself.
 */
const stripSolutions = (): Plugin => ({
  name: 'strip-solutions',
  enforce: 'pre',
  applyToEnvironment: (environment) => environment.config.consumer === 'client',
  transform: {
    filter: { id: /\.tsx$/, code: 'solution=' },
    handler(code, id) {
      const { program, errors } = parseSync(id, code)
      if (errors.length > 0) return null
      let stripped = code
      for (const [start, end] of findSolutions(program)) {
        const blank = code.slice(start, end).replace(/[^\n]/g, ' ')
        stripped = stripped.slice(0, start) + blank + stripped.slice(end)
      }
      return stripped === code ? null : { code: stripped, map: null }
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
    stripSolutions(),
    mdx(),
    playgroundTypes(),
    solidPlugin({
      ssr: true,
      diagnostics: true,
      env: './env.ts',
      extensions: ['.mdx'],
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
    plugins: () => [workerBoundaryMarkers()],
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
