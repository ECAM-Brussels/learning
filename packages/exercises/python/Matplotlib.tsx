import { createDerivedStep, omitFromJSON } from '@learning/core'
import type { Check, python } from '@learning/repl'
import * as v from 'valibot'
import { PythonCode } from './Code'
import { plotMistakes, type CodeChecks, type Mistakes } from './mistakes'

type Expect = ReturnType<typeof python.expect>

/**
 * `PythonCode` with `math`, under the name its students' answers were saved with,
 * whose feedback also knows the mistakes of any plot.
 *
 * @deprecated Use `PythonCode` with `math`: this step stays for the answers saved under its name.
 */
export const Matplotlib = createDerivedStep(PythonCode, {
  schema: {
    prompt: 'jsx',
    /** The checks, as `PythonCode`'s. */
    tests: omitFromJSON(
      v.custom<(expect: Expect) => Record<string, Check>>((val) => typeof val === 'function'),
    ),
    /** The frequent mistakes read in the code, as `PythonCode`'s. */
    mistakes: omitFromJSON(
      v.optional(v.custom<(code: CodeChecks) => Mistakes>((val) => typeof val === 'function')),
    ),
    initialCode: v.optional(v.string(), ''),
  },
  data: (props) => ({
    math: true,
    initialCode: props.initialCode,
    prompt: props.prompt,
    tests: props.tests,
    mistakes: (code) => ({ ...props.mistakes?.(code), ...plotMistakes(code) }),
  }),
  name: 'python/Matplotlib',
})
