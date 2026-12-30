import { faPencil } from '@fortawesome/free-solid-svg-icons'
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
import { Boundary, Skeleton } from '../Boundary'
import { cn } from '../classes'
import { ClientOnly } from '../ClientOnly'
import { Fa } from '../Fa'
import { FormState } from '../Form'
import { CodeLines } from '../Highlight'
import { codeFrame, editableFrame, readOnlyFrame } from './frame'
import type { SignatureParts } from './signature'
import type { CodeIssue, EditorHandle, EditorTools } from './tools'

export type { CodeIssue, EditorHandle, EditorTools } from './tools'

const Monaco = clientOnly(() => import('./Monaco'), { lazy: true })
const CodeMirror = clientOnly(() => import('./CodeMirror'), { lazy: true })
const Python = clientOnly(() => import('../Python'), { lazy: true })
const JavaScript = clientOnly(() => import('../JavaScript'), { lazy: true })

/** The languages whose code runs. */
export type CodeLang = 'python' | 'javascript' | 'typescript' | 'jsx' | 'tsx'
/** Those the editors know: also a page (`mdx`) and an exercise (`step`), which only show here. */
export type EditorLang = CodeLang | 'mdx' | 'step'

export const isText = (lang: EditorLang): lang is 'mdx' | 'step' =>
  lang === 'mdx' || lang === 'step'

export type EditorProps = {
  class?: JSX.ClassValue | string
  lang: EditorLang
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
  /**
   * The folder of the editor's file, such as its exercise's id;
   * for a page or a `.step` file, the file itself, whose neighbours it may import.
   */
  path?: string | undefined
  /** JavaScript: the source of the module that exports the server's `createApi`, which types `./api`. */
  api?: string | undefined
  /** Where the code was clicked before the editor started: the editor opens there, focused. */
  start?: CodePosition | undefined
  /** Called once the editor shows the code, which can then replace its highlighted copy. */
  onReady?: () => void
  /** Python: called with the signature of the call the cursor is in, or `undefined` outside one. */
  onSignature?: (signature: SignatureParts | undefined) => void
  /**
   * The code is a part of a larger box, such as the playground, beside the page it shows, without a frame of its own:
   * as tall as its text (`grow`), or as its parent (`fill`), where it scrolls and its editor starts at once.
   */
  pane?: 'grow' | 'fill' | undefined
  /** What is wrong in the code, which the editor underlines, besides what it finds itself. */
  issues?: readonly CodeIssue[] | undefined
  /** What helps with a language the editors don't know, each editor its own. */
  tools?: EditorTools | undefined
  /** Called once the editor has started, with what the page may ask it. */
  onHandle?: ((handle: EditorHandle) => void) | undefined
  /** Called with the line at the top of the editor, counted from 0, as it scrolls (`fill`). */
  onTopLine?: ((line: number) => void) | undefined
}

/** A place in the code, its line and column counted from 1. */
export type CodePosition = { line: number; column: number }

