import { noop } from 'es-toolkit'
import { dedent } from 'es-toolkit/string'
import type { PyodideAPI } from 'pyodide'
import type { Control, Options, PythonDone } from '.'
import type { Output as BaseOutput, Input } from '../types'

type Output = BaseOutput<PythonDone>

/** Python the runner adds to a run, each under its own name: its frames never show in a traceback. */
export type Helpers = {
  /** Dual numbers, for `math`. */
  dualNumbers: string
  /** The checks called by `expect`, for `test`. */
  checks: string
  /** Jedi's completions, signatures and help, for the editor. */
  complete: string
  /** `interact` and `fixed`, as the module `ipywidgets`. */
  widgets: string
}

/**
 * Runs Python code on one Pyodide instance, reporting each step through `post`:
 * `loading`, `importing`, `executing`, then `done` with the result, what was printed, or the error.
 * Pyodide is loaded on the first run, and again after a failed load.
 */
/** What a run uses of the globals dict, whose proxy Pyodide types loosely. */
type Globals = { clear: () => void; set: (name: string, value: unknown) => void }
/** A run's last value: a Python object kept by JavaScript, or a value converted to JavaScript. */
type PythonValue =
  // A proxy's toString is Python's str().
  | { _repr_latex_?: () => string; destroy?: () => void; toString: () => string }
  | string
  | number
  | boolean
  | null
  | undefined

export function createExecutor(load: () => Promise<PyodideAPI>, helpers: Helpers) {
  let pyodide: Promise<PyodideAPI> | undefined
  // Runs share the interpreter: run concurrently, a student's code could see the model answer's names.
  let queue: Promise<void> = Promise.resolve()
  const interpreter = () =>
    (pyodide ??= load().catch((error: unknown) => {
      pyodide = undefined
      throw error
    }))

  /**
   * Answers the editor with Jedi, from the code and what the last run left in its globals, which it keeps.
   * Only the import lines are read for packages: the line being typed is seldom valid Python.
   */
  async function complete({ id, code, options }: Input<Options>, post: (output: Output) => void) {
    const output: Output = { id, status: 'done' }
    try {
      const request = options!.complete!
      const py = await interpreter()
      post({ id, status: 'importing' })
      const imports = code
        .split('\n')
        .filter((line) => /^\s*(import|from)\s/.test(line))
        .join('\n')
      await py.loadPackagesFromImports(imports).catch(noop)
      await py.loadPackage('jedi')
      post({ id, status: 'executing' })
      // A module of its own, kept out of the student's globals, which runs clear.
      py.runPython(
        dedent /* python */ `
          import sys, types
          if "_learning_complete" not in sys.modules:
              module = types.ModuleType("_learning_complete")
              exec(compile(source, "complete.py", "exec"), module.__dict__)
              sys.modules["_learning_complete"] = module
        `,
        { globals: py.toPy({ source: helpers.complete }) as never },
      )
      const module = py.pyimport('_learning_complete') as unknown as {
        answer: (kind: string, code: string, line: number, column: number) => string
      }
      output.result = module.answer(request.kind, code, request.line, request.column)
    } catch (error) {
      output.error = error instanceof Error ? error.message : String(error)
    } finally {
      post(output)
    }
  }

  async function execute(input: Input<Options>, post: (output: Output) => void) {
    const { id, options } = input
    const shown = options?.hidden ? input.code.split('\n').length : undefined
    const code = options?.hidden ? `${input.code}\n${options.hidden}` : input.code
    const output: Output = { id, status: 'done' }
    // A check runs the student's code from within its own: imports and errors are the student's.
    const sources = [code, options?.source, options?.imports].filter((s) => s !== undefined)
    const widgets = sources.some((source) => source.includes('ipywidgets'))
    let loaded: PyodideAPI | undefined
    try {
      const py = (loaded = await interpreter())
      post({ id, status: 'importing' })
      for (const source of sources) await py.loadPackagesFromImports(source)
      if (options?.math || options?.test) await py.loadPackage('numpy')
      post({ id, status: 'executing' })
      const globals = py.globals as unknown as Globals
      // Code being typed is often invalid: its run fails as before, but leaves the last valid run's names,
      // which the editor's completions read.
      const compiles = py.runPython(
        dedent /* python */ `
          def _compiles(source):
              try:
                  compile(source, "<exec>", "exec")
                  return True
              except SyntaxError:
                  return False
          _compiles(source)
        `,
        { globals: py.toPy({ source: code }) as never },
      ) as boolean
      if (compiles) globals.clear()
      const helper = (source: string, filename: string) => {
        py.runPython(source, { filename })
      }
      helper(
        dedent /* python */ `
          import sys
          if "matplotlib.pyplot" in sys.modules:
              sys.modules["matplotlib.pyplot"].close("all")
        `,
        'reset.py',
      )
      if (sources.some((source) => source.includes('matplotlib'))) {
        helper(
          dedent /* python */ `
            import os
            os.environ["MPLBACKEND"] = "AGG"
          `,
          'reset.py',
        )
      }
      if (widgets) {
        // Made anew on each run, with the values the page sent: it holds the run's controls.
        py.runPython(
          dedent /* python */ `
            import sys, types
            module = types.ModuleType("ipywidgets")
            exec(compile(source, "ipywidgets.py", "exec"), module.__dict__)
            module._values = values
            sys.modules["ipywidgets"] = module
          `,
          {
            globals: py.toPy({ source: helpers.widgets, values: options?.widgets ?? {} }) as never,
          },
        )
      }
      if (options?.math) helper(helpers.dualNumbers, 'automatic_diff.py')
      if (options?.test) helper(helpers.checks, 'checks.py')
      globals.set('_learning_stdin', py.toPy(options?.stdin ?? []))
      helper(
        dedent /* python */ `
          import builtins, sys
          from io import StringIO

          def _learning_input(prompt="", _lines=list(_learning_stdin)):
              print(prompt, end="")
              if not _lines:
                  raise EOFError("le programme demande plus d'entrées que celles données")
              line = _lines.pop(0)
              print(line)
              return line

          builtins.input = _learning_input
          del _learning_stdin
          sys.stdout = StringIO()
        `,
        'input.py',
      )
      const result = py.runPython(code) as PythonValue
      try {
        output.result = String(result ?? '')
        output.stdout = py.runPython('sys.stdout.getvalue()') as string
        if (options?.math && typeof result === 'object' && result?._repr_latex_ !== undefined) {
          output.result = result._repr_latex_().slice(1, -1)
          output.format = 'latex'
        } else if (options?.math && !options.test && code.includes('matplotlib')) {
          output.result = `data:image/png;base64,${py.runPython(dedent /* python */ `
            import base64
            import io
            import matplotlib.pyplot as plt

            buffer = io.BytesIO()
            plt.savefig(buffer, format="png")
            plt.close()
            base64.b64encode(buffer.getvalue()).decode("utf-8")
          `)}`
          output.format = 'image'
        }
      } finally {
        // A Python object kept by JavaScript stays in Pyodide's memory until destroyed.
        if (typeof result === 'object') result?.destroy?.()
      }
    } catch (error) {
      output.error = options?.source
        ? formatError(error, options.source)
        : formatError(error, code, shown)
    } finally {
      // Read after an error too: a slider whose value makes the code fail must stay, to move it back.
      if (widgets && loaded) {
        const controls = readControls(loaded)
        if (controls.length > 0) output.controls = controls
      }
      post(output)
    }
  }

  return (input: Input<Options>, post: (output: Output) => void) => {
    post({ id: input.id, status: 'loading' })
    const job = input.options?.complete ? complete : execute
    const run = queue.then(() => job(input, post))
    queue = run.catch(noop)
    return run
  }
}

