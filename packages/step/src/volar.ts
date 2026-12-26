import type { IScriptSnapshot, LanguagePlugin, VirtualCode } from '@volar/language-core'
import type {} from '@volar/typescript'
import ts from 'typescript'
import { compileStep } from './compile'
import { StepError } from './parse'

/** What a `.step` file's last version couldn't compile, by its path, with that version's text. */
export const compileErrors = new Map<string, { error: StepError; source: string }>()

/**
 * `.step` files for Volar: each read as the TypeScript it compiles to, which TypeScript type-checks
 * as the file is edited, with hover, completion, go-to-definition and rename on its names
 * (`createMappings` in `map.ts`). A file that doesn't compile reads as an empty module, its mistake kept in `compileErrors`.
 * Volar runs it in the `.step` language server (`server.ts`) and in `bun run typecheck`.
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
        // Blanks as long as the word refused, mapped to it, where `stepErrors` reports it.
        const length = findWordLength(source, error.offset)
        return createCode(`${' '.repeat(length)}\nexport {}\n`, [
          {
            sourceOffsets: [error.offset],
            generatedOffsets: [0],
            lengths: [length],
            data: { verification: true },
          },
        ])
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

/** The length of the word at `offset`, at least 1. */
export function findWordLength(source: string, offset: number) {
  return Math.max(1, /^\S*/.exec(source.slice(offset))![0].length)
}

function createCode(code: string, mappings: VirtualCode['mappings']): VirtualCode {
  const snapshot: IScriptSnapshot = {
    getText: (start, end) => code.slice(start, end),
    getLength: () => code.length,
    getChangeRange: () => undefined,
  }
  return { id: 'root', languageId: 'typescriptreact', snapshot, mappings }
}
