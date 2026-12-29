import { StepError } from '@learning/step/parse'
import { createStepServices } from '@learning/step/service'
import { createPageStepsLanguagePlugin, createStepLanguagePlugin } from '@learning/step/volar'
import {
  createTypeScriptWorkerLanguageService,
  type FileStat,
  type FileSystem,
  type FileType,
  type LanguageServiceEnvironment,
  type WorkerLanguageService,
} from '@volar/monaco/worker'
import { initialize } from 'monaco-editor/internal/common/initialize'
import ts from 'typescript'
import lib from 'virtual:typescript-lib'
import { URI } from 'vscode-uri'
import type { PlaygroundTypes } from '../types.vite'
import { checkExamples } from './stepExamples'

/**
 * The language server of `.step` files and pages' `step` blocks that VS Code runs (`packages/step/server.ts`), in Monaco's worker:
 * the same Volar plugins read each file as the TypeScript it compiles to,
 * with the platform's types, which the editor sends as it starts it (`StepEditor.tsx`),
 * and TypeScript's lib files, which the worker holds, as Monaco's own TypeScript worker does.
 */
const LIB = '/node_modules/typescript/lib/'
const libs = new Map(Object.entries(lib).map(([name, text]) => [LIB + name, text]))

/**
 * Volar's `FileType`, which its `export *` of a CommonJS module leaves out of Vite's prebundled worker:
 * importing it makes the worker fail as it loads, on the dev server.
 */
// eslint-disable-next-line @typescript-eslint/no-unsafe-enum-assignment -- Its `File`, which the worker can't import.
const FILE = 1 as FileType
// eslint-disable-next-line @typescript-eslint/no-unsafe-enum-assignment -- Its `Directory`.
const DIRECTORY = 2 as FileType

type Models = () => { uri: { path: string } }[]
type Watcher = Parameters<NonNullable<LanguageServiceEnvironment['onDidChangeWatchedFiles']>>[0]
type FileEvent = Parameters<Watcher>[0]['changes'][number]
/** LSP's `FileChangeType`, whose module the worker doesn't load. */
const CREATED = 1 as FileEvent['type']
const DELETED = 3 as FileEvent['type']

/**
 * The platform's types and TypeScript's lib files, and the `.step` files open in the editors,
 * which a file imports as `./Factor.step`: TypeScript asks the file system whether one exists before it reads it.
 */
function createFileSystem({ files }: PlaygroundTypes, models: Models): FileSystem {
  const contents = new Map([
    ...Object.entries(files).map(([file, text]) => [`/${file}`, text] as const),
    ...libs,
  ])
  const folders = new Map<string, Map<string, FileType>>()
  for (const file of contents.keys()) {
    const parts = file.split('/')
    for (let i = 1; i < parts.length; i++) {
      const folder = parts.slice(0, i).join('/') || '/'
      if (!folders.has(folder)) folders.set(folder, new Map())
      folders.get(folder)!.set(parts[i]!, i === parts.length - 1 ? FILE : DIRECTORY)
    }
  }
  const stat = (type: FileType): FileStat => ({ type, ctime: 0, mtime: 0, size: 0 })
  return {
    stat: ({ path }) =>
      contents.has(path) || models().some((model) => model.uri.path === path)
        ? stat(FILE)
        : folders.has(path)
          ? stat(DIRECTORY)
          : undefined,
    readFile: ({ path }) => contents.get(path),
    readDirectory: ({ path }) => [...(folders.get(path) ?? [])],
  }
}

self.onmessage = () => {
  initialize((context, types: PlaygroundTypes) => {
    let service: WorkerLanguageService | undefined
    const models = () => context.getMirrorModels()
    // TypeScript remembers whether a file exists: it is told of each file opened or closed since the last request.
    const watchers = new Set<Watcher>()
    let open = new Set<string>()
    const notice = () => {
      const now = new Set(models().map((model) => model.uri.toString()))
      const changes: FileEvent[] = [
        ...[...now].filter((uri) => !open.has(uri)).map((uri) => ({ uri, type: CREATED })),
        ...[...open].filter((uri) => !now.has(uri)).map((uri) => ({ uri, type: DELETED })),
      ]
      open = now
      if (changes.length > 0) for (const watcher of watchers) watcher({ changes })
    }
    // Monaco calls this while it builds the server that `context` reads, which Volar does at once:
    // the service is made for the first request.
    const create = () =>
      (service ??= createTypeScriptWorkerLanguageService({
        typescript: ts,
        compilerOptions: {
          target: ts.ScriptTarget.ESNext,
          module: ts.ModuleKind.ESNext,
          moduleResolution: ts.ModuleResolutionKind.Bundler,
          jsx: ts.JsxEmit.Preserve,
          jsxImportSource: '@solidjs/web',
          strict: true,
          allowImportingTsExtensions: true,
          noEmit: true,
          skipLibCheck: true,
          types: [],
          baseUrl: '/',
          paths: types.paths,
        },
        env: {
          workspaceFolders: [URI.file('/')],
          fs: createFileSystem(types, models),
          onDidChangeWatchedFiles(watcher) {
            watchers.add(watcher)
            return { dispose: () => watchers.delete(watcher) }
          },
        },
        uriConverter: {
          asUri: (fileName) => URI.file(fileName),
          asFileName: (uri) => uri.path,
        },
        workerContext: context,
        // What the playground checks beyond what VS Code does: that its examples are JSX.
        languagePlugins: [
          createStepLanguagePlugin(
            () => 'fr',
            (source) =>
              checkExamples(source).map(({ message, offset }) => new StepError(message, offset)),
          ),
          // A page's `step` blocks, as the `.step` file they make.
          createPageStepsLanguagePlugin(() => 'fr'),
        ],
        languageServicePlugins: createStepServices(ts),
      }))
    return new Proxy(
      {},
      {
        get(_, method) {
          notice()
          const value: unknown = Reflect.get(create(), method)
          return typeof value === 'function'
            ? (value as (...args: unknown[]) => unknown).bind(service)
            : value
        },
      },
    )
  })
}