function readControls(py: PyodideAPI): Control[] {
  try {
    return JSON.parse(
      py.runPython(dedent /* python */ `
        import json, sys
        module = sys.modules.get("ipywidgets")
        json.dumps(getattr(module, "_controls", []))
      `) as string,
    ) as Control[]
  } catch {
    return []
  }
}

const HIDDEN_FRAME = '  Dans le code caché de la page'

/**
 * Keeps the frames of a Python traceback that are in the code that was run, `<exec>`, each with its line:
 * Pyodide's own frames tell a student nothing.
 * Frames past the first `shown` lines, in code the page hides, become one line that says so.
 */
export function formatError(error: unknown, code: string, shown = Infinity) {
  const message = error instanceof Error ? error.message : String(error)
  if (!message.startsWith('Traceback')) return message
  const source = code.split('\n')
  const traceback = message.trimEnd().split('\n')
  const lines: string[] = []
  let inCode = true
  traceback.forEach((line, i) => {
    const frame = /^ {2}File "(.*)", line (\d+)/.exec(line)
    if (frame) {
      inCode = frame[1] === '<exec>' && Number(frame[2]) <= shown
      if (frame[1] === '<exec>' && !inCode && lines.at(-1) !== HIDDEN_FRAME)
        lines.push(HIDDEN_FRAME)
      if (!inCode) return
      lines.push(line)
      // A syntax error shows its line, with a caret under it; other frames of the code don't.
      if (!traceback[i + 1]?.startsWith('    ')) {
        lines.push(`    ${source[Number(frame[2]) - 1]?.trim() ?? ''}`)
      }
    } else if (!line.startsWith('    ') || inCode) {
      lines.push(line)
    }
  })
  return lines.join('\n')
}
