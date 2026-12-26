// The language server of `.step` files, which the VS Code extension starts (packages/vscode, `dist/server.js`):
// the workspace's TypeScript, through Volar, reads each as the code it compiles to (`src/volar.ts`),
// beside the editor's own TypeScript server, which may be the native one, that loads no plugin.
import {
  createConnection,
  createServer,
  createTypeScriptProject,
  loadTsdkByPath,
} from '@volar/language-server/node'
import { create as createTypeScriptServices } from 'volar-service-typescript'
import { createStepValues, stepErrors } from './src/service'
import { createStepLanguagePlugin } from './src/volar'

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
    [...createTypeScriptServices(typescript), stepErrors, createStepValues(typescript)],
  )
})
connection.onInitialized(() => server.initialized())
connection.onShutdown(() => server.shutdown())
