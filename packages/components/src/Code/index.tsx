import type { JavaScriptApi, JavaScriptFramework } from '@learning/repl'
import type { JSX } from '@solidjs/web'
import { clientOnly, dynamic } from '@solidjs/web'
import { dedent } from 'es-toolkit/string'
import {
  createEffect,
  createMemo,
  createSignal,
  Loading,
  merge,
  onCleanup,
  Show,
  useContext,
  type Component,
  type ComponentProps,
} from 'solid-js'
import { ClientOnly } from '../ClientOnly'
import { FormState } from '../Form'

const Monaco = clientOnly(() => import('./Monaco'), { lazy: true })
const CodeMirror = clientOnly(() => import('./CodeMirror'), { lazy: true })
const Python = clientOnly(() => import('../Python'), { lazy: true })
const JavaScript = clientOnly(() => import('../JavaScript'), { lazy: true })

export type CodeLang = 'python' | 'javascript' | 'typescript' | 'jsx' | 'tsx'

export type EditorProps = {
  class?: JSX.ClassValue | string
  lang: CodeLang
  children: string
  highlight?: number[]
  onChange?: (value: string) => void
  /** Called with the line the cursor is on, counted from 1, whenever it moves to another. */
  onCursorLine?: (line: number) => void
  readOnly?: boolean
  /** The framework the JSX is written for: the editor loads its types. */
  framework?: JavaScriptFramework | undefined
  /** Python: adds NumPy and dual numbers, and shows LaTeX results and Matplotlib figures. */
  math?: boolean | undefined
  /** The folder of the editor's file, such as its exercise's id. */
  path?: string | undefined
  /** JavaScript: the source of the module that exports the server's `createApi`, which types `./api`. */
  api?: string | undefined
}

type Props = Omit<EditorProps, 'lang' | 'api'> & {
  backend?: 'monaco' | 'codemirror'
} & {
  lang: CodeLang
  run?: string | boolean
  /** JavaScript: the HTML the code's page starts with. */
  html?: string
  /** JavaScript: the component a framework's run puts on the page, `App` by default. */
  root?: string
  /** JavaScript: the server the code imports as `api` from `./api`. */
  server?: JavaScriptApi | undefined
  mode?: 'automatic' | 'manual'
  /** Python: code run after the student's, which the page doesn't show, such as a call to `interact`. */
  hidden?: string
  /** Python: the page's coach explains an error in French, under it, and says what to try. */
  explainErrors?: boolean
  /**
   * `'side'` puts what the code shows to the right of the editor, as in a playground,
   * on screens wide enough; by default it goes below.
   */
  layout?: 'below' | 'side'
}

/** Milliseconds without a keystroke after which the errors of the line being typed show. */
const TYPING_PAUSE = 1500

