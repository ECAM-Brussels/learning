import 'client-only'
import * as monaco from 'monaco-editor'
import { allowed } from './components'
import {
  explainMistake,
  fillSnippet,
  findDocumentation,
  findPlace,
  shortenType,
  type MessageChain,
} from './explain'
import { buildShadow, CHILDREN, toShadowOffset, toSourceOffset, type Shadow } from './shadow'

type DisplayPart = { text: string }
type Worker = monaco.typescript.TypeScriptWorker

/**
 * The editor's TypeScript, which reads a page's code as TypeScript does (`shadow.ts`),
 * with the types of what a page uses without importing it (`globals.ts`, `components.ts`),
 * read from the repository's sources (`types.vite.ts`), loaded with the playground's first editor.
 */
let ready: Promise<void> | undefined

/**
 * What a page has without importing it, as TypeScript knows it,
 * each with its documentation, which a global declared from its module's type lacks.
 */
async function declareGlobals(files: Record<string, string>) {
  const globals = Object.keys(await import('./globals'))
  const document = (name: string, module: string) =>
    (findDocumentation(files, name, module) ?? '').replaceAll(/^\s*/gm, '  ')
  const lines = [
    "import type * as globals from './packages/playground/src/globals'",
    'declare global {',
    ...globals.map(
      (name) => `${document(name, '@learning/core')}\n  const ${name}: typeof globals.${name}`,
    ),
    ...Object.entries(allowed)
      .filter(([name]) => !name.includes('.'))
      .map(
        ([name, entry]) =>
          `${document(entry.export, entry.module)}\n  const ${name}: typeof import(${JSON.stringify(entry.module)}).${entry.export}`,
      ),
    "  const Deck: typeof import('@learning/components').Deck",
    '}',
    'export {}',
  ]
  return lines.join('\n')
}

export function loadTypes() {
  ready ??= (async () => {
    const { default: types } = await import('virtual:playground-types')
    const globals = await declareGlobals(types.files)
    const defaults = monaco.typescript.typescriptDefaults
    defaults.setCompilerOptions({
      target: monaco.typescript.ScriptTarget.ESNext,
      module: monaco.typescript.ModuleKind.ESNext,
      // Bundler, which Monaco's enum doesn't name.
      // eslint-disable-next-line @typescript-eslint/no-unsafe-enum-assignment
      moduleResolution: 100 as monaco.typescript.ModuleResolutionKind,
      jsx: monaco.typescript.JsxEmit.Preserve,
      jsxImportSource: '@solidjs/web',
      strict: true,
      allowJs: true,
      allowImportingTsExtensions: true,
      noEmit: true,
      skipLibCheck: true,
      baseUrl: 'file:///',
      paths: types.paths,
    })
    defaults.setExtraLibs([
      ...Object.entries(types.files).map(([file, content]) => ({
        filePath: `file:///${file}`,
        content,
      })),
      { filePath: 'file:///playground-globals.d.ts', content: globals },
    ])
    // The shadows are no editor's: their own markers would show nowhere.
    defaults.setDiagnosticsOptions({ noSemanticValidation: true, noSyntaxValidation: true })
    defaults.setEagerModelSync(true)
  })()
  return ready
}

let shadows = 0

/**
 * Written above the page's code: Monaco's worker resolves the module that JSX's types come from
 * only once a file imports it, though `jsxImportSource` names it.
 */
/** The whole of a message of TypeScript, its causes included, as VS Code shows it. */
function flattenMessage(message: string | MessageChain, depth = 0): string {
  if (typeof message === 'string') return message
  return [
    '  '.repeat(depth) + message.messageText,
    ...(message.next ?? []).map((cause) => flattenMessage(cause, depth + 1)),
  ].join('\n')
}

const PRELUDE = `import type {} from '@solidjs/web/jsx-runtime'\ndeclare const ${CHILDREN}: never\n`

