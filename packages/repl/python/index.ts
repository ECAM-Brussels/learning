import { createWorkerTransport, stream } from '../transport'
import type { FinalOutput, Transport } from '../types'
import { createExpect } from './expect'

export type Options = {
  /** Adds NumPy and dual numbers, and shows LaTeX results and Matplotlib figures. */
  math?: boolean
  /** Run by a check: figures are left for the check to read, and the checks are loaded. */
  test?: boolean
  /** The lines `input()` reads, in order. */
  stdin?: string[]
  /** Seconds the code may run before it is stopped, 10 by default. */
  timeout?: number
  /** For a check, the student's code that `code` runs: errors point to its lines. */
  source?: string
  /** For a check, other code it runs, whose imports are loaded too. */
  imports?: string
  /** Asks Jedi about the code at a place, for the editor, rather than running it. */
  complete?: { kind: CompletionKind; line: number; column: number }
}

type CompletionKind = 'completions' | 'signatures' | 'help'

/** What Jedi gives the editor, for each kind of request. */
export type CompletionResults = {
  /** `type` is Jedi's: `module`, `class`, `instance`, `function`, `param`, `path`, `keyword`, `property` or `statement`. */
  completions: { name: string; type: string; detail: string }[]
  /** `index` is the parameter the cursor is in, if any. */
  signatures: { label: string; doc: string; params: string[]; index: number | null }[]
  help: { name: string; type: string; doc: string }[]
}

/** The Python API, running code through `transport`: the page's worker, or Pyodide itself in tests. */
export function createPython(transport: Transport<Options>) {
  /**
   * Runs the code, giving each step as it happens, then the result, what was printed, or the error.
   *
   * @example
   * for await (const output of python.run('print("Bonjour")')) {
   *   if (output.status === 'done') console.log(output.stdout) // Bonjour
   * }
   */
  const run = (code: string, options?: Options) => stream(transport, code, options)

  /**
   * Runs the code, and gives its result, what it printed, or its error, once done.
   *
   * @example
   * const { result } = await python.output('6 * 7', { math: true }) // '42'
   */
  async function output(code: string, options?: Options): Promise<FinalOutput> {
    for await (const chunk of run(code, options)) {
      if (chunk.status === 'done') return chunk
    }
    throw new Error('No output received')
  }

  async function runPythonTest(
    code: string,
    test: string | null,
    check: (output: FinalOutput) => boolean | Promise<boolean>,
  ): Promise<FinalOutput & { passed: boolean }> {
    const out = await output(`${code}${test ? `\n${test}` : ''}`)
    return { ...out, passed: await check(out) }
  }

  /**
   * The checks of a student's code, as `PythonCode`'s `tests` receive them:
   * each method gives a check, run when the student submits.
   * Hover each method for its description and an example.
   *
   * @example
   * <PythonCode
   *   id="carre"
   *   prompt={<p>Définissez une fonction <code>carre</code>.</p>}
   *   tests={(expect) => ({
   *     'carre est correcte': expect.function('carre').toBehaveLike('def carre(x):\n    return x * x', [[3], [-2], [0.5]]),
   *     "Pas d'appel à pow": expect.code.not.toCall('pow'),
   *   })}
   * />
   */
  const expect = createExpect(output)

  /**
   * What the editor shows at a place in the code, from Jedi: completions, the signatures of the call around it,
   * or the documentation of the name under it.
   * The objects the last run left are used: a NumPy array or a SymPy expression completes with its methods.
   * `line` counts from 1, `column` from 0. Gives nothing if Jedi fails.
   *
   * @example
   * const items = await python.complete('import math\nmath.sq', 'completions', 2, 7) // [{ name: 'sqrt', … }]
   */
  async function complete<K extends CompletionKind>(
    code: string,
    kind: K,
    line: number,
    column: number,
  ): Promise<CompletionResults[K]> {
    const { result, error } = await output(code, { complete: { kind, line, column } })
    if (error !== undefined || !result) return []
    return JSON.parse(result) as CompletionResults[K]
  }

  return {
    complete,
    expect,
    run,
    /** @deprecated Checks are written with `expect`. */
    test: runPythonTest,
    output,
  }
}

/**
 * Python in the page, with Pyodide in a Web Worker, where it doesn't freeze the page.
 * `python.expect(code)` gives the checks of exercises,
 * and `python.output(code)` runs code and gives its result.
 * Code running for more than 10 seconds is stopped, as an infinite loop.
 */
export const python = createPython(
  createWorkerTransport<Options>(
    () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
    {
      // Stopping the worker would lose Pyodide for a slow completion, which can't loop forever.
      timeout: (input) =>
        input.options?.complete ? undefined : (input.options?.timeout ?? 10) * 1000,
      timeoutError: (milliseconds) =>
        `Le code a été arrêté après ${milliseconds / 1000} secondes\u00a0: contient-il une boucle infinie\u202f?`,
    },
  ),
)
