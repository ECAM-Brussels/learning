import type { IScriptSnapshot, LanguagePlugin, VirtualCode } from '@volar/language-core'
import type {} from '@volar/typescript'
import ts from 'typescript'
import { compileStep } from './compile'
import { StepError } from './parse'

/** A mistake of a `.step` file, and where its virtual code holds blanks for it, mapped to the word it refuses. */
export type CompileError = { error: StepError; generated: number; length: number }

/** What the compiler refused in each `.step` file's last version, by its path. */
export const compileErrors = new Map<string, CompileError[]>()

/**
 * `.step` files for Volar: each read as the TypeScript it compiles to, which TypeScript type-checks
 * as the file is edited, with hover, completion, go-to-definition and rename on its names
 * (`createMappings` in `map.ts`). Volar runs it in the `.step` language server (`server.ts`) and in `bun run typecheck`.
 * The code starts with blanks for each mistake the compiler finds (`compileErrors`), which the server reports.
 * A mistake that leaves the rest whole, such as a `#` with no value, keeps the code after them,
 * so that hover and completion work on while it is fixed; any other leaves an empty module.
 * `readLang` gives the language of a file's prose from its id, a path or a URI (`findScriptLang` on disk),
 * and `check` what else an editor refuses in a file, reported as the compiler's mistakes are.
 */
export function createStepLanguagePlugin<T>(
  readLang: (path: string) => string,
  check?: (source: string) => StepError[],
): LanguagePlugin<T> {
  return {
    getLanguageId: (scriptId) => (String(scriptId).endsWith('.step') ? 'step' : undefined),
    createVirtualCode(scriptId, languageId, snapshot): VirtualCode | undefined {
      if (languageId !== 'step') return undefined
      const path = String(scriptId)
      const source = snapshot.getText(0, snapshot.getLength())
      const errors: StepError[] = []
      let compiled: ReturnType<typeof compileStep> | undefined
      try {
        compiled = compileStep(
          source,
          path.split('/').at(-1)!,
          (error) => errors.push(error),
          readLang(path),
        )
      } catch (error) {
        if (!(error instanceof StepError)) throw error
        errors.push(error)
      }
      if (compiled) errors.push(...(check?.(source) ?? []))
      let header = ''
      const found: CompileError[] = []
      for (const error of errors) {
        const length = findWordLength(source, error.offset)
        found.push({ error, generated: header.length, length })
        header += `${' '.repeat(length)} `
      }
      header += '\n'
      compileErrors.set(path, found)
      const mappings: VirtualCode['mappings'] = found.map(({ error, generated, length }) => ({
        sourceOffsets: [error.offset],
        generatedOffsets: [generated],
        lengths: [length],
        data: { verification: true },
      }))
      if (!compiled) return createCode(`${header}export {}\n`, mappings)
      for (const mapping of compiled.createMappings(source))
        mappings.push({
          ...mapping,
          generatedOffsets: mapping.generatedOffsets.map((offset) => offset + header.length),
        })
      return createCode(header + compiled.code, mappings)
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
