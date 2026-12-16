import type { Diagnostic, Workspace } from '@astral-sh/ruff-wasm-web'
import type * as Monaco from 'monaco-editor'

/** The names the dual numbers of `math` define before the student's code runs. */
const DUAL_NUMBERS = ['Dual', 'epsilon', 'delta', 'eps']

/**
 * Ruff's default rules, without those that only nag beginners' short programs:
 * unused variables (F841), `l` as a name (E741, as in `moyenne(l)`), a lambda given a name (E731),
 * several statements on a line (E701, E702, E703) and star imports (F403, F405, `from math import *`).
 */
const SETTINGS = {
  lint: {
    select: ['E4', 'E7', 'E9', 'F'],
    ignore: ['F841', 'E741', 'E731', 'E701', 'E702', 'E703', 'F403', 'F405'],
  },
}

/** Milliseconds without a keystroke before the code is linted again: a half-typed name isn't underlined at each key. */
export const LINT_DELAY = 400

/** The rules a run would fail on: a syntax error, an undefined name, `return` outside a function… */
const ERRORS = /^(invalid-syntax|F821|F822|F823|F7|F63|F50|E9)/

const MESSAGES: Record<string, (message: string) => string> = {
  F821: (message) => message.replace(/^Undefined name (.*)$/, 'Nom non défini : $1'),
  F401: (message) =>
    message.replace(/^(.*) imported but unused.*$/, '$1 est importé mais pas utilisé'),
}

let workspaces: Promise<Record<'plain' | 'math', Workspace>> | undefined
/** Ruff, compiled to WebAssembly (3.6 MB compressed): loaded on the first Python editor of a page. */
function loadRuff() {
  return (workspaces ??= import('@astral-sh/ruff-wasm-web').then(async (ruff) => {
    await ruff.default()
    const workspace = (builtins: string[]) =>
      new ruff.Workspace({ ...SETTINGS, builtins }, ruff.PositionEncoding.Utf16)
    return { plain: workspace([]), math: workspace(DUAL_NUMBERS) }
  }))
}

/** What Ruff finds in a line, its positions counted from 1 in UTF-16 code units, as both editors count. */
export type PythonDiagnostic = {
  /** An error fails the run; a hint is an unused import, shown faded rather than underlined. */
  severity: 'error' | 'warning' | 'hint'
  message: string
  start: { line: number; column: number }
  end: { line: number; column: number }
}

/**
 * Lints Python code with Ruff, loaded on the first call, and words its messages for students.
 * Ruff reads the code alone, so types aren't checked.
 */
export async function checkPython(
  code: string,
  options: { math?: boolean | undefined },
): Promise<PythonDiagnostic[]> {
  const workspace = (await loadRuff())[options.math ? 'math' : 'plain']
  return (workspace.check(code) as Diagnostic[]).map((diagnostic) => {
    const code = diagnostic.code ?? ''
    return {
      severity: ERRORS.test(code) ? 'error' : code === 'F401' ? 'hint' : 'warning',
      message: MESSAGES[code]?.(diagnostic.message) ?? diagnostic.message,
      start: { line: diagnostic.start_location.row, column: diagnostic.start_location.column },
      end: { line: diagnostic.end_location.row, column: diagnostic.end_location.column },
    }
  })
}

/**
 * Underlines what Ruff finds in a Monaco editor's code as it is typed:
 * syntax errors and names that don't exist in red, the rest (an unused import…) as warnings.
 */
export function lintPython(
  monaco: typeof Monaco,
  model: Monaco.editor.ITextModel,
  options: { math?: boolean | undefined },
): Monaco.IDisposable {
  const SEVERITIES = {
    error: monaco.MarkerSeverity.Error,
    warning: monaco.MarkerSeverity.Warning,
    hint: monaco.MarkerSeverity.Hint,
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  const lint = async () => {
    const diagnostics = await checkPython(model.getValue(), options)
    if (model.isDisposed()) return
    monaco.editor.setModelMarkers(
      model,
      'ruff',
      diagnostics.map(({ severity, message, start, end }) => ({
        severity: SEVERITIES[severity],
        message,
        startLineNumber: start.line,
        startColumn: start.column,
        endLineNumber: end.line,
        endColumn: end.column,
        ...(severity === 'hint' ? { tags: [monaco.MarkerTag.Unnecessary] } : {}),
      })),
    )
  }
  const schedule = (delay: number) => {
    clearTimeout(timer)
    // Ruff failing to load leaves the editor as it was, without underlines.
    timer = setTimeout(() => void lint().catch(() => undefined), delay)
  }
  schedule(0)
  const listener = model.onDidChangeContent(() => schedule(LINT_DELAY))
  return {
    dispose() {
      clearTimeout(timer)
      listener.dispose()
    },
  }
}
