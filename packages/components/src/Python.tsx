import { python } from '@learning/repl'
import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, Loading, Match, Show, Switch } from 'solid-js'
import { Latex } from './Latex'
import { RunOutput } from './RunOutput'

type Output = ReturnType<typeof python.run> extends AsyncGenerator<infer T> ? T : never

export default function Python(props: {
  class?: string
  value: string
  math?: boolean
  /** The lines `input()` reads, in order. */
  stdin?: string[]
  onChange?: (output: Output) => void
}): JSX.Element {
  const output = createMemo(() =>
    python.run(props.value, {
      math: props.math ?? false,
      ...(props.stdin ? { stdin: props.stdin } : {}),
    }),
  )
  createEffect(output, (output) => props.onChange?.(output))
  const image = () => output().format === 'image' && output().result
  return (
    <Loading>
      {/* Above the console, as JavaScript's page: the figure the code draws. */}
      <Show when={image()}>
        {(src) => (
          <img class="not-prose mx-auto my-2" src={src()} alt="Figure tracée par le code" />
        )}
      </Show>
      <pre class="not-prose my-2 text-xs">
        <Switch>
          <Match when={output().status === 'loading'}>Chargement de Pyodide...</Match>
          <Match when={output().status === 'importing'}>Import des librairies...</Match>
          <Match when={output().status === 'executing'}>Exécution du code...</Match>
        </Switch>
      </pre>
      <Show when={output().error !== undefined}>
        <RunOutput type="Erreur" class="bg-red-50 text-xs">
          {output().error}
        </RunOutput>
      </Show>
      <Show when={output().stdout !== undefined && output().stdout !== ''}>
        <RunOutput type="Console">{output().stdout}</RunOutput>
      </Show>
      <Show
        when={
          output().result !== '' && output().result !== undefined && output().format !== 'image'
        }
      >
        <RunOutput type="Résultat">
          <Switch fallback={output().result}>
            <Match when={output().format == 'latex'}>
              <Latex value={output().result ?? ''} />
            </Match>
          </Switch>
        </RunOutput>
      </Show>
    </Loading>
  )
}
