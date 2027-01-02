import type {
  CompletionItem,
  LanguageServiceContext,
  LanguageServicePlugin,
} from '@volar/language-service'
import type * as ts from 'typescript'
import { create as createTypeScriptServices, type Provide } from 'volar-service-typescript'
import { URI } from 'vscode-uri'
import { readValue } from './value'
import { compileErrors } from './volar'

/** What an editor of `.step` files knows of them, in VS Code's language server (`server.ts`) as in the playground. */
export const createStepServices = (typescript: typeof ts): LanguageServicePlugin[] => [
  ...createTypeScriptServices(typescript),
  stepErrors,
  createStepValues(typescript),
]

/** What the compiler refuses in a `.step` file, at the blanks its code holds for each mistake (`compileErrors`). */
export const stepErrors: LanguageServicePlugin = {
  name: 'step-errors',
  capabilities: {
    diagnosticProvider: { interFileDependencies: false, workspaceDiagnostics: false },
    codeActionProvider: { codeActionKinds: ['quickfix'] },
  },
  create: (context) => ({
    provideCodeActions(document, range) {
      const uri = context.decodeEmbeddedDocumentUri(URI.parse(document.uri))?.[0]
      const script = uri && context.language.scripts.get(uri)
      if (!script) return []
      const file = context.documents.get(uri, script.languageId, script.snapshot)
      const [from, to] = [document.offsetAt(range.start), document.offsetAt(range.end)]
      return (compileErrors.get(String(uri)) ?? []).flatMap(({ issue, generated, length }) =>
        issue?.fix && generated <= to && from <= generated + length
          ? {
              title: issue.message,
              kind: 'quickfix',
              isPreferred: issue.severity === 'error',
              // Of the file itself, not of the code it compiles to, where the blanks are.
              edit: {
                changes: {
                  [String(uri)]: issue.fix.map(({ start, end, text }) => ({
                    range: { start: file.positionAt(start), end: file.positionAt(end) },
                    newText: text,
                  })),
                },
              },
            }
          : [],
      )
    },
    provideDiagnostics(document) {
      const source = context.decodeEmbeddedDocumentUri(URI.parse(document.uri))?.[0]
      return (source ? (compileErrors.get(String(source)) ?? []) : []).map(
        ({ error, generated, length, issue }) => ({
          range: {
            start: document.positionAt(generated),
            end: document.positionAt(generated + length),
          },
          message: error.message,
          // An error stops nothing here, as the file compiles: only CI refuses it.
          severity: issue ? 2 : 1,
          source: 'step',
        }),
      )
    },
  }),
}

/** Completion's kinds, as the protocol numbers them. */
const kinds = { method: 2, function: 3, field: 5, variable: 6, class: 7, property: 10 } as const

/** An identifier being typed at the end of a line of a `.step` file, unless it follows a dot. */
const typedName = /(?:^|[^\w.$])([A-Za-z_]\w*)$/

/**
 * Completes what TypeScript can't where a `.step` file inserts a value or names one:
 * after a bare `#`, the step's names and the module's (`axes`, `NegativeHint`);
 * after `#value.`, which the compiler reads as the end of a sentence, the members of the value;
 * after `[` on the answer's line (`attempt`), the step's inputs, each a box there;
 * and in a name being typed, which the compiler reads from the step (`scope.na`), the module's names,
 * TypeScript completing the step's.
 */
