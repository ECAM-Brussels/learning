import { controlKey, python, type PythonControl, type WidgetValues } from '@learning/repl'
import { errorLine, explainError } from '@learning/repl/python/explain'
import type { JSX } from '@solidjs/web'
import 'client-only'
import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  For,
  Loading,
  Match,
  Show,
  Switch,
} from 'solid-js'
import { Coach } from './Coach'
import { Latex } from './Latex'
import { RunOutput } from './RunOutput'

type Output = ReturnType<typeof python.run> extends AsyncGenerator<infer T> ? T : never
type Done = Extract<Output, { status: 'done' }>

export default function Python(props: {
  class?: string
  value: string
  math?: boolean
  /** The lines `input()` reads, in order. */
  stdin?: string[]
  /** Code run after `value`, which the page doesn't show. */
  hidden?: string | undefined
  /** Has the page's coach explain an error in French, under it, and say what to try. */
  explain?: boolean | undefined
  /**
   * The line the student is typing, whose errors wait: an unfinished line isn't a mistake.
   * Meanwhile the console shows what the code gave when it last ran.
   */
  holdLine?: number | undefined
  onChange?: (output: Output) => void
}): JSX.Element {
  // What the controls of `interact` show, at once, and what the run uses:
  // a control moved during a run waits for its end, then the latest values run, so runs never pile up.
  // One object for both: the effect below compares them by identity.
  const none: WidgetValues = {}
  const [values, setValues] = createSignal(none, { name: 'widget-values' })
  const [applied, setApplied] = createSignal(none, { name: 'widget-values-applied' })
  const output = createMemo(
    () =>
      python.run(props.value, {
        math: props.math ?? false,
        ...(props.stdin ? { stdin: props.stdin } : {}),
        ...(props.hidden ? { hidden: props.hidden } : {}),
        ...(Object.keys(applied()).length > 0 ? { widgets: applied() } : {}),
      }),
    { name: 'python-output' },
  )
  createEffect(output, (output) => props.onChange?.(output))
  createEffect(
    () => ({ done: output().status === 'done', values: values(), applied: applied() }),
    ({ done, values, applied }) => {
      if (done && values !== applied) setApplied(values)
    },
  )
  // The last finished run stays shown during the next, so that the figure doesn't blink as a slider moves.
  const last = createMemo<Done | undefined>(
    (previous) => (output().status === 'done' ? (output() as Done) : previous),
    { name: 'python-last-output' },
  )
  const working = createMemo<Done | undefined>(
    (previous) => (last() && last()?.error === undefined ? last() : previous),
    { name: 'python-last-working-output' },
  )
  const error = () => {
    const error = last()?.error
    const waits = props.holdLine !== undefined && errorLine(error ?? '') === props.holdLine
    return waits ? undefined : error
  }
  const held = () => last()?.error !== undefined && error() === undefined
  // Code that fails before printing anything leaves what it gave when it last ran, dimmed.
  const stale = () => error() !== undefined && !last()?.stdout && !last()?.result
  const shown = () => (held() || stale() ? working() : last())
  const image = () => shown()?.format === 'image' && shown()?.result
  const explanation = createMemo(
    () => (props.explain ? explainError(error() ?? '', props.value) : undefined),
    {
      name: 'python-error-explanation',
    },
  )
  return (
    <Loading>
      <Show when={last()?.controls}>
        {(controls) => (
          <div class="not-prose my-2 grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-1 text-xs">
            <For each={controls()} keyed={(control) => `${controlKey(control)}.${control.kind}`}>
              {(control) => (
                <Control
                  control={control()}
                  value={values()[controlKey(control())] ?? control().value}
                  onChange={(value) =>
                    setValues((values) => ({ ...values, [controlKey(control())]: value }))
                  }
                />
              )}
            </For>
          </div>
        )}
      </Show>
      {/* Above the console, as JavaScript's page: the figure the code draws. */}
      <Show when={image()}>
        {(src) => (
          <img
            class={['not-prose mx-auto my-2 transition-opacity', stale() && 'opacity-40']}
            src={src()}
            alt="Figure tracée par le code"
          />
        )}
      </Show>
      {/*
       * The run's status floats over what the last run gave, which stays meanwhile, rather than push it down:
       * the console would jump at every keystroke. It shows only for a run long enough to wait for.
       */}
      <div class="relative flex min-h-6 flex-col gap-2">
        <Show when={output().status !== 'done'}>
          <pre class="not-prose absolute top-0 right-0 z-10 m-0 rounded-xs bg-white/90 px-1 text-xs text-slate-500 transition-opacity delay-300 duration-150 starting:opacity-0">
            <Switch>
              <Match when={output().status === 'loading'}>Chargement de Pyodide...</Match>
              <Match when={output().status === 'importing'}>Import des librairies...</Match>
              <Match when={output().status === 'executing'}>Exécution du code...</Match>
            </Switch>
          </pre>
        </Show>
        {/* With the coach's explanation, Python's message is folded: a student who wants it opens it. */}
        <Show when={error() !== undefined}>
          <div class="transition-opacity duration-200 starting:opacity-0">
            <Show
              when={explanation()}
              fallback={
                <RunOutput type="Erreur" class="border-red-200 bg-red-50 text-xs/snug">
                  {error()}
                </RunOutput>
              }
            >
              {(explanation) => (
                <>
                  <Coach class="text-sm">
                    <Show when={explanation().line}>
                      {(line) => (
                        <strong>
                          Ligne {line()}
                          {'\u00a0'}:{' '}
                        </strong>
                      )}
                    </Show>
                    {/* Code is written between backticks: every other part. */}
                    {explanation()
                      .text.split('`')
                      .map((part, i) => (i % 2 === 1 ? <code>{part}</code> : part))}
                  </Coach>
                  <details class="not-prose text-xs">
                    <summary class="mb-2 cursor-pointer text-slate-500">
                      Message d'erreur de Python
                    </summary>
                    <RunOutput type="Erreur" class="border-red-200 bg-red-50 text-xs/snug">
                      {error()}
                    </RunOutput>
                  </details>
                </>
              )}
            </Show>
          </div>
        </Show>
        <Show when={stale() && (shown()?.stdout || shown()?.result)}>
          <p class="not-prose text-xs text-slate-600">
            Ce que le code donnait avant l'erreur{'\u00a0'}:
          </p>
        </Show>
        <div class={['transition-opacity', stale() && 'opacity-40']}>
          <Show when={shown()?.stdout !== undefined && shown()?.stdout !== ''}>
            <RunOutput type="Console">{shown()?.stdout}</RunOutput>
          </Show>
          <Show
            when={
              shown()?.result !== '' && shown()?.result !== undefined && shown()?.format !== 'image'
            }
          >
            <RunOutput type="Résultat">
              <Switch fallback={shown()?.result}>
                <Match when={shown()?.format == 'latex'}>
                  <Latex value={shown()?.result ?? ''} />
                </Match>
              </Switch>
            </RunOutput>
          </Show>
        </div>
      </div>
    </Loading>
  )
}

