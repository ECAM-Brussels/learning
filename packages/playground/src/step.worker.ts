import { StepError } from '@learning/step/parse'
import { createStepServices } from '@learning/step/service'
import { createStepLanguagePlugin } from '@learning/step/volar'
import {
  createTypeScriptWorkerLanguageService,
  type FileStat,
  type FileSystem,
  FileType,
  type WorkerLanguageService,
} from '@volar/monaco/worker'
import { initialize } from 'monaco-editor/internal/common/initialize'
import ts from 'typescript'
import { URI } from 'vscode-uri'
import type { PlaygroundTypes } from '../types.vite'
import { checkExamples } from './stepExamples'

/**
 * The language server of `.step` files that VS Code runs (`packages/step/server.ts`), in Monaco's worker:
 * the same Volar plugins read each file as the TypeScript it compiles to,
 * with the platform's types, which the editor sends as it starts it (`StepEditor.tsx`),
 * and TypeScript's lib files, which the worker holds, as Monaco's own TypeScript worker does.
 */
const LIB = '/node_modules/typescript/lib/'
const libs = new Map(
  Object.entries(
    import.meta.glob<string>('../../../node_modules/typescript/lib/lib.*.d.ts', {
      query: '?raw',
      import: 'default',
      eager: true,
    }),
  ).map(([file, text]) => [LIB + file.split('/').at(-1)!, text]),
)

function createFileSystem({ files }: PlaygroundTypes): FileSystem {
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
      folders
        .get(folder)!
        .set(parts[i]!, i === parts.length - 1 ? FileType.File : FileType.Directory)
    }
  }
  const stat = (type: FileType): FileStat => ({ type, ctime: 0, mtime: 0, size: 0 })
  return {
    stat: ({ path }) =>
      contents.has(path)
        ? stat(FileType.File)
        : folders.has(path)
          ? stat(FileType.Directory)
          : undefined,
    readFile: ({ path }) => contents.get(path),
    readDirectory: ({ path }) => [...(folders.get(path) ?? [])],
  }
}

self.onmessage = () => {
  initialize((context, types: PlaygroundTypes) => {
    let service: WorkerLanguageService | undefined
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
        env: { workspaceFolders: [URI.file('/')], fs: createFileSystem(types) },
        uriConverter: {
          asUri: (fileName) => URI.file(fileName),
          asFileName: (uri) => uri.path,
        },
        workerContext: context,
        // What the playground needs beyond what VS Code checks: an example to show, in JSX.
        languagePlugins: [
          createStepLanguagePlugin(
            () => 'fr',
            (source) =>
              checkExamples(source).map(({ message, offset }) => new StepError(message, offset)),
          ),
        ],
        languageServicePlugins: createStepServices(ts),
      }))
    return new Proxy(
      {},
      {
        get(_, method) {
          const value: unknown = Reflect.get(create(), method)
          return typeof value === 'function'
            ? (value as (...args: unknown[]) => unknown).bind(service)
            : value
        },
      },
    )
  })
}
