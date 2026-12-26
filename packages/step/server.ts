// The language server of `.step` files, which the VS Code extension starts (packages/vscode, `dist/server.js`):
// the workspace's TypeScript, through Volar, reads each as the code it compiles to (`src/volar.ts`),
// beside the editor's own TypeScript server, which may be the native one, that loads no plugin.
import {
  createConnection,
  createServer,
  createTypeScriptProject,
  loadTsdkByPath,
  type LanguageServicePlugin,
} from '@volar/language-server/node'
import { create as createTypeScriptServices } from 'volar-service-typescript'
import { URI } from 'vscode-uri'
import { compileErrors, createStepLanguagePlugin, findWordLength } from './src/volar'

/** What the compiler refuses in a `.step` file, at the blanks its code holds in place of the word refused. */
const stepErrors: LanguageServicePlugin = {
  name: 'step',
  capabilities: {
    diagnosticProvider: { interFileDependencies: false, workspaceDiagnostics: false },
  },
  create: (context) => ({
    provideDiagnostics(document) {
      const source = context.decodeEmbeddedDocumentUri(URI.parse(document.uri))?.[0]
      const found = source && compileErrors.get(String(source))
      if (!found) return []
      const length = findWordLength(found.source, found.error.offset)
      return [
        {
          range: { start: { line: 0, character: 0 }, end: { line: 0, character: length } },
          message: found.error.message,
          severity: 1,
          source: 'step',
        },
      ]
    },
  }),
}

const connection = createConnection()
const server = createServer(connection)

connection.listen()
connection.onInitialize((params) => {
  // The client gives the folder of the workspace's TypeScript, `node_modules/typescript/lib`.
  const options = params.initializationOptions as { typescript: { tsdk: string } }
  const { typescript, diagnosticMessages } = loadTsdkByPath(options.typescript.tsdk, params.locale)
  return server.initialize(
    params,
    createTypeScriptProject(typescript, diagnosticMessages, () => ({
      languagePlugins: [createStepLanguagePlugin()],
    })),
    [...createTypeScriptServices(typescript), stepErrors],
  )
})
connection.onInitialized(() => server.initialized())
connection.onShutdown(() => server.shutdown())
