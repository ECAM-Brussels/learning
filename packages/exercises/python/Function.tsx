import { createDerivedStep, omitFromJSON } from '@learning/core'
import type { Check, python } from '@learning/repl'
import * as v from 'valibot'
import { PythonCode } from './Code'
import type { CodeChecks, Mistakes } from './mistakes'

type Expect = ReturnType<typeof python.expect>

/**
 * `PythonCode` for a function the student defines, `fnName`, under the name its students' answers were saved with:
 * a first check says whether the function is defined.
 *
 * @deprecated Use `PythonCode` with `expect.function(name)`: this step stays for the answers saved under its name.
 */
export const PythonFunction = createDerivedStep(PythonCode, {
  schema: {
    prompt: 'jsx',
    fnName: 'string',
    /** The checks, as `PythonCode`'s. */
    tests: omitFromJSON(
      v.custom<(expect: Expect) => Record<string, Check>>((val) => typeof val === 'function'),
    ),
    /** The frequent mistakes read in the code, as `PythonCode`'s. */
    mistakes: omitFromJSON(
      v.optional(v.custom<(code: CodeChecks) => Mistakes>((val) => typeof val === 'function')),
    ),
  },
  data: (props) => ({
    prompt: props.prompt,
    tests: (expect) => ({
      [`La fonction ${props.fnName} est bien définie`]: expect.function(props.fnName).toExist(),
      ...props.tests(expect),
    }),
    mistakes: props.mistakes,
  }),
  name: 'python/Function/PythonFunction',
})
