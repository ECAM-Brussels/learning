import type { IScriptSnapshot, LanguagePlugin, VirtualCode } from '@volar/language-core'
import type {} from '@volar/typescript'
import ts from 'typescript'
import { compileStep } from './compile'
import { StepError } from './parse'

/** What a `.step` file's last version couldn't compile, by its path, with that version's text. */
export const compileErrors = new Map<string, { error: StepError; source: string }>()

/**
 * `.step` files for Volar: each read as the TypeScript it compiles to, which TypeScript's server type-checks
 * as the file is edited, with hover, completion, go-to-definition and rename on its names
 * (`createMappings` in `map.ts`). A file that doesn't compile reads as an empty module, its mistake kept in `compileErrors`.
 * Volar runs it in VS Code's TypeScript server (`typescript-plugin.ts`) and in `bun run typecheck`.
 */
export function createStepLanguagePlugin<T>(): LanguagePlugin<T> {
  return {
    getLanguageId: (scriptId) => (String(scriptId).endsWith('.step') ? 'step' : undefined),
    createVirtualCode(scriptId, languageId, snapshot): VirtualCode | undefined {
      if (languageId !== 'step') return undefined
      const path = String(scriptId)
      const source = snapshot.getText(0, snapshot.getLength())
      try {
        const compiled = compileStep(source, path.split('/').at(-1)!)
        compileErrors.delete(path)
        return createCode(compiled.code, compiled.createMappings(source))
      } catch (error) {
        if (!(error instanceof StepError)) throw error
        compileErrors.set(path, { error, source })
        return createCode('export {}\n', [])
      }
    },
    typescript: {
      extraFileExtensions: [
        { extension: 'step', isMixedContent: true, scriptKind: ts.ScriptKind.Deferred },
      ],
      getServiceScript: (root) => ({
        code: root,
        extension: '.tsx',
        scriptKind: ts.ScriptKind.TSX,
      }),
    },
  }
}

function createCode(code: string, mappings: VirtualCode['mappings']): VirtualCode {
  const snapshot: IScriptSnapshot = {
    getText: (start, end) => code.slice(start, end),
    getLength: () => code.length,
    getChangeRange: () => undefined,
  }
  return { id: 'root', languageId: 'typescriptreact', snapshot, mappings }
}
