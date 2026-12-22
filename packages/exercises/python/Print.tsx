import { CheckMark, Highlight } from '@learning/components'
import { createDerivedStep, schemas } from '@learning/core'
import { createSignal, Show } from 'solid-js'
import * as v from 'valibot'
import { PythonCode } from './Code'

/** A program that prints a message, which the student writes or corrects. */
export const Print = createDerivedStep(PythonCode, {
  name: 'python/Print',
  schema: {
    /** The message to print, found in what the program prints, case aside. */
    message: 'string',
    /** The statement, when the default one, « Écrivez un programme Python qui affiche … », doesn't fit. */
    prompt: v.optional(schemas.jsx),
    /** The code in the editor at first, to correct. */
    initialCode: v.optional(v.string()),
  },
  data: (data) => ({
    prompt: data.prompt ?? (
      <p>
        Écrivez un programme Python qui affiche <code>{data.message}</code>
      </p>
    ),
    initialCode: data.initialCode,
    tests: (expect) => ({
      [`affiche "${data.message}"`]: expect
        .stdout()
        .toSatisfy((stdout) => stdout.toLowerCase().includes(data.message.toLowerCase())),
    }),
  }),
  feedback: (ctx) => {
    const [message, setMessage] = createSignal('message')
    return (
      <Show
        when={!ctx.correct}
        fallback={
          <p>
            Correct{'\u202f'}! <CheckMark value={true} />
          </p>
        }
      >
        <p>
          Malheureusement, la réponse est incorrecte. Pour afficher le message{' '}
          <input
            class="border p-1 font-mono"
            value={message()}
            onInput={(e) => setMessage(e.target.value)}
          />{' '}
          en Python, tapez{'\u00a0'}:
        </p>
        <Highlight lang="python" code={/* python */ `print('${message().replace("'", "\\'")}')`} />
        <p>
          Cliquez sur <em>Recommencer l'exercice</em> pour soumettre une nouvelle tentative.
        </p>
      </Show>
    )
  },
})
