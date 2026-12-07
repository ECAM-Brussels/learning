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

/**
 * Underlines what Ruff finds in a Python editor's code as it is typed:
 * syntax errors and names that don't exist in red, the rest (an unused import…) as warnings.
 * Ruff reads the code alone, so types aren't checked.
 */
export function lintPython(
  monaco: typeof Monaco,
  model: Monaco.editor.ITextModel,
  options: { math?: boolean | undefined },
): Monaco.IDisposable {
  let timer: ReturnType<typeof setTimeout> | undefined
  const lint = async () => {
    const workspace = (await loadRuff())[options.math ? 'math' : 'plain']
    if (model.isDisposed()) return
    const diagnostics = workspace.check(model.getValue()) as Diagnostic[]
    monaco.editor.setModelMarkers(
      model,
      'ruff',
      diagnostics.map((diagnostic) => {
        const code = diagnostic.code ?? ''
        const unused = code === 'F401'
        return {
          severity: ERRORS.test(code)
            ? monaco.MarkerSeverity.Error
            : unused
              ? monaco.MarkerSeverity.Hint
              : monaco.MarkerSeverity.Warning,
          message: MESSAGES[code]?.(diagnostic.message) ?? diagnostic.message,
          startLineNumber: diagnostic.start_location.row,
          startColumn: diagnostic.start_location.column,
          endLineNumber: diagnostic.end_location.row,
          endColumn: diagnostic.end_location.column,
          ...(unused ? { tags: [monaco.MarkerTag.Unnecessary] } : {}),
        }
      }),
    )
  }
  const schedule = (delay: number) => {
    clearTimeout(timer)
    // Ruff failing to load leaves the editor as it was, without underlines.
    timer = setTimeout(() => void lint().catch(() => undefined), delay)
  }
  schedule(0)
  // A pause in the typing: a half-typed name isn't underlined at each key.
  const listener = model.onDidChangeContent(() => schedule(400))
  return {
    dispose() {
      clearTimeout(timer)
      listener.dispose()
    },
  }
}
