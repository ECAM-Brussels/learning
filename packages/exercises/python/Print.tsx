import { CheckMark, Highlight } from '@learning/components'
import { type JSX } from '@solidjs/web'
import { createSignal, Show } from 'solid-js'
import { PythonCode } from './Code'

export function Print(props: {
  id?: string
  initialCode?: string
  message: string
  children?: JSX.Element
  solution?: { code: string }
}) {
  return (
    <PythonCode
      id={props.id}
      prompt={
        props.children ?? (
          <p>
            Écrivez un programme Python qui affiche <code>{props.message}</code>
          </p>
        )
      }
      initialCode={props.initialCode}
      solution={props.solution}
      tests={(expect) => ({
        [`affiche "${props.message}"`]: expect
          .stdout()
          .toSatisfy((stdout) => stdout.toLowerCase().includes(props.message.toLowerCase())),
      })}
      feedback={(ctx) => {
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
            <Highlight
              lang="python"
              code={/* python */ `print('${message().replace("'", "\\'")}')`}
            />
            <p>
              Cliquez sur <em>Recommencer l'exercice</em> pour soumettre une nouvelle tentative.
            </p>
          </Show>
        )
      }}
    />
  )
}
