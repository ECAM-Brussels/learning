// The plugin that VS Code's TypeScript server loads for `.step` files (`packages/vscode` bundles it):
// Volar gives it the code each file compiles to, and this adds what the compiler refuses as an error.
import { createLanguageServicePlugin } from '@volar/typescript/lib/quickstart/createLanguageServicePlugin.js'
import type ts from 'typescript'
import { compileErrors, createStepLanguagePlugin } from './src/volar'

const volar = createLanguageServicePlugin(() => ({ languagePlugins: [createStepLanguagePlugin()] }))

const factory: ts.server.PluginModuleFactory = (modules) => {
  const plugin = volar(modules)
  const typescript = modules.typescript
  return {
    ...plugin,
    create(info) {
      // Volar's service is a proxy, on which an assigned method is ignored: this one reads it instead.
      const service = plugin.create(info)
      const addCompileError = (fileName: string, diagnostics: ts.DiagnosticWithLocation[]) => {
        const error = compileErrors.get(fileName)
        if (!error) return diagnostics
        const file = typescript.createSourceFile(
          fileName,
          error.source,
          typescript.ScriptTarget.Latest,
        )
        const start = error.error.offset
        const word = /^\S*/.exec(error.source.slice(start))![0]
        return [
          ...diagnostics,
          {
            file,
            start,
            length: Math.max(1, word.length),
            messageText: error.error.message,
            category: typescript.DiagnosticCategory.Error,
            code: 0,
            source: 'step',
          },
        ]
      }
      return new Proxy(service, {
        get(target, key, receiver) {
          if (key === 'getSyntacticDiagnostics')
            return (fileName: string) =>
              addCompileError(fileName, target.getSyntacticDiagnostics(fileName))
          return Reflect.get(target, key, receiver) as unknown
        },
      })
    },
  }
}

// TypeScript's server requires the plugin's module and calls it.
module.exports = factory
