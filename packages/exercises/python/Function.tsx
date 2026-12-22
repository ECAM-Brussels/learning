/* eslint-disable @typescript-eslint/no-deprecated -- PythonFunction is itself deprecated and built on the deprecated tests, until it goes on `next`. */
import { createDerivedStep, omitFromJSON } from '@learning/core'
import type { FinalOutput } from '@learning/repl'
import * as v from 'valibot'
import { PythonCode, Test } from './Code'

const StringLike = v.union([
  v.string(),
  v.pipe(v.number(), v.toString()),
  v.pipe(v.boolean(), v.toString()),
])

/**
 * @deprecated Use `PythonCode` directly, with `expect`
 */
export const PythonFunction = createDerivedStep(PythonCode, {
  schema: {
    prompt: 'jsx',
    fnName: 'string',
    tests: omitFromJSON(
      v.array(
        v.union([
          v.object({
            input: v.array(StringLike),
            correct: v.custom<(output?: string) => boolean>(() => true),
            type: v.optional(v.union([v.literal('stdout'), v.literal('result')]), 'result'),
          }),
          Test,
        ]),
      ),
    ),
  },
  data: (props) => ({
    prompt: props.prompt,
    tests: [
      {
        desc: `La fonction ${props.fnName} est bien définie`,
        test: `callable(${props.fnName})`,
        check: ({ result }) => result?.toLowerCase() === 'true',
      },
      ...props.tests.map((test) => {
        if ('input' in test) {
          return {
            test: `${props.fnName}(${test.input.join(', ')})`,
            check: (output: FinalOutput) => test.correct(output[test.type]?.trim()),
          }
        }
        return test
      }),
    ],
  }),
  name: 'python/Function/PythonFunction',
})

export default PythonFunction
