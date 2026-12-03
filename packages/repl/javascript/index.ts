import { stream } from '../transport'
import type { FinalOutput, Output, Transport } from '../types'
import type { Framework, Lang } from './compile'
import { createExpect } from './expect'
import type { Action, Done } from './frame'
import { createFrameTransport } from './iframe'

export type Options = {
  /** `'typescript'` and `'tsx'` strip the types before running; they are not checked. */
  lang?: Lang
  /**
   * Compiles JSX for this framework, loads its development build from esm.sh,
   * and puts the `root` component on the page once the code has run.
   */
  framework?: Framework
  /** The component a framework's run puts on the page, `App` by default. */
  root?: string
  /** What a check does in the page once the code has run, before it reads the elements. */
  actions?: Action[]
  /** The lines `prompt()` reads, in order. */
  stdin?: string[]
  /** Seconds the code may run before it is stopped, 10 by default. */
  timeout?: number
  /** Run by a check: the result is also given as a value, to compare. */
  test?: boolean
  /** A CSS selector: the elements it matches once the run is over are reported. */
  query?: string
  /** The HTML the code's page starts with, such as `<canvas id="dessin"></canvas>`. */
  html?: string
  /** Where to show the code's page; it stays hidden if not given, or while it is empty. */
  preview?: HTMLElement
}

export type JavaScriptOutput = Output<Done>

/** The JavaScript API, running code through `transport`: iframes in the page, or Bun itself in tests. */
export function createJavaScript(transport: Transport<Options, Done>) {
  /**
   * Runs the code, giving each step as it happens, then the result, what was printed, or the error.
   *
   * @example
   * for await (const output of javascript.run('console.log("Bonjour")')) {
   *   if (output.status === 'done') console.log(output.stdout) // Bonjour
   * }
   */
  const run = (code: string, options?: Options) => stream(transport, code, options)

  /**
   * Runs the code, and gives its result, what it printed, or its error, once done.
   *
   * @example
   * const { result } = await javascript.output('6 * 7') // '42'
   */
  async function output(code: string, options?: Options): Promise<FinalOutput<Done>> {
    for await (const chunk of run(code, options)) {
      if (chunk.status === 'done') return chunk
    }
    throw new Error('No output received')
  }

  /**
   * The checks of a student's code, as `JavaScriptCode`'s `tests` receive them:
   * each method gives a check, run when the student submits.
   * Hover each method for its description and an example.
   *
   * @example
   * <JavaScriptCode
   *   id="carre"
   *   prompt={<p>Définissez une fonction <code>carre</code>.</p>}
   *   tests={(expect) => ({
   *     'carre est correcte': expect.function('carre').toBehaveLike('const carre = (x) => x * x', [[3], [-2], [0.5]]),
   *     "Pas d'appel à Math.pow": expect.code.not.toCall('Math.pow'),
   *   })}
   * />
   */
  const expect = createExpect(output)

  return { run, output, expect }
}

/**
 * JavaScript and TypeScript in the page, each run in a sandboxed iframe of its own:
 * `javascript.expect(code)` gives the checks of exercises,
 * and `javascript.output(code)` runs code and gives its result.
 * Code running for more than 10 seconds is stopped, as an infinite loop.
 */
export const javascript = createJavaScript(
  createFrameTransport(
    (milliseconds) =>
      `Le code a été arrêté après ${milliseconds / 1000} secondes : contient-il une boucle infinie ?`,
  ),
)