/** One control of `interact`: its parameter's name, then the input, then its value for a slider. */
function Control(props: {
  control: PythonControl
  value: number | boolean | string
  onChange: (value: number | boolean | string) => void
}) {
  // Several Python blocks on a page may each have a parameter `x`.
  const id = createUniqueId()
  const decimals = () =>
    props.control.kind === 'slider' ? (String(props.control.step).split('.')[1]?.length ?? 0) : 0
  return (
    <>
      <label class="font-mono text-slate-700" for={id}>
        {props.control.name}
      </label>
      <Switch>
        <Match when={props.control.kind === 'slider' && props.control}>
          {(slider) => (
            <input
              id={id}
              type="range"
              class="w-full accent-cyan-700"
              min={slider().min}
              max={slider().max}
              step={slider().step}
              value={Number(props.value)}
              onInput={(event) => props.onChange(event.currentTarget.valueAsNumber)}
            />
          )}
        </Match>
        <Match when={props.control.kind === 'dropdown' && props.control}>
          {(dropdown) => (
            <select
              id={id}
              class="justify-self-start rounded-xs border border-gray-200 px-1 py-0.5"
              onChange={(event) => props.onChange(event.currentTarget.selectedIndex)}
            >
              <For each={dropdown().options}>
                {(label, index) => (
                  <option value={index()} selected={index() === props.value}>
                    {label}
                  </option>
                )}
              </For>
            </select>
          )}
        </Match>
        <Match when={props.control.kind === 'checkbox'}>
          <input
            id={id}
            type="checkbox"
            class="justify-self-start accent-cyan-700"
            checked={props.value === true}
            onChange={(event) => props.onChange(event.currentTarget.checked)}
          />
        </Match>
        <Match when={props.control.kind === 'text'}>
          <input
            id={id}
            type="text"
            class="rounded-xs border border-gray-200 px-1 py-0.5 font-mono"
            value={String(props.value)}
            onInput={(event) => props.onChange(event.currentTarget.value)}
          />
        </Match>
      </Switch>
      <output class="min-w-8 text-right font-mono text-slate-700" for={id}>
        {props.control.kind === 'slider' ? Number(props.value).toFixed(decimals()) : ''}
      </output>
    </>
  )
}
