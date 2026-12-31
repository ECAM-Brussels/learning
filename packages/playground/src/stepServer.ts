import { findStepBlock, readStepBlock } from '@learning/mdx/fence'
import { describeKeyword, describeText, listDefaultClauses } from '@learning/step/keywords'
import { indentsAfter, stepLanguageConfiguration, typesPlusMinus } from '@learning/step/language'
import { readPageSteps } from '@learning/step/page'
import { activateAutoInsertion, activateMarkers, registerProviders } from '@volar/monaco'
import type { WorkerLanguageService } from '@volar/monaco/worker'
import 'client-only'
import * as monaco from 'monaco-editor'
import { completeStep } from './complete'

// `Code` registers it too, but this may load first, and Monaco refuses to configure a language it doesn't know.
monaco.languages.register({ id: 'step' })
monaco.languages.setLanguageConfiguration('step', {
  ...stepLanguageConfiguration,
  surroundingPairs: stepLanguageConfiguration.surroundingPairs.map(([open, close]) => ({
    open,
    close,
  })),
  onEnterRules: stepLanguageConfiguration.onEnterRules.map(({ beforeText }) => ({
    beforeText: new RegExp(beforeText),
    action: { indentAction: monaco.languages.IndentAction.Indent },
  })),
})

/** The models the language server reads: `.step` files, and pages, for their `step` blocks. */
const LANGUAGES = ['step', 'mdx']

/** The `.step` source around a place of a model: a `.step` file whole, or the `step` block of a page that holds it. */
const readStepSource = (model: monaco.editor.ITextModel, offset: number) =>
  model.getLanguageId() === 'step' ? model.getValue() : readStepBlock(model.getValue(), offset)

// The platform's sources, which a definition opens (`openSources`).
monaco.languages.register({ id: 'tsx' })

// What VS Code's extension adds to the language server (`packages/vscode/src/extension.ts`), in `.step` files and pages' blocks:
// what a keyword does and what a shared text says on hover (`@learning/step/keywords`),
// the keywords a line may start with, and the texts after `#`.
monaco.languages.registerHoverProvider(LANGUAGES, {
  provideHover(model, position) {
    const offset = model.getOffsetAt(position)
    const source = readStepSource(model, offset)
    if (source === undefined) return undefined
    const described = describeKeyword(source, offset) ?? describeText(source, offset)
    if (!described) return undefined
    return {
      contents: [{ value: described.text }],
      range: monaco.Range.fromPositions(
        model.getPositionAt(described.start),
        model.getPositionAt(described.end),
      ),
    }
  },
})
monaco.languages.registerCompletionItemProvider(LANGUAGES, {
  triggerCharacters: ['#'],
  provideCompletionItems(model, position) {
    const source = readStepSource(model, model.getOffsetAt(position))
    if (source === undefined) return undefined
    const word = model.getWordUntilPosition(position)
    const range = new monaco.Range(
      position.lineNumber,
      word.startColumn,
      position.lineNumber,
      word.endColumn,
    )
    const line = model.getLineContent(position.lineNumber).slice(0, position.column - 1)
    return {
      suggestions: completeStep(source, model.getOffsetAt(position), line).map((item) => ({
        label: item.label,
        kind:
          item.kind === 'text'
            ? monaco.languages.CompletionItemKind.Text
            : monaco.languages.CompletionItemKind.Keyword,
        insertText: item.snippet,
        insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
        documentation: { value: item.documentation },
        range,
      })),
    }
  },
})

// What a step leaves out is, after its name: `data {} · inputs attempt: expr` (`listDefaultClauses`).
monaco.languages.registerInlayHintsProvider(LANGUAGES, {
  provideInlayHints(model) {
    const text = model.getValue()
    const source = model.getLanguageId() === 'step' ? text : readPageSteps(text)
    return {
      hints: listDefaultClauses(source).map((clause) => ({
        position: model.getPositionAt(clause.offset),
        label: clause.text,
        paddingLeft: true,
        tooltip: 'Ce que l’exercice a sans le dire\u00a0: écrivez la clause pour le changer.',
      })),
      // The hints hold nothing to release.
      dispose: () => undefined,
    }
  },
})

/**
 * Enter in a page's `step` block indents as in a `.step` file, one level deeper after a clause that starts a block:
 * Monaco, which Shiki colours, doesn't know the block is another language.
 */
export function indentStepBlocks(editor: monaco.editor.IStandaloneCodeEditor) {
  return editor.onDidChangeModelContent((event) => {
    const model = editor.getModel()
    const [change] = event.changes
    if (!model || event.isUndoing || event.isRedoing || event.changes.length !== 1) return
    if (!change || !/^\r?\n[ \t]*$/.test(change.text)) return
    if (!findStepBlock(model.getValue(), change.rangeOffset)) return
    const line = change.range.startLineNumber
    if (!indentsAfter(model.getLineContent(line))) return
    const opened = line + 1
    const column = model.getLineMaxColumn(opened)
    // Only the indentation Enter gave it, which keeps the line before's.
    if (model.getLineContent(opened).trim() !== '') return
    const position = { lineNumber: opened, column }
    editor.executeEdits('step', [
      {
        range: monaco.Range.fromPositions(position),
        text: ' '.repeat(model.getOptions().indentSize),
      },
    ])
  })
}

