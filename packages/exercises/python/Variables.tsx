import { createDerivedStep, omitFromJSON } from '@learning/core'
import { type JSX } from '@solidjs/web'
import { For } from 'solid-js'
import * as v from 'valibot'
import { PythonCode } from './Code'

export const Variables = createDerivedStep(PythonCode, {
  schema: {
    answer: v.union([v.number(), v.string()]),
    calculate: omitFromJSON(v.custom<JSX.Element>(() => true)),
    vars: v.record(v.string(), v.number()),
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
  }),
  skill: 'python/variables',
  name: 'python/Variables',
})