/** The code of a page, followed in a model of TypeScript's, and what TypeScript says of it at a place of the page. */
export type PageTypes = {
  update: (source: string) => void
  /** The page's code as the last update left it. */
  shadow: () => Shadow
  /** TypeScript's mistakes in the page's code, at their place in the page. */
  diagnose: (page: monaco.editor.ITextModel) => Promise<monaco.editor.IMarkerData[]>
  complete: (
    model: monaco.editor.ITextModel,
    position: monaco.Position,
  ) => Promise<monaco.languages.CompletionList | undefined>
  hover: (
    model: monaco.editor.ITextModel,
    position: monaco.Position,
  ) => Promise<monaco.languages.Hover | undefined>
  signature: (
    model: monaco.editor.ITextModel,
    position: monaco.Position,
  ) => Promise<monaco.languages.SignatureHelpResult | undefined>
  /**
   * The TypeScript that each `.step` file of the page compiles to, by its name:
   * beside the page's code, as `Factor.step.tsx`, which TypeScript reads for `import … from './Factor.step'`,
   * as editors read the one `bun run steps` writes beside each file of the repository.
   */
  declare: (declarations: Record<string, string>) => void
  dispose: () => void
}

const text = (parts: DisplayPart[] | undefined) => (parts ?? []).map((part) => part.text).join('')

/** The kinds of TypeScript's completions, as Monaco shows them. */
function toKind(kind: string) {
  const kinds = monaco.languages.CompletionItemKind
  const known: Record<string, monaco.languages.CompletionItemKind> = {
    function: kinds.Function,
    method: kinds.Method,
    property: kinds.Property,
    const: kinds.Constant,
    let: kinds.Variable,
    var: kinds.Variable,
    'local var': kinds.Variable,
    parameter: kinds.Variable,
    class: kinds.Class,
    interface: kinds.Interface,
    type: kinds.Interface,
    keyword: kinds.Keyword,
    module: kinds.Module,
    alias: kinds.Reference,
    string: kinds.Value,
    'JSX attribute': kinds.Property,
  }
  return known[kind] ?? kinds.Text
}

