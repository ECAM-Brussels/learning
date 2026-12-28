import type { JavaScriptFramework } from '@learning/repl'

/** The text at an address, or undefined if there is none. */
export type FetchText = (url: string) => Promise<string | undefined>

const CDN = 'https://cdn.jsdelivr.net/npm/'

/** The packages whose types a framework's code uses, as the run loads them: their latest versions. */
export const FRAMEWORK_PACKAGES: Record<JavaScriptFramework, string[]> = {
  solid: ['solid-js', '@solidjs/web'],
  react: ['react', 'react-dom'],
}

/** Where the module a JSX element compiles to comes from, for TypeScript's `jsxImportSource`. */
export const JSX_IMPORT_SOURCE: Record<JavaScriptFramework, string> = {
  solid: '@solidjs/web',
  react: 'react',
}

type Package = { name: string; version: string; json: PackageJson }
type PackageJson = {
  version: string
  types?: string
  typings?: string
  exports?: unknown
  dependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
}

/** The first `types` in an export's conditions, whichever they are. */
function typesIn(target: unknown): string | undefined {
  if (typeof target !== 'object' || target === null) return undefined
  for (const [key, value] of Object.entries(target)) {
    if (key === 'types' && typeof value === 'string') return value
    const found = typesIn(value)
    if (found) return found
  }
  return undefined
}

/**
 * The modules a declaration file imports or references; examples in its comments don't count.
 * A `<reference path>` is relative even without `./`.
 */
function specifiers(text: string) {
  const paths = [...text.matchAll(/\/\/\/\s*<reference\s+path\s*=\s*['"]([^'"]+)['"]/g)].map(
    (match) => (match[1]!.startsWith('.') ? match[1]! : `./${match[1]!}`),
  )
  const types = [...text.matchAll(/\/\/\/\s*<reference\s+types\s*=\s*['"]([^'"]+)['"]/g)]
  const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
  const imports = code.matchAll(/(?:\bfrom|\bimport\s*\(|\bimport)\s*['"]([^'"]+)['"]/g)
  return [...paths, ...[...types, ...imports].map((match) => match[1]!)].filter((specifier) =>
    /^[@\w./-]+$/.test(specifier),
  )
}

const join = (directory: string, relative: string) => {
  const parts = directory ? directory.split('/') : []
  for (const part of relative.split('/')) {
    if (part === '..') parts.pop()
    else if (part !== '.') parts.push(part)
  }
  return parts.join('/')
}

/**
 * The files a `.d.ts` path may be: `./a.js` is `./a.d.ts`, `./a` is `./a.d.ts` or `./a/index.d.ts`,
 * and the package's folder itself, `.`, is `index.d.ts`.
 */
const candidates = (path: string) =>
  path === '' || path.endsWith('/')
    ? [`${path}index.d.ts`]
    : /\.d\.[cm]?ts$/.test(path)
      ? [path]
      : /\.[cm]?js$/.test(path)
        ? [path.replace(/\.([cm]?)js$/, '.d.$1ts')]
        : [`${path}.d.ts`, `${path}/index.d.ts`]

/**
 * The type declarations of packages and of everything they import, by path under `/node_modules`,
 * fetched from jsDelivr as npm publishes them, with their `package.json` for TypeScript to resolve imports.
 * A package without types, such as React, takes those of `@types`.
 */
export async function collectTypes(
  packages: string[],
  fetchText: FetchText,
  jsxImportSource?: string,
) {
  const files = new Map<string, string>()
  const loaded = new Map<string, Promise<Package | undefined>>()
  // Each address is fetched once, whether or not it exists.
  const fetched = new Map<string, Promise<string | undefined>>()
  const once = (url: string) => {
    let text = fetched.get(url)
    if (!text) fetched.set(url, (text = fetchText(url)))
    return text
  }

  const load = (name: string, range: string): Promise<Package | undefined> => {
    let promise = loaded.get(name)
    if (!promise) {
      promise = (async () => {
        const text = await once(`${CDN}${name}@${range}/package.json`)
        if (text === undefined) return undefined
        const json = JSON.parse(text) as PackageJson
        if (!json.types && !json.typings && !typesIn(json.exports) && !name.startsWith('@types/')) {
          const mangled = name.startsWith('@') ? name.slice(1).replace('/', '__') : name
          return load(`@types/${mangled}`, 'latest')
        }
        files.set(`/node_modules/${name}/package.json`, text)
        return { name, version: json.version, json }
      })()
      loaded.set(name, promise)
    }
    return promise
  }

  const seen = new Set<string>()
  /** Fetches the file at the first candidate path that exists, and what it imports. */
  async function visit(pkg: Package, paths: string[]): Promise<void> {
    for (const path of paths) {
      const key = `/node_modules/${pkg.name}/${path}`
      if (seen.has(key)) return
      const text = await once(`${CDN}${pkg.name}@${pkg.version}/${path}`)
      if (text === undefined) continue
      if (seen.has(key)) return
      seen.add(key)
      files.set(key, text)
      const directory = path.split('/').slice(0, -1).join('/')
      await Promise.all(
        specifiers(text).map((specifier) =>
          specifier.startsWith('.')
            ? visit(pkg, candidates(join(directory, specifier)))
            : visitBare(specifier, pkg.json),
        ),
      )
      return
    }
  }

  async function visitBare(specifier: string, from?: PackageJson) {
    const segments = specifier.split('/')
    const name = segments.slice(0, specifier.startsWith('@') ? 2 : 1).join('/')
    const subpath = segments.slice(specifier.startsWith('@') ? 2 : 1).join('/')
    const range = from?.dependencies?.[name] ?? from?.peerDependencies?.[name] ?? 'latest'
    const pkg = await load(name, range)
    if (!pkg) return
    const exports = pkg.json.exports as Record<string, unknown> | undefined
    const exported = typesIn(exports?.[subpath ? `./${subpath}` : '.'])
    const entry = subpath
      ? (exported ?? subpath)
      : (exported ?? pkg.json.types ?? pkg.json.typings ?? 'index.d.ts')
    await visit(pkg, candidates(entry.replace(/^\.\//, '')))
  }

  await Promise.all(packages.map((name) => visitBare(name)))
  if (jsxImportSource) {
    // The JSX runtimes that TypeScript resolves for `jsxImportSource`.
    await Promise.all(
      [`${jsxImportSource}/jsx-runtime`, `${jsxImportSource}/jsx-dev-runtime`].map((s) =>
        visitBare(s),
      ),
    )
  }
  return files
}

/** The folder of an editor's file, from a name such as an exercise's id: only letters, digits, `-` and `_`. */
export const editorFolder = (name: string) => `/code/${name.replace(/[^\w-]/g, '_')}`

/**
 * The files that type `import { api } from './api'` in the editors of a folder:
 * the server's source, which exports `createApi`, and `api`, whose methods answer with promises of what its methods return.
 */
export function apiFiles(folder: string, source: string): [path: string, text: string][] {
  const client = [
    "import type { createApi } from './server'",
    '',
    'type Client<T> = {',
    '  [K in keyof T]: T[K] extends (...args: infer A) => infer R ? (...args: A) => Promise<Awaited<R>> : never',
    '}',
    '',
    "/** The exercise's server: each call answers after a moment, as a server would, or fails. */",
    'export declare const api: Client<ReturnType<typeof createApi>>',
    '',
  ].join('\n')
  return [
    [`${folder}/server.ts`, source],
    [`${folder}/api.d.ts`, client],
  ]
}