/** How the code asks for a line of input, which shows the field to type the lines in. */
const INPUT: Record<CodeLang, RegExp> = {
  python: /\binput\s*\(/,
  javascript: /\bprompt\s*\(/,
  typescript: /\bprompt\s*\(/,
  jsx: /\bprompt\s*\(/,
  tsx: /\bprompt\s*\(/,
}

export const Code: Component<Props> = (rawProps) => {
  const props = merge({ backend: 'monaco', mode: 'automatic' }, rawProps)
  const [value, setValue] = createSignal(() => props.children)
  const editor = createMemo(() => {
    if (isMobile()) return 'codemirror'
    return props.backend
  })
  const Editor = dynamic(() => (editor() === 'monaco' ? Monaco : CodeMirror))
  const formState = useContext(FormState)

  const [code, setCode] = createSignal(() => (typeof props.run === 'string' ? props.run : ''))
  // The lines the code's `input()` or `prompt()` reads, typed by the student: applied with the code, on ▶ in manual mode.
  const [lines, setLines] = createSignal('', { name: 'stdin-draft' })
  const [stdin, setStdin] = createSignal<string[]>([], { name: 'stdin' })
  const toLines = (text: string) => (text === '' ? [] : text.replace(/\n$/, '').split('\n'))
  const asksInput = createMemo(() => INPUT[props.lang].test(value()), { name: 'asks-input' })
  createEffect(
    () => [value(), lines(), props.mode] as const,
    ([value, lines, mode]) => {
      if (mode === 'automatic') {
        setCode(value)
        setStdin(toLines(lines))
      }
    },
  )

  const [status, setStatus] = createSignal<'running' | 'done'>('done')

  // While the student types, the line they are on is unfinished rather than wrong:
  // its errors wait until they pause or move to another line.
  const [cursorLine, setCursorLine] = createSignal(1, { name: 'cursor-line' })
  const [typing, setTyping] = createSignal(false, { name: 'typing' })
  let pause: ReturnType<typeof setTimeout> | undefined
  const typed = () => {
    setTyping(true)
    clearTimeout(pause)
    pause = setTimeout(() => setTyping(false), TYPING_PAUSE)
  }
  onCleanup(() => clearTimeout(pause))

  return (
    <Loading fallback={<p>Chargement de l'éditeur...</p>}>
      <div
        class={[
          'my-4',
          props.run && props.layout === 'side'
            ? 'grid items-start gap-4 md:grid-cols-2'
            : 'flex flex-col gap-0',
        ]}
      >
        <div class="flex min-w-0 flex-col">
          <div class="flex items-end gap-4">
            <Show when={props.mode === 'manual'}>
              <button
                class="rounded-full border border-cyan-700 px-2 text-cyan-700 disabled:border-gray-200 disabled:text-gray-200"
                type="button"
                disabled={status() === 'running'}
                onClick={() => {
                  setCode(value())
                  setStdin(toLines(lines()))
                }}
              >
                ▶
              </button>
            </Show>
            <Editor
              class="grow"
              children={value()}
              lang={props.lang}
              framework={props.framework}
              math={props.math}
              path={props.path}
              api={props.server?.source}
              highlight={props.highlight}
              onChange={(newValue) => {
                setValue(newValue)
                typed()
                props.onChange?.(newValue)
              }}
              onCursorLine={setCursorLine}
              readOnly={props.readOnly ?? formState().readOnly}
            />
          </div>
          <Show when={props.run && asksInput()}>
            <label class="not-prose mt-2 block text-xs text-slate-700">
              Entrées du programme, une par ligne
              <textarea
                class="mt-1 block w-full rounded-xs border border-gray-200 p-2 font-mono"
                rows={2}
                value={lines()}
                onInput={(event) => setLines(event.currentTarget.value)}
              />
            </label>
          </Show>
        </div>
        <Show when={props.run}>
          <div class="min-w-0">
            {/* Waits until near the screen: a long page has many outputs, and the first one loads Python. */}
            <ClientOnly fallback={<div class="h-8" />} whenNear>
              <Loading on={code()}>
                <Show
                  when={props.lang === 'python'}
                  fallback={
                    <JavaScript
                      class="my-0 py-0"
                      value={code()}
                      lang={props.lang === 'python' ? 'javascript' : props.lang}
                      framework={props.framework}
                      root={props.root}
                      api={props.server}
                      stdin={asksInput() ? stdin() : undefined}
                      html={props.html}
                      onChange={(output) => {
                        setStatus(output.status === 'done' ? 'done' : 'running')
                      }}
                    />
                  }
                >
                  <Python
                    class="my-0 py-0"
                    value={code()}
                    math={props.math}
                    stdin={asksInput() ? stdin() : undefined}
                    hidden={props.hidden}
                    explain={props.explainErrors}
                    holdLine={props.mode === 'automatic' && typing() ? cursorLine() : undefined}
                    onChange={(output) => {
                      setStatus(output.status === 'done' ? 'done' : 'running')
                    }}
                  />
                </Show>
              </Loading>
            </ClientOnly>
          </div>
        </Show>
      </div>
    </Loading>
  )
}

export function code(props: Omit<ComponentProps<typeof Code>, 'children'>) {
  return (strings: TemplateStringsArray, ...values: (string | number)[]) => {
    const code = createMemo(() =>
      dedent(strings.reduce((acc, str, i) => acc + str + String(values[i] ?? ''), '')),
    )
    return <Code {...props} children={code()} />
  }
}

function isMobile() {
  return (
    /Android|iPhone|iPad|iPod|Windows Phone/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 0 && window.matchMedia('(pointer: coarse)').matches)
  )
}
