import path from 'node:path'
import ts from 'typescript'
import type { Plugin } from 'vite'

const ID = 'virtual:playground-types'
const RESOLVED = `\0${ID}`

const root = path.resolve(import.meta.dirname, '../..')
const sources = ['src/globals.ts', 'src/components.ts'].map((file) =>
  path.join(import.meta.dirname, file),
)

/**
 * Modules whose types a page never meets: the database, authentication and the server,
 * and the libraries of the components' insides (editors, Python, charts).
 * Each becomes a module of `any`, which keeps the editor's types a few megabytes rather than fifteen.
 */
const STUBBED = [
  /^@learning\/(db|auth|repl|mdx)(\/|$)/,
  /^(better-auth|drizzle-orm|kysely|zod|postgres|jose|yaml|satteri|katex|mathlive|pyodide)(\/|$)/,
  /^(monaco-editor|jsxgraph|codemirror|tailwind-merge)(\/|$)/,
  /^@(codemirror|fortawesome|better-auth)\//,
  /^(node|bun|virtual):/,
  /^bun$/,
]
export const STUB = 'stub.d.ts'
const stubPath = path.join(root, STUB)
const stubText = 'declare const stub: any\nexport = stub\n'

/**
 * The sources TypeScript reads to know what a page of the playground uses without importing it,
 * each by its path from the repository's root, with where each bare module name leads:
 * Monaco's worker has no `node_modules` to look in.
 */
export type PlaygroundTypes = { files: Record<string, string>; paths: Record<string, string[]> }

function collectTypes(): PlaygroundTypes {
  const config = ts.readConfigFile(path.join(root, 'tsconfig.json'), (file) =>
    ts.sys.readFile(file),
  )
  const options = {
    ...ts.parseJsonConfigFileContent(config.config, ts.sys, root).options,
    types: [],
    noEmit: true,
  }
  const host = ts.createCompilerHost(options)
  const readFile = host.readFile.bind(host)
  host.readFile = (file) => (file === stubPath ? stubText : readFile(file))
  const fileExists = host.fileExists.bind(host)
  host.fileExists = (file) => file === stubPath || fileExists(file)
  const paths: Record<string, string[]> = {}
  const relative = (file: string) => path.relative(root, file).split(path.sep).join('/')
  host.resolveModuleNameLiterals = (literals, containingFile, _redirect, compilerOptions) =>
    literals.map(({ text }) => {
      if (STUBBED.some((pattern) => pattern.test(text))) {
        if (!text.startsWith('.')) paths[text] = [STUB]
        return {
          resolvedModule: { resolvedFileName: stubPath, extension: ts.Extension.Dts },
        }
      }
      const resolved = ts.resolveModuleName(text, containingFile, compilerOptions, host)
      const file = resolved.resolvedModule?.resolvedFileName
      if (file && !text.startsWith('.') && !paths[text]) paths[text] = [relative(file)]
      return resolved
    })
  const program = ts.createProgram(sources, options, host)
  const files: Record<string, string> = {}
  for (const file of program.getSourceFiles()) {
    // Monaco's worker has the standard library's own.
    if (program.isSourceFileDefaultLibrary(file)) continue
    files[relative(file.fileName)] = file.text
  }
  return { files, paths }
}

/**
 * `virtual:playground-types`: the types the playground's editor checks a page against (`Editor.tsx`),
 * read from the repository when the playground first asks for them.
 * The dev server reads them once: restart it to see a change to a step's types there.
 */
export function playgroundTypes(): Plugin {
  let types: string | undefined
  return {
    name: 'playground-types',
    resolveId: (id) => (id === ID ? RESOLVED : undefined),
    load(id) {
      if (id !== RESOLVED) return undefined
      types ??= JSON.stringify(collectTypes())
      return `export default JSON.parse(${JSON.stringify(types)})`
    },
  }
}
