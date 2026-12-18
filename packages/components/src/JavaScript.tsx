import {
  javascript,
  type JavaScriptApi,
  type JavaScriptFramework,
  type JavaScriptLang,
  type JavaScriptOutput,
} from '@learning/repl'
import type { JSX } from '@solidjs/web'
import 'client-only'
import { createEffect, createMemo, Loading, Match, Show, Switch } from 'solid-js'
import { RunOutput } from './RunOutput'
import { tw } from './classes'

/**
 * Runs JavaScript or TypeScript, and shows the page it builds, if it puts anything in it,
 * then what it printed, its result or its error.
 */
export default function JavaScript(props: {
  class?: string
  value: string
  lang?: JavaScriptLang
  /** Compiles JSX for the framework, and puts `root` on the page once the code has run. */
  framework?: JavaScriptFramework | undefined
  /** The component put on the page, `App` by default. */
  root?: string | undefined
  /** The lines `prompt()` reads, in order. */
  stdin?: string[]
  /** The HTML the code's page starts with. */
  html?: string
  /** The server the code imports as `api` from `./api`. */
  api?: JavaScriptApi | undefined
  onChange?: (output: JavaScriptOutput) => void
}): JSX.Element {
  // Made here rather than by `ref`: the run needs it as soon as it starts.
  const preview = document.createElement('div')
  preview.className = tw`not-prose my-2 *:block *:w-full *:rounded-xs *:border *:border-gray-200 *:bg-white`
  const output = createMemo(
    () =>
      javascript.run(props.value, {
        preview,
        ...(props.lang ? { lang: props.lang } : {}),
        ...(props.framework ? { framework: props.framework } : {}),
        ...(props.root ? { root: props.root } : {}),
        ...(props.stdin ? { stdin: props.stdin } : {}),
        ...(props.html ? { html: props.html } : {}),
        ...(props.api ? { api: props.api } : {}),
      }),
    { name: 'javascript-run' },
  )
  createEffect(output, (output) => {
    props.onChange?.(output)
  })
  return (
    <>
      {/* Above the console: what a click prints must not move the page under the pointer. */}
      {preview}
      <Loading>
        <pre class="not-prose my-2 text-xs">
          <Switch>
            <Match when={output().status === 'loading'}>Préparation du code...</Match>
            <Match when={output().status === 'importing'}>Import des modules...</Match>
            <Match when={output().status === 'executing'}>Exécution du code...</Match>
          </Switch>
        </pre>
        <Show when={output().error !== undefined}>
          <RunOutput type="Erreur" class="border-red-200 bg-red-50 text-xs/snug">
            {output().error}
          </RunOutput>
        </Show>
        <Show when={output().stdout !== undefined && output().stdout !== ''}>
          <RunOutput type="Console">{output().stdout}</RunOutput>
        </Show>
        <Show when={output().result !== '' && output().result !== undefined}>
          <RunOutput type="Résultat">{output().result}</RunOutput>
        </Show>
      </Loading>
    </>
  )
}