type Props = Omit<EditorProps, 'lang' | 'api'> & {
  backend?: 'monaco' | 'codemirror'
} & {
  lang: EditorLang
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
const INPUT: Partial<Record<EditorLang, RegExp>> = {
  python: /\binput\s*\(/,
  javascript: /\bprompt\s*\(/,
  typescript: /\bprompt\s*\(/,
  jsx: /\bprompt\s*\(/,
  tsx: /\bprompt\s*\(/,
}

/**
 * Code to edit, or only to read: highlighted, until a click or the keyboard starts its editor in its place,
 * Monaco, or CodeMirror on a phone or a tablet.
 */
function EditableCode(
  props: Omit<EditorProps, 'class'> & { class?: string; backend?: Props['backend'] },
) {
  const [value, setValue] = createSignal(() => props.children)
  const editor = createMemo(() => (isMobile() ? 'codemirror' : (props.backend ?? 'monaco')), {
    name: 'editor-backend',
  })
  const Editor = dynamic(() => (editor() === 'monaco' ? Monaco : CodeMirror))

  // The code shows highlighted, and the editor, which takes about a second for each, starts on the first click or focus:
  // a page of examples rarely needs all of them. Code that can't be edited never starts one.
  const [start, setStart] = createSignal<CodePosition | undefined>(undefined, {
    name: 'editor-start',
  })
  // One that fills its box is what the page is for, and what is around it may ask it things.
  const started = () => start() !== undefined || props.pane === 'fill'
  const [ready, setReady] = createSignal(false, { name: 'editor-ready' })
  const preload = () => {
    void (editor() === 'monaco' ? import('./Monaco') : import('./CodeMirror'))
    void props.tools?.[editor()]?.()
  }
  // A click focuses the code before it is a click: the editor starts on the click, where it was.
  let pressed = false

  return (
    <div
      data-code
      class={cn(
        props.pane
          ? 'not-prose bg-(--code-background) pl-3 font-mono text-sm/normal [--code-background:var(--color-white)]'
          : cn(codeFrame, props.readOnly ? readOnlyFrame : editableFrame),
        props.pane === 'fill' && 'h-full grid-rows-[minmax(0,1fr)] overflow-hidden',
        'group/code grid min-w-0 grid-cols-[minmax(0,1fr)] *:col-start-1 *:row-start-1',
        props.class,
      )}
      aria-busy={started() && !ready() ? 'true' : 'false'}
    >
      <Show when={started()}>
        <Loading>
          <Editor
            class={props.pane === 'fill' ? 'h-full min-w-0' : 'min-w-0'}
            children={value()}
            lang={props.lang}
            framework={props.framework}
            math={props.math}
            path={props.path}
            api={props.api}
            highlight={props.highlight}
            start={start()}
            pane={props.pane}
            issues={props.issues}
            tools={props.tools}
            onReady={() => setReady(true)}
            onChange={(newValue) => {
              setValue(newValue)
              props.onChange?.(newValue)
            }}
            onCursorLine={props.onCursorLine}
            onSignature={props.onSignature}
            onHandle={props.onHandle}
            onTopLine={props.onTopLine}
            readOnly={props.readOnly}
          />
        </Loading>
      </Show>
      <Show when={!ready()}>
        <div
          class={cn(
            'min-w-0',
            !props.readOnly && 'cursor-text',
            props.pane === 'fill' && 'overflow-hidden',
          )}
          role={props.readOnly ? undefined : 'textbox'}
          aria-label={props.readOnly ? undefined : 'Code'}
          aria-multiline={props.readOnly ? undefined : 'true'}
          tabindex={props.readOnly ? undefined : 0}
          onPointerEnter={() => props.readOnly || preload()}
          onPointerDown={() => (pressed = true)}
          onPointerCancel={() => (pressed = false)}
          onFocus={() => {
            if (!props.readOnly && !pressed) setStart({ line: 1, column: 1 })
          }}
          onClick={(event) => {
            pressed = false
            if (!props.readOnly) setStart(findCaret(event) ?? { line: 1, column: 1 })
          }}
        >
          <CodeLines
            code={value()}
            lang={props.lang}
            highlight={props.highlight}
            wrap={isText(props.lang)}
          />
        </div>
      </Show>
      <Show when={!props.readOnly && props.pane !== 'fill'}>
        {/* Says that the code can be edited, until it is being edited. A click on it goes to the code. */}
        <span
          data-editable
          aria-hidden="true"
          class="pointer-events-none z-10 m-1.5 flex size-6 items-center justify-center self-start justify-self-end rounded-sm bg-white/90 text-xs text-slate-400 transition-opacity group-focus-within/code:opacity-0 group-hover/code:text-sky-600 print:hidden"
        >
          <Fa icon={faPencil} />
        </span>
      </Show>
    </div>
  )
}

/**
 * A piece of code to edit, with what it shows when it runs (`run`):
 * the site's only way to an editor, so that a phone always gets one it can use.
 */
export const Code: Component<Props> = (rawProps) => {
  const props = merge({ mode: 'automatic' }, rawProps)
  const [value, setValue] = createSignal(() => props.children)
  const formState = useContext(FormState)
  const readOnly = () => props.readOnly ?? formState().readOnly

  const [code, setCode] = createSignal(() => (typeof props.run === 'string' ? props.run : ''))
  // The lines the code's `input()` or `prompt()` reads, typed by the student: applied with the code, on ▶ in manual mode.
  const [lines, setLines] = createSignal('', { name: 'stdin-draft' })
  const [stdin, setStdin] = createSignal<string[]>([], { name: 'stdin' })
  const toLines = (text: string) => (text === '' ? [] : text.replace(/\n$/, '').split('\n'))
  const asksInput = createMemo(() => INPUT[props.lang]?.test(value()) ?? false, {
    name: 'asks-input',
  })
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
  const [signature, setSignature] = createSignal<SignatureParts | undefined>(undefined, {
    name: 'signature',
  })
  const [typing, setTyping] = createSignal(false, { name: 'typing' })
  let pause: ReturnType<typeof setTimeout> | undefined
  const typed = () => {
    setTyping(true)
    clearTimeout(pause)
    pause = setTimeout(() => setTyping(false), TYPING_PAUSE)
  }
  onCleanup(() => clearTimeout(pause))

  const editable = () => (
    <EditableCode
      class="grow"
      children={value()}
      lang={props.lang}
      backend={props.backend}
      framework={props.framework}
      math={props.math}
      path={props.path}
      api={props.server?.source}
      highlight={props.highlight}
      pane={props.pane}
      issues={props.issues}
      tools={props.tools}
      onChange={(newValue) => {
        setValue(newValue)
        typed()
        props.onChange?.(newValue)
      }}
      onCursorLine={setCursorLine}
      onSignature={setSignature}
      onHandle={props.onHandle}
      onTopLine={props.onTopLine}
      readOnly={readOnly()}
    />
  )
  const boxed = () => (
    <div
      class={[
        'my-5',
        props.run && props.layout === 'side'
          ? 'grid items-start gap-4 md:grid-cols-2'
          : 'flex flex-col gap-2',
      ]}
    >
      <div class="group/editor flex min-w-0 flex-col">
        {/* Its height kept even when empty, so that the code doesn't move as it fills. */}
        <Show when={props.lang === 'python' && !readOnly()}>
          <p class="not-prose h-5 truncate px-1 font-mono text-xs/5 text-slate-500 print:hidden">
            <Show
              when={signature()}
              fallback={
                <span class="hidden font-sans text-slate-400 group-focus-within/editor:inline">
                  Tapez ( après le nom d'une fonction pour voir ses paramètres
                </span>
              }
            >
              {(signature) => (
                <>
                  {signature().before}
                  <strong class="rounded-xs bg-sky-100 px-0.5 font-semibold text-slate-800">
                    {signature().argument}
                  </strong>
                  {signature().after}
                </>
              )}
            </Show>
          </p>
        </Show>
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
          {editable()}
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
                    lang={props.lang === 'python' || isText(props.lang) ? 'javascript' : props.lang}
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
  )
  return (
    <Boundary
      fallback={
        <Skeleton label="Chargement de l'éditeur" class={props.pane ? 'p-4' : 'my-5'}>
          <Skeleton.Bar class="h-32 rounded-lg" />
        </Skeleton>
      }
    >
      <Show when={props.pane} fallback={boxed()}>
        {editable()}
      </Show>
    </Boundary>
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

/** The place in highlighted code that a click points at, if it is on one of its lines. */
function findCaret(event: MouseEvent): CodePosition | undefined {
  // A browser without it opens the editor at the start of the code.
  if (!('caretPositionFromPoint' in document)) return undefined
  const caret = document.caretPositionFromPoint(event.clientX, event.clientY)
  if (!caret) return undefined
  const { offsetNode: node, offset } = caret
  const line = (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>(
    '[data-line]',
  )
  if (!line) return undefined
  const before = document.createRange()
  before.setStart(line, 0)
  before.setEnd(node, offset)
  return { line: Number(line.dataset.line), column: before.toString().length + 1 }
}

function isMobile() {
  return (
    /Android|iPhone|iPad|iPod|Windows Phone/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 0 && window.matchMedia('(pointer: coarse)').matches)
  )
}