/** `+-` typed as a tolerance becomes `±` (`typesPlusMinus`), in a `.step` file or a page's `step` block; undoing it gives `+-` back. */
export function writePlusMinus(editor: monaco.editor.IStandaloneCodeEditor) {
  return editor.onDidChangeModelContent((event) => {
    const model = editor.getModel()
    const [change] = event.changes
    if (!model || event.isUndoing || event.isRedoing || event.changes.length !== 1) return
    if (change?.text !== '-' || change.rangeLength !== 0) return
    const { startLineNumber: line, startColumn: column } = change.range
    if (!typesPlusMinus(model.getLineContent(line).slice(0, column))) return
    if (readStepSource(model, change.rangeOffset) === undefined) return
    editor.pushUndoStop()
    editor.executeEdits('step', [
      { range: new monaco.Range(line, column - 1, line, column + 1), text: '±' },
    ])
    editor.pushUndoStop()
  })
}

const listModels = () =>
  monaco.editor
    .getModels()
    .filter((model) => model.getLanguageId() === 'step' || model.uri.path.endsWith('.mdx'))
    .map((model) => model.uri)

/** What the worker answers with places, maybe in other files. */
const LOCATING = new Set([
  'getDefinition',
  'getTypeDefinition',
  'getImplementations',
  'getReferences',
])

/**
 * The places a definition or a reference leads to, each in a file Monaco has a model of,
 * which it makes for a file of the platform, as VS Code opens it: Monaco shows only a file it has one of.
 * Those in no file it can show, such as the code a `.step` file compiles to, are left out.
 */
function openSources(places: unknown, files: Record<string, string>): unknown {
  if (!Array.isArray(places)) return places
  return (places as { targetUri?: string; uri?: string }[]).filter((place) => {
    const address = place.targetUri ?? place.uri
    if (!address) return false
    const uri = monaco.Uri.parse(address)
    if (monaco.editor.getModel(uri)) return true
    const text = files[uri.path.slice(1)]
    if (text === undefined) return false
    monaco.editor.createModel(text, 'tsx', uri)
    return true
  })
}

/** The worker, whose places lead to files that Monaco can show (`openSources`). */
function openingSources(
  client: monaco.editor.MonacoWebWorker<WorkerLanguageService>,
  files: Record<string, string>,
): monaco.editor.MonacoWebWorker<WorkerLanguageService> {
  // One for each service: Volar numbers the requests of each, to cancel them, by the object it is given.
  const wrapped = new WeakMap<WorkerLanguageService, WorkerLanguageService>()
  const wrap = (service: WorkerLanguageService) => {
    let opening = wrapped.get(service)
    if (!opening) {
      opening = new Proxy(service, {
        get(target, method) {
          const value: unknown = Reflect.get(target, method)
          if (typeof value !== 'function' || typeof method !== 'string' || !LOCATING.has(method))
            return value
          return async (...args: unknown[]) =>
            openSources(await (value as (...args: unknown[]) => unknown).apply(target, args), files)
        },
      })
      wrapped.set(service, opening)
    }
    return opening
  }
  return {
    dispose: () => client.dispose(),
    getProxy: async () => wrap(await client.getProxy()),
    withSyncedResources: async (resources) => wrap(await client.withSyncedResources(resources)),
  }
}

let started: Promise<void> | undefined
/**
 * The language server of `.step` files and pages' `step` blocks that VS Code runs, in a worker (`step.worker.ts`):
 * TypeScript's completions, hovers, signatures, definitions and mistakes in the code each file compiles to,
 * with the compiler's own, as VS Code shows them.
 * The worker's first message, after Monaco's, gives it the platform's types, as Monaco's TypeScript gets its settings.
 */
export function startLanguageServer() {
  started ??= (async () => {
    const [{ default: types }, { default: StepWorker }] = await Promise.all([
      import('virtual:playground-types'),
      import('./step.worker?worker'),
    ])
    const worker = new StepWorker()
    worker.postMessage('ignore')
    worker.postMessage(types)
    const client = openingSources(
      monaco.editor.createWebWorker<WorkerLanguageService>({ worker, keepIdleModels: true }),
      types.files,
    )
    activateMarkers(client, LANGUAGES, 'step', listModels, monaco.editor)
    activateAutoInsertion(client, LANGUAGES, listModels, monaco.editor)
    await registerProviders(client, LANGUAGES, listModels, monaco.languages)
  })()
  return started
}
