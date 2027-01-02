import { listStepFences } from '@learning/mdx/fence'
import type { IScriptSnapshot, LanguagePlugin, VirtualCode } from '@volar/language-core'
import type {} from '@volar/typescript'
import ts from 'typescript'
import { compileStep } from './compile'
import { lintStep, type StepIssue } from './lint'
import { readPageSteps } from './page'
import { StepError } from './parse'

/**
 * A mistake of a `.step` file, and where its virtual code holds blanks for it, mapped to the word it refuses,
 * or to what it could write more simply (`issue`, `lintStep`).
 */
export type CompileError = {
  error: StepError
  generated: number
  length: number
  issue?: StepIssue
}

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
      return createStepCode(snapshot.getText(0, snapshot.getLength()), path, readLang(path), check)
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

/**
 * The TypeScript a `.step` file compiles to, mapped to it, after blanks for each mistake the compiler finds,
 * or for a page, the TypeScript its `step` blocks compile to (`readPageSteps`), mapped to the page.
 */
function createStepCode(
  source: string,
  path: string,
  lang: string,
  check?: (source: string) => StepError[],
  isPage = false,
): VirtualCode {
  const errors: StepError[] = []
  let compiled: ReturnType<typeof compileStep> | undefined
  try {
    compiled = compileStep(source, path.split('/').at(-1)!, (error) => errors.push(error), lang)
  } catch (error) {
    if (!(error instanceof StepError)) throw error
    errors.push(error)
  }
  if (compiled) errors.push(...(check?.(source) ?? []))
  let header = ''
  const found: CompileError[] = []
  // A missing empty line is for `bun run lint` to add, not to underline while someone types.
  const issues =
    errors.every(({ rewrite }) => rewrite) && compiled
      ? lintStep(source, compiled, isPage).filter(({ rule }) => rule !== 'spacing')
      : []
  for (const error of errors) {
    const length = findWordLength(source, error.offset)
    found.push({
      error,
      generated: header.length,
      length,
      // French prose, which the editor corrects as it does code that could be simpler.
      ...(error.rewrite && {
        issue: {
          rule: 'prose',
          message: error.message,
          start: error.offset,
          end: error.offset + length,
          severity: 'error' as const,
          fix: [error.rewrite],
        },
      }),
    })
    header += `${' '.repeat(length)} `
  }
  for (const issue of issues) {
    const length = issue.end - issue.start
    found.push({
      error: new StepError(issue.message, issue.start),
      generated: header.length,
      length,
      issue,
    })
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
}

/**
 * MDX pages for the `.step` language server, each read as the `.step` file its `step` blocks make (`readPageSteps`):
 * hover, completion, go-to-definition and TypeScript's errors in a block, at its place in the page.
 * The rest of the page is blank, which the MDX extension's own server reads.
 */
export function createPageStepsLanguagePlugin<T>(
  readLang: (path: string) => string,
): LanguagePlugin<T> {
  return {
    getLanguageId: (scriptId) => (String(scriptId).endsWith('.mdx') ? 'mdx' : undefined),
    createVirtualCode(scriptId, languageId, snapshot): VirtualCode | undefined {
      if (languageId !== 'mdx') return undefined
      const path = String(scriptId)
      const page = snapshot.getText(0, snapshot.getLength())
      return createStepCode(readPageSteps(page), path, readLang(path), undefined, true)
    },
    typescript: {
      extraFileExtensions: [
        { extension: 'mdx', isMixedContent: true, scriptKind: ts.ScriptKind.Deferred },
      ],
      getServiceScript: (root) => ({
        code: root,
        extension: '.tsx',
        scriptKind: ts.ScriptKind.TSX,
      }),
    },
  }
}

/**
 * Adds to a program, as `bun run typecheck` creates it, a `page.mdx.step` beside each MDX page that has `step` blocks:
 * the `.step` file they make (`readPageSteps`), which `createStepLanguagePlugin` reads,
 * its offsets those of the page, so that a mistake is reported at its line and column in the page.
 * Volar's \`tsc\` takes a single script of each file, the page's own, and no extra ones.
 */
export function addPageSteps(options: ts.CreateProgramOptions) {
  const pages = new Map<string, string>()
  for (const name of options.rootNames.filter((name) => name.endsWith('.mdx'))) {
    const page = options.host?.readFile(name)
    if (page && listStepFences(page).length > 0) pages.set(`${name}.step`, readPageSteps(page))
  }
  if (pages.size === 0 || !options.host) return
  const host = options.host
  options.rootNames = [...options.rootNames, ...pages.keys()]
  options.host = {
    ...host,
    fileExists: (name) => pages.has(name) || host.fileExists(name),
    readFile: (name) => pages.get(name) ?? host.readFile(name),
    getSourceFile: (name, version, ...rest) => {
      const steps = pages.get(name)
      if (steps === undefined) return host.getSourceFile(name, version, ...rest)
      const file = ts.createSourceFile(name, steps, version)
      // An incremental build tells a file's versions apart, as it does those of the files it reads.
      ;(file as { version?: string }).version = ts.sys.createHash?.(steps) ?? steps
      return file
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