export function createStepValues(typescript: typeof ts): LanguageServicePlugin {
  return {
    name: 'step-values',
    capabilities: { completionProvider: { triggerCharacters: ['#', '.', '['] } },
    create: (context) => ({
      isAdditionalCompletion: true,
      provideCompletionItems(document, position) {
        const file = readGenerated(context, document.uri)
        if (!file) return undefined
        const { source, map, sourceFile, checker } = file
        const at = document.offsetAt(position)
        const offset = first(map.toSourceLocation(at))
        if (offset === undefined) return undefined
        const line = source.slice(source.lastIndexOf('\n', offset - 1) + 1, offset)
        const before = (end: number) => findNode(typescript, sourceFile, Math.max(0, end - 1))
        let items: CompletionItem[]
        if (
          /^\s*attempt\b.*\[\w*$/.test(line) &&
          !/\$[^$]*$/.test(line.replace(/\$[^$]*\$/g, ''))
        ) {
          items = listFields(typescript, checker, before(at))
        } else if (/(?:^|[^\\])#$/.test(line)) {
          items = [
            ...listScope(typescript, checker, before(at)),
            ...listModule(typescript, checker, sourceFile),
          ]
        } else if (line.endsWith('.')) {
          const hash = line.lastIndexOf('#')
          if (hash < 0 || readValue(line, hash)?.end !== line.length - 1) return undefined
          const end = first(map.toGeneratedLocation(offset - 1))
          if (end === undefined) return undefined
          items = listMembers(typescript, checker, findExpression(typescript, before(end)))
        } else {
          const name = typedName.exec(line)?.[1]
          if (
            !name ||
            !document
              .getText()
              .slice(0, at - name.length)
              .endsWith('scope.')
          )
            return undefined
          items = listModule(typescript, checker, sourceFile)
        }
        return items.length ? { isIncomplete: false, items } : undefined
      },
    }),
  }
}

/** The `.step` file of a virtual document, or the page of its `step` blocks, its map to it, and the checker of its program. */
function readGenerated(context: LanguageServiceContext, uri: string) {
  const decoded = context.decodeEmbeddedDocumentUri(URI.parse(uri))
  if (!decoded) return undefined
  const script = context.language.scripts.get(decoded[0])
  const code = script?.generated?.embeddedCodes.get(decoded[1])
  // A page's `step` blocks too (`createPageStepsLanguagePlugin`).
  if ((script?.languageId !== 'step' && script?.languageId !== 'mdx') || !code) return undefined
  const fileName = context.inject<Provide, 'typescript/documentFileName'>(
    'typescript/documentFileName',
    URI.parse(uri),
  )
  const program = context
    .inject<Provide, 'typescript/languageService'>('typescript/languageService')
    ?.getProgram()
  const sourceFile = fileName && program?.getSourceFile(fileName)
  if (!program || !sourceFile) return undefined
  return {
    source: script.snapshot.getText(0, script.snapshot.getLength()),
    map: context.language.maps.get(code, script),
    sourceFile,
    checker: program.getTypeChecker(),
  }
}

function first(offsets: Iterable<readonly [number, unknown]>) {
  const [entry] = offsets
  return entry?.[0]
}

/** The deepest node that holds the character at `offset`. */
function findNode(typescript: typeof ts, node: ts.Node, offset: number): ts.Node {
  const child = typescript.forEachChild(node, (child) =>
    child.getStart() <= offset && offset < child.end ? child : undefined,
  )
  return child ? findNode(typescript, child, offset) : node
}

/** The whole value whose last character is at `node`: `axes[axis]` from `]`, `P.coordinates()` from `)`. */
function findExpression(typescript: typeof ts, node: ts.Node) {
  let expression = node
  while (
    (typescript.isPropertyAccessExpression(expression.parent) ||
      typescript.isElementAccessExpression(expression.parent) ||
      typescript.isCallExpression(expression.parent) ||
      typescript.isParenthesizedExpression(expression.parent) ||
      typescript.isNonNullExpression(expression.parent)) &&
    expression.parent.end === expression.end
  )
    expression = expression.parent
  return expression
}

function listMembers(typescript: typeof ts, checker: ts.TypeChecker, expression: ts.Node) {
  const type = checker.getApparentType(
    checker.getNonNullableType(checker.getTypeAtLocation(expression)),
  )
  return checker.getPropertiesOfType(type).map((member): CompletionItem => ({
    label: member.name,
    kind: member.flags & typescript.SymbolFlags.Method ? kinds.method : kinds.property,
    detail: checker.typeToString(checker.getTypeOfSymbolAtLocation(member, expression)),
  }))
}

/** The step's names: its data, what it computes, and, in a prompt, `fields` and `draft`. */
function listScope(typescript: typeof ts, checker: ts.TypeChecker, node: ts.Node) {
  const scope = checker
    .getSymbolsInScope(node, typescript.SymbolFlags.Variable)
    .find((symbol) => symbol.name === 'scope')
  if (!scope) return []
  return checker
    .getPropertiesOfType(checker.getTypeOfSymbolAtLocation(scope, node))
    .map((name): CompletionItem => ({
      label: name.name,
      kind: kinds.field,
      detail: checker.typeToString(checker.getTypeOfSymbolAtLocation(name, node)),
      sortText: `0${name.name}`,
    }))
}

/** The step's inputs, which `[attempt]` places as boxes on the answer's line: the members of `scope.fields`. */
function listFields(typescript: typeof ts, checker: ts.TypeChecker, node: ts.Node) {
  const scope = checker
    .getSymbolsInScope(node, typescript.SymbolFlags.Variable)
    .find((symbol) => symbol.name === 'scope')
  const fields = scope && checker.getTypeOfSymbolAtLocation(scope, node).getProperty('fields')
  if (!fields) return []
  return checker
    .getPropertiesOfType(checker.getTypeOfSymbolAtLocation(fields, node))
    .map((input): CompletionItem => ({
      label: input.name,
      kind: kinds.field,
      detail: 'answer box',
      sortText: `0${input.name}`,
    }))
}

/** What the module declares and imports, but the modules the compiled code imports itself (`$step`). */
function listModule(typescript: typeof ts, checker: ts.TypeChecker, sourceFile: ts.SourceFile) {
  const symbolFlags = typescript.SymbolFlags
  return checker
    .getSymbolsInScope(sourceFile, symbolFlags.Value | symbolFlags.Alias)
    .filter(
      (symbol) =>
        !symbol.name.startsWith('$') &&
        symbol.declarations?.some((declaration) => declaration.getSourceFile() === sourceFile),
    )
    .map((symbol): CompletionItem => {
      const flags = (symbol.flags & symbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol)
        .flags
      return {
        label: symbol.name,
        kind:
          flags & symbolFlags.Function
            ? kinds.function
            : flags & symbolFlags.Class
              ? kinds.class
              : kinds.variable,
        sortText: `1${symbol.name}`,
      }
    })
}
