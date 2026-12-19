import { describe, expect, setDefaultTimeout, test } from 'bun:test'
import ts from 'typescript'
import { apiFiles, collectTypes, editorFolder } from './types'

// Type-checking with TypeScript takes seconds while other suites run alongside.
setDefaultTimeout(15_000)

/** npm as jsDelivr serves it, for a few made-up packages: `name@range/path`. */
const npm: Record<string, string> = {
  'lib@latest/package.json': JSON.stringify({
    version: '2.0.0',
    exports: {
      '.': { browser: { types: './types/index.d.ts' } },
      './jsx-runtime': { types: './types/jsx.d.ts' },
      './jsx-dev-runtime': { types: './types/jsx.d.ts' },
    },
    dependencies: { dep: '^1.2.0' },
  }),
  'lib@2.0.0/types/index.d.ts': [
    '/// <reference path="global.d.ts" />',
    "/** @example import { x } from 'not-a-module' */",
    "export * from './a.js'",
    "export type { D } from 'dep'",
  ].join('\n'),
  'lib@2.0.0/types/global.d.ts': 'declare var lib: 1',
  'lib@2.0.0/types/a.d.ts': "import type { Sub } from './sub'\nexport type A = Sub",
  'lib@2.0.0/types/sub/index.d.ts': "export type Sub = 1\nexport type { Sub as Again } from '.'",
  'lib@2.0.0/types/jsx.d.ts': 'export namespace JSX {}',
  'dep@^1.2.0/package.json': JSON.stringify({ version: '1.3.0' }),
  '@types/dep@latest/package.json': JSON.stringify({ version: '1.3.5', types: 'index.d.ts' }),
  '@types/dep@1.3.5/index.d.ts': 'export type D = 2',
}
const requested: string[] = []
const fetchText = (url: string) => {
  const key = url.replace('https://cdn.jsdelivr.net/npm/', '')
  requested.push(key)
  return Promise.resolve(npm[key])
}

describe('collectTypes', () => {
  test("follows a package's imports, takes @types for one without types, and its JSX runtime", async () => {
    const files = await collectTypes(['lib'], fetchText, 'lib')
    expect([...files.keys()].sort()).toEqual([
      '/node_modules/@types/dep/index.d.ts',
      '/node_modules/@types/dep/package.json',
      '/node_modules/lib/package.json',
      '/node_modules/lib/types/a.d.ts',
      '/node_modules/lib/types/global.d.ts',
      '/node_modules/lib/types/index.d.ts',
      '/node_modules/lib/types/jsx.d.ts',
      '/node_modules/lib/types/sub/index.d.ts',
    ])
    expect(requested.some((key) => key.includes('not-a-module'))).toBe(false)
    // Only `./sub` is tried before `./sub/index.d.ts`.
    expect(requested.filter((key) => !(key in npm))).toEqual(['lib@2.0.0/types/sub.d.ts'])
  })
})

describe('apiFiles', () => {
  /** The errors TypeScript finds in a student's file, beside the files of its folder. */
  function errors(files: [string, string][], student: string) {
    const sources = new Map([...files, ['/code/shop/1.ts', student]])
    const options: ts.CompilerOptions = {
      strict: true,
      noEmit: true,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      target: ts.ScriptTarget.ESNext,
      lib: ['lib.esnext.d.ts'],
    }
    const host = ts.createCompilerHost(options)
    const { getSourceFile, fileExists, readFile } = host
    host.getSourceFile = (name, version) => {
      const text = sources.get(name)
      return text === undefined
        ? getSourceFile.call(host, name, version)
        : ts.createSourceFile(name, text, version)
    }
    host.fileExists = (name) => sources.has(name) || fileExists.call(host, name)
    host.readFile = (name) => sources.get(name) ?? readFile.call(host, name)
    host.directoryExists = (name) =>
      [...sources.keys()].some((path) => path.startsWith(`${name}/`)) ||
      ts.sys.directoryExists(name)
    const program = ts.createProgram(['/code/shop/1.ts'], options, host)
    return ts
      .getPreEmitDiagnostics(program, program.getSourceFile('/code/shop/1.ts'))
      .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'))
  }

  const source = [
    "export type Rayon = 'epicerie' | 'frais'",
    'export const createApi = () => ({',
    "  listerArticles: (rayon: Rayon) => [{ id: 1, titre: 'Riz', rayon }],",
    '  compter: async () => 3,',
    '})',
  ].join('\n')

  test("types each method of the server as a promise of what it returns, in the exercise's folder", () => {
    const folder = editorFolder('courses async/1')
    expect(folder).toBe('/code/courses_async_1')
    const files = apiFiles('/code/shop', source)
    expect(
      errors(
        files,
        [
          "import { api } from './api'",
          "const articles: { titre: string }[] = await api.listerArticles('frais')",
          'const total: number = await api.compter()',
        ].join('\n'),
      ),
    ).toEqual([])
    const wrong = errors(files, "import { api } from './api'\nawait api.listerArticles('cave')")
    expect(wrong).toHaveLength(1)
    expect(wrong[0]).toContain('"cave"')
    expect(
      errors(files, "import { api } from './api'\nconst n: number = api.compter()"),
    ).toHaveLength(1)
  })
})
