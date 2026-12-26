import type ts from 'typescript'
import { compileStep } from './compile'
import { locate } from './map'
import { StepError } from './parse'

/** A mistake in a `.step` file, at its line and column, from 0. */
export type StepDiagnostic = {
  path: string
  line: number
  column: number
  length: number
  message: string
  severity: 'error' | 'warning'
}

/**
 * Type-checks `.step` files with TypeScript, as the code they compile to, in the project of `tsconfig`:
 * each error is reported where it is in the `.step` file.
 * A file is compiled from `read`, such as an editor's unsaved text, whatever its `.step.tsx` holds.
 * `typescript` is passed in, so that an editor uses the workspace's own.
 */
export function checkSteps(
  typescript: typeof ts,
  tsconfig: string,
  paths: string[],
  read: (path: string) => string = (path) => typescript.sys.readFile(path) ?? '',
): StepDiagnostic[] {
  const diagnostics: StepDiagnostic[] = []
  const compiled = new Map<string, { source: string; map: ReturnType<typeof compileStep> }>()
  for (const path of paths) {
    const source = read(path)
    try {
      compiled.set(`${path}.tsx`, { source, map: compileStep(source, path.split('/').at(-1)!) })
    } catch (error) {
      if (!(error instanceof StepError)) throw error
      diagnostics.push({
        path,
        ...locate(source, error.offset),
        length: 1,
        message: error.message,
        severity: 'error',
      })
    }
  }
  const config = typescript.getParsedCommandLineOfConfigFile(
    tsconfig,
    {},
    {
      ...typescript.sys,
      onUnRecoverableConfigFileDiagnostic: () => undefined,
    },
  )
  const options = { ...config?.options, noEmit: true }
  const host = typescript.createCompilerHost(options)
  const fileExists = host.fileExists.bind(host)
  const readFile = host.readFile.bind(host)
  const getSourceFile = host.getSourceFile.bind(host)
  host.fileExists = (file) => compiled.has(file) || fileExists(file)
  host.readFile = (file) => compiled.get(file)?.map.code ?? readFile(file)
  host.getSourceFile = (file, language, ...rest) => {
    const found = compiled.get(file)
    return found
      ? typescript.createSourceFile(file, found.map.code, language, true, typescript.ScriptKind.TSX)
      : getSourceFile(file, language, ...rest)
  }
  const program = typescript.createProgram([...compiled.keys()], options, host)
  for (const [file, { source, map }] of compiled) {
    const sourceFile = program.getSourceFile(file)!
    for (const diagnostic of [
      ...program.getSyntacticDiagnostics(sourceFile),
      ...program.getSemanticDiagnostics(sourceFile),
    ]) {
      const start = map.toSource(diagnostic.start ?? 0)
      diagnostics.push({
        path: file.slice(0, -'.tsx'.length),
        ...locate(source, start),
        length: Math.max(1, Math.min(diagnostic.length ?? 1, source.length - start)),
        message: typescript.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
        severity: diagnostic.category === typescript.DiagnosticCategory.Error ? 'error' : 'warning',
      })
    }
  }
  return diagnostics
}
