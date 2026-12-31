import {
  autocompletion,
  insertCompletionText,
  snippet,
  type Completion,
  type CompletionSource,
} from '@codemirror/autocomplete'
import { isolateHistory } from '@codemirror/commands'
import { getIndentUnit, indentService } from '@codemirror/language'
import { linter } from '@codemirror/lint'
import { EditorState, Prec, type Extension } from '@codemirror/state'
import { EditorView, keymap, type Command } from '@codemirror/view'
import { toCodeMirrorSnippet } from '@learning/components/src/Code/codeMirrorSnippet'
import { findStepBlock, readStepBlock } from '@learning/mdx/fence'
import { complete, diagnose } from '@learning/mdx/language'
import { indentsAfter, typesPlusMinus } from '@learning/step/language'
import 'client-only'
import { completeProps, completeStep, type Suggestion } from './complete'
import { lintProse, type Report } from './lintProse'
import { buildShadow } from './shadow'
import { findUnknownComponents } from './unknownNames'

/**
 * What helps with a page or a `.step` file on a phone or a tablet, where `Code` shows CodeMirror:
 * what a finger can use of what Monaco has (`pageMonaco.ts`, `stepServer.ts`), from the same functions.
 * Left out are hovers, and TypeScript and ESLint, megabytes of code and types that a phone would load and run:
 * the server's mistakes, which it finds as it compiles the page, are underlined instead.
 */

type Lang = 'mdx' | 'step'

const kinds = { component: 'class', directive: 'keyword', skill: 'constant' }

const apply = (template: string): Completion['apply'] => {
  const written = toCodeMirrorSnippet(template)
  if (!written.includes('${'))
    return (view, _, from, to) => view.dispatch(insertCompletionText(view.state, written, from, to))
  return snippet(written)
}

const toOption = (item: Suggestion): Completion => ({
  label: item.label,
  type: item.kind,
  apply: apply(item.snippet),
})

export const completeSource =
  (lang: Lang): CompletionSource =>
  async ({ state, pos, explicit }) => {
    const source = state.doc.toString()
    const line = state.doc.lineAt(pos)
    const before = line.text.slice(0, pos - line.from)
    const word = /\w*$/.exec(before)![0]
    const step = lang === 'step' ? source : readStepBlock(source, pos)
    if (step !== undefined) {
      // On an empty line, every keyword would show at each Enter.
      if (!word && !before.endsWith('#') && !explicit) return null
      // Not a keyword typed whole already, which Enter would complete rather than go to the next line.
      const options = completeStep(step, pos, before)
        .filter((item) => item.label !== word)
        .map(toOption)
      return { from: pos - word.length, options }
    }
    const offered = complete(source, pos)
    if (offered) {
      const [first] = offered
      return first
        ? {
            from: first.range.start,
            options: offered.map((item) => ({
              // Matched against what is typed, such as `<Fac`.
              label: item.filter,
              displayLabel: item.label,
              type: kinds[item.kind],
              ...(item.detail && item.kind !== 'component' ? { detail: item.detail } : {}),
              apply: apply(item.snippet),
            })),
            validFor: /^[<:]*[\w./-]*$/,
          }
        : null
    }
    if (!/\s\w*$/.test(before)) return null
    const options = (await completeProps(before)).map(toOption)
    return { from: pos - word.length, options, validFor: /^\w*$/ }
  }

/** An opening tag alone on its line, its children below. */
const OPENING_LINE = /^\s*<[\w.]+(\s[^>]*)?(?<!\/)>\s*$/

/** Whether what Enter opens after `line`, at `offset`, goes one level deeper. */
const goesDeeper = (lang: Lang, state: EditorState, line: string, offset: number) =>
  lang === 'step' || findStepBlock(state.doc.toString(), offset)
    ? indentsAfter(line)
    : OPENING_LINE.test(line)

const indentation = (lang: Lang) =>
  indentService.of((context, pos) => {
    const { state } = context
    const line = state.doc.lineAt(pos)
    // Asked where Enter breaks a line, for the line after it, and otherwise for a line itself, which stays as it is.
    if (context.simulatedBreak !== pos) return context.lineIndent(line.from)
    const before = line.text.slice(0, pos - line.from)
    const own = /^\s*/.exec(before)![0].length
    return goesDeeper(lang, state, before, pos) ? own + getIndentUnit(state) : own
  })

/**
 * `+-` typed as a tolerance becomes `±` (`typesPlusMinus`), in a `.step` file or a page's `step` block; undoing it gives `+-` back.
 * As the text is typed, not once it has changed: `CodeMirror.tsx` would hear of the two changes in the wrong order.
 */
const writePlusMinus = (lang: Lang) =>
  EditorView.inputHandler.of((view, from, _to, text, insert) => {
    const { doc } = view.state
    const head = from + text.length
    const before = doc.sliceString(doc.lineAt(from).from, from) + text
    if (!text.endsWith('-') || !typesPlusMinus(before)) return false
    if (lang === 'mdx' && !findStepBlock(doc.toString(), from)) return false
    view.dispatch(insert())
    view.dispatch({
      changes: { from: head - 2, to: head, insert: '±' },
      annotations: isolateHistory.of('full'),
    })
    return true
  })

/** Enter in a list opens its next item, and on an empty item ends the list. */
const continueList: Command = (view) => {
  const { state } = view
  const { main } = state.selection
  const line = state.doc.lineAt(main.head)
  const item = /^(\s*[-+*] )(.*)$/.exec(line.text)
  if (!item || !main.empty || main.head !== line.to || state.readOnly) return false
  if (findStepBlock(state.doc.toString(), main.head)) return false
  const next = item[2]!.trim()
    ? { from: main.head, insert: `\n${item[1]!}` }
    : { from: line.from, to: line.to, insert: '' }
  view.dispatch({
    changes: next,
    selection: { anchor: item[2]!.trim() ? main.head + next.insert.length : line.from },
    scrollIntoView: true,
    userEvent: 'input',
  })
  return true
}

/** The page's components, skills, ids and French typography, each fix a button beside what is wrong. */
const checkPage = linter(
  (view) => {
    const source = view.state.doc.toString()
    const reports: Report[] = [
      ...lintProse(source, buildShadow(source)),
      ...findUnknownComponents(source),
      ...diagnose(source),
    ]
    return reports.map((report) => {
      const { fix } = report
      return {
        from: report.start,
        to: report.end,
        message: report.message,
        severity: report.severity,
        ...(fix
          ? {
              actions: [
                {
                  name: 'Corriger',
                  apply: (editor: typeof view, from: number) => {
                    // Where it is now: the text above it may have changed since.
                    const start = from + fix.start - report.start
                    editor.dispatch({
                      changes: { from: start, to: start + fix.end - fix.start, insert: fix.text },
                    })
                  },
                },
              ],
            }
          : {}),
      }
    })
  },
  { delay: 400 },
)

/** What CodeMirror loads to help with a page's MDX, or with a `.step` file. */
export const helpWith = (lang: Lang): Extension => [
  autocompletion({ override: [completeSource(lang)] }),
  indentation(lang),
  writePlusMinus(lang),
  EditorState.languageData.of(() => [
    {
      // Not `'` in a page, nor `$`: French (`l'expression`) and formulas type them alone.
      closeBrackets: {
        brackets: lang === 'step' ? ['(', '[', '{', '"', "'", '`'] : ['(', '[', '{', '"', '`'],
      },
      ...(lang === 'step' ? { commentTokens: { line: '//' } } : {}),
    },
  ]),
  lang === 'mdx' ? [Prec.high(keymap.of([{ key: 'Enter', run: continueList }])), checkPage] : [],
]
