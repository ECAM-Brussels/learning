import { mdx } from '@learning/mdx/vite'
import { video } from '@learning/video/vite'
import solidPlugin from '@solidjs/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import { normalizePath, PageFileSystemRouter, routePathFromFile } from 'filesystem-routing'
import { fileRoutes } from 'filesystem-routing/vite'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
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

export default defineConfig({
  plugins: [
    clientOnlyLoaders(),
    mdx(),
    solidPlugin({
      ssr: true,
      diagnostics: true,
      env: './env.ts',
      extensions: ['.mdx'],
      start: {
        middleware: 'src/middleware.ts',
      },
      serverFunctions: {
        filter: {
          include: [
            'src/**/*.ts',
            'src/**/*.tsx',
            '../../content/**/*.ts',
            '../../content/**/*.tsx',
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
  server: {
    port: 3000,
    // The dev container sets it to 0.0.0.0, so that its published port reaches Vite.
    host: process.env.DEV_HOST,
  },
  build: {
    target: 'esnext',
  },
  ssr: {
    // The server's image installs only what the server bundle leaves out, without optional peers (Dockerfile):
    // bundled, better-auth's Drizzle adapter doesn't need drizzle-orm installed beside it.
    noExternal: ['better-auth', /^@better-auth\//],
  },
})
