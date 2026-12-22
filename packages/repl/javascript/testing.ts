import { Window } from 'happy-dom'
import { createJavaScript, type Options } from '.'
import type { Transport } from '../types'
import { compile } from './compile'
import { createRuntime, type Done } from './frame'
import { createRequest } from './iframe'

const timeoutError = (milliseconds: number) => `Arrêté après ${milliseconds} ms`

/**
 * The JavaScript API running code here, each run with a happy-dom page of its own,
 * rather than in an iframe as the page does, to replace `javascript` from `@learning/repl` in tests.
 * `load` answers the code's imports, by address: esm.sh is not reached.
 */
export function createTestJavaScript(
  load: (url: string) => Promise<unknown> = (url) =>
    Promise.reject(new Error(`${url} introuvable`)),
) {
  const transport: Transport<Options, Done> = (input, onOutput) => {
    onOutput({ id: input.id, status: 'loading' })
    const compiled = compile(input.code, input.options?.lang)
    if ('error' in compiled) {
      onOutput({ id: input.id, status: 'done', error: compiled.error, stdout: '' })
      return () => undefined
    }
    const window = new Window()
    window.document.body.innerHTML = input.options?.html ?? ''
    const runtime = createRuntime(
      {
        setTimeout,
        clearTimeout,
        setInterval,
        clearInterval,
        window,
        document: window.document as unknown as Document,
      },
      load,
    )
    void runtime
      .run(createRequest(input, compiled, timeoutError), (message) => {
        if ('id' in message) onOutput(message)
      })
      .finally(() => void window.happyDOM.close())
    return () => undefined
  }
  return createJavaScript(transport)
}