export function createPageTypes(source: string): PageTypes {
  let shadow: Shadow = buildShadow(source)
  // A folder of its own, where its files' code goes too (`declare`).
  const folder = `file:///playground/${++shadows}/`
  const uri = monaco.Uri.parse(`${folder}page.tsx`)
  const model = monaco.editor.createModel(PRELUDE + shadow.text, 'typescript', uri)
  const file = uri.toString()
  const declared = new Map<string, monaco.editor.ITextModel>()
  const worker = async (): Promise<Worker> => {
    await loadTypes()
    return (await monaco.typescript.getTypeScriptWorker())(uri)
  }

  /** Where a place of the page is in the shadow, if its code is there. */
  const toShadow = (page: monaco.editor.ITextModel, position: monaco.Position) => {
    const offset = toShadowOffset(shadow, page.getOffsetAt(position))
    return offset === undefined ? undefined : offset + PRELUDE.length
  }

  return {
    shadow: () => shadow,
    update(next) {
      shadow = buildShadow(next)
      if (model.getValue() !== PRELUDE + shadow.text) model.setValue(PRELUDE + shadow.text)
    },
    async diagnose(page) {
      const ts = await worker()
      const current = shadow
      let found
      try {
        found = [
          ...(await ts.getSyntacticDiagnostics(file)),
          ...(await ts.getSemanticDiagnostics(file)),
        ]
      } catch (error) {
        // The page was closed meanwhile, and its model with it.
        if (model.isDisposed()) return []
        throw error
      }
      const markers: monaco.editor.IMarkerData[] = []
      for (const diagnostic of found) {
        if (diagnostic.start === undefined) continue
        const chain =
          typeof diagnostic.messageText === 'string'
            ? { messageText: diagnostic.messageText, code: diagnostic.code }
            : diagnostic.messageText
        const message =
          explainMistake(
            chain,
            findPlace(model.getValue(), diagnostic.start, diagnostic.length ?? 1),
          ) ?? flattenMessage(chain)
        const at = diagnostic.start - PRELUDE.length
        const start = toSourceOffset(current, at)
        const end = toSourceOffset(current, at + (diagnostic.length ?? 1))
        if (start === undefined || end === undefined) continue
        const from = page.getPositionAt(start)
        const to = page.getPositionAt(end)
        markers.push({
          message,
          severity: monaco.MarkerSeverity.Error,
          startLineNumber: from.lineNumber,
          startColumn: from.column,
          endLineNumber: to.lineNumber,
          endColumn: to.column,
        })
      }
      return markers
    },
    async complete(page, position) {
      const offset = toShadow(page, position)
      if (offset === undefined) return undefined
      const ts = await worker()
      const info = (await ts.getCompletionsAtPosition(file, offset)) as
        | { entries: { name: string; kind: string; sortText: string; insertText?: string }[] }
        | undefined
      if (!info) return undefined
      const word = page.getWordUntilPosition(position)
      const range = new monaco.Range(
        position.lineNumber,
        word.startColumn,
        position.lineNumber,
        word.endColumn,
      )
      return {
        suggestions: info.entries.map((entry) => ({
          label: entry.name,
          kind: toKind(entry.kind),
          sortText: entry.sortText,
          insertText: entry.insertText ?? entry.name,
          range,
          // Its documentation, asked for when it is shown (`resolveCompletionItem`).
          data: { file, offset, name: entry.name },
        })),
      }
    },
    async hover(page, position) {
      const offset = toShadow(page, position)
      if (offset === undefined) return undefined
      const ts = await worker()
      const info = (await ts.getQuickInfoAtPosition(file, offset)) as
        { displayParts?: DisplayPart[]; documentation?: DisplayPart[] } | undefined
      if (!info) return undefined
      const example = allowed[page.getWordAtPosition(position)?.word ?? '']?.snippet
      return {
        contents: [
          { value: `\`\`\`typescript\n${shortenType(text(info.displayParts))}\n\`\`\`` },
          ...(example
            ? [{ value: `Exemple\u00a0:\n\`\`\`mdx\n${fillSnippet(example)}\n\`\`\`` }]
            : []),
          { value: text(info.documentation) },
        ],
      }
    },
    async signature(page, position) {
      const offset = toShadow(page, position)
      if (offset === undefined) return undefined
      const ts = await worker()
      const help = (await ts.getSignatureHelpItems(file, offset, {})) as
        | {
            items: {
              prefixDisplayParts: DisplayPart[]
              suffixDisplayParts: DisplayPart[]
              separatorDisplayParts: DisplayPart[]
              parameters: { displayParts: DisplayPart[]; documentation: DisplayPart[] }[]
              documentation: DisplayPart[]
            }[]
            selectedItemIndex: number
            argumentIndex: number
          }
        | undefined
      if (!help) return undefined
      return {
        value: {
          signatures: help.items.map((item) => ({
            label:
              text(item.prefixDisplayParts) +
              item.parameters
                .map((parameter) => text(parameter.displayParts))
                .join(text(item.separatorDisplayParts)) +
              text(item.suffixDisplayParts),
            documentation: text(item.documentation),
            parameters: item.parameters.map((parameter) => ({
              label: text(parameter.displayParts),
              documentation: text(parameter.documentation),
            })),
          })),
          activeSignature: help.selectedItemIndex,
          activeParameter: help.argumentIndex,
        },
        dispose: () => undefined,
      }
    },
    declare(declarations) {
      for (const [name, stale] of declared) {
        if (!Object.hasOwn(declarations, name)) {
          stale.dispose()
          declared.delete(name)
        }
      }
      for (const [name, code] of Object.entries(declarations)) {
        const existing = declared.get(name)
        if (existing) {
          if (existing.getValue() !== code) existing.setValue(code)
        } else {
          const file = monaco.Uri.parse(`${folder}${name}.tsx`)
          declared.set(name, monaco.editor.createModel(code, 'typescript', file))
        }
      }
    },
    dispose() {
      model.dispose()
      for (const code of declared.values()) code.dispose()
    },
  }
}

/** The documentation of a completion, which TypeScript gives one at a time. */
export async function resolveCompletion(item: monaco.languages.CompletionItem) {
  const data = (item as { data?: { file: string; offset: number; name: string } }).data
  if (!data) return item
  const ts = await (await monaco.typescript.getTypeScriptWorker())(monaco.Uri.parse(data.file))
  const details = (await ts.getCompletionEntryDetails(data.file, data.offset, data.name)) as
    { displayParts?: DisplayPart[]; documentation?: DisplayPart[] } | undefined
  if (!details) return item
  return {
    ...item,
    detail: text(details.displayParts),
    documentation: { value: text(details.documentation) },
  }
}
