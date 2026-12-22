import { createDerivedStep, omitFromJSON } from '@learning/core'
import type { python } from '@learning/repl'
import { type JSX } from '@solidjs/web'
import { For } from 'solid-js'
import * as v from 'valibot'
import { PythonCode } from './Code'
import { showsNothing, type Mistakes } from './mistakes'

type Expect = ReturnType<typeof python.expect>

export const Variables = createDerivedStep(PythonCode, {
  schema: {
    answer: v.union([v.number(), v.string()]),
    calculate: omitFromJSON(v.custom<JSX.Element>(() => true)),
    vars: v.record(v.string(), v.number()),
    /** The frequent mistakes of this calculation, as `PythonCode`'s, before forgetting to show the answer. */
    mistakes: omitFromJSON(
      v.optional(v.custom<(expect: Expect) => Mistakes>((val) => typeof val === 'function')),
    ),
  },
  data: (props) => ({
    prompt: (
      <>
        <p>Définissez{'\u00a0'}:</p>
        <ul class="list-disc pl-8">
          <For each={Object.entries(props.vars)}>
            {([name, value]) => (
              <li>
                la variable <code>{name}</code> avec comme valeur <code>{value}</code>
              </li>
            )}
          </For>
        </ul>
        Ensuite, utilisez {Object.keys(props.vars).length > 1 ? 'ces variables' : 'cette variable'}{' '}
        pour calculer {props.calculate}.
      </>
    ),
    tests: (expect) => ({
      ...Object.fromEntries(
        Object.entries(props.vars).map(([name, value]) => [
          `${name} = ${value}`,
          expect.with(name).toReturn(value),
        ]),
      ),
      'La réponse finale est correcte': expect.toShow(props.answer),
    }),
    mistakes: (expect) => ({
      ...props.mistakes?.(expect),
      ...Object.fromEntries(
        Object.keys(props.vars).map((name) => [
          `Python distingue les majuscules\u00a0: la variable s’appelle exactement \`${name}\`.`,
          expect.code.toSatisfy(
            (code) =>
              new RegExp(`^\\s*${name}\\s*=`, 'im').test(code) &&
              !new RegExp(`^\\s*${name}\\s*=`, 'm').test(code),
          ),
        ]),
      ),
      ...showsNothing(expect),
    }),
  }),
  skill: 'python/variables',
  name: 'python/Variables',
})
