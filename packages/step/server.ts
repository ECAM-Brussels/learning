// The language server of `.step` files and of MDX pages' `step` blocks, which the VS Code extension starts (packages/vscode, `dist/server.js`):
// the workspace's TypeScript, through Volar, reads each as the code it compiles to (`src/volar.ts`),
// beside the editor's own TypeScript server, which may be the native one, that loads no plugin.
import {
  createConnection,
  createServer,
  createTypeScriptProject,
  loadTsdkByPath,
} from '@volar/language-server/node'
import { findScriptLang } from './src/lang'
import { createStepServices } from './src/service'
import { createPageStepsLanguagePlugin, createStepLanguagePlugin } from './src/volar'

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
      languagePlugins: [
        createStepLanguagePlugin(findScriptLang),
        createPageStepsLanguagePlugin(findScriptLang),
      ],
    })),
    createStepServices(typescript),
  )
})
connection.onInitialized(() => server.initialized())
connection.onShutdown(() => server.shutdown())
