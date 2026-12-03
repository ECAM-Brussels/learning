import { parse as parseJs, type AnyNode, type Program } from 'acorn'
import { transform } from 'sucrase'

export type Lang = 'javascript' | 'typescript'

/** Code ready for the frame, with the modules it imports, or the syntax error that prevents it. */
export type Compiled = { code: string; imports: string[] } | { error: string }

/** The names the compiled code expects from the frame, as parameters of the function it becomes. */
export const GUARD = '__learning_guard'
export const MODULES = '__learning_modules'

/** Where a bare module name, such as `lodash`, is loaded from. */
const CDN = 'https://esm.sh/'

/**
 * The code as JavaScript: TypeScript loses its types, line for line, so that errors keep their lines.
 * Imports used only as values are kept, unlike `tsc`, so that `code.toImport` still sees them.
 */
export function transpile(source: string, lang: Lang = 'javascript'): string {
  if (lang === 'javascript') return source
  return transform(source, {
    transforms: ['typescript'],
    disableESTransforms: true,
    keepUnusedImports: true,
  }).code
}

/** The syntax tree of JavaScript, read as a module: top-level `await` and `import` are allowed. */
export const parse = (js: string): Program =>
  parseJs(js, { ecmaVersion: 'latest', sourceType: 'module', locations: true })

/** Each node of the tree, parents first. */
export function* walk(node: AnyNode): Generator<AnyNode> {
  yield node
  for (const value of Object.values(node) as unknown[]) {
    const children = Array.isArray(value) ? value : [value]
    for (const child of children) {
      if (isNode(child)) yield* walk(child)
    }
  }
}

const isNode = (value: unknown): value is AnyNode =>
  typeof value === 'object' && value !== null && typeof (value as AnyNode).type === 'string'

/** A replacement of the text from `start` to `end`, or an insertion, opening or closing what it wraps. */
type Edit = { start: number; end: number; text: string; close?: boolean }

/**
 * Turns a student's code into the body of an async function the frame runs:
 * - its `import`s become modules the frame loads first, `lodash` from esm.sh;
 * - its last line, if an expression, is returned, as the result a calculator shows;
 * - every loop and function checks the time first, so that an infinite loop stops
 *   rather than freezing the page, which a sandboxed iframe shares in most browsers.
 * No edit adds a line: errors point to the student's lines.
 */
export function compile(source: string, lang: Lang = 'javascript'): Compiled {
  let program: Program
  let js: string
  try {
    js = transpile(source, lang)
    program = parse(js)
  } catch (error) {
    return { error: syntaxError(error, source) }
  }

  const edits: Edit[] = [{ start: 0, end: 0, text: '"use strict";' }]
  const insert = (at: number, text: string, close = false) =>
    edits.push({ start: at, end: at, text, close })
  const replace = (node: { start: number; end: number }, text: string) =>
    edits.push({ start: node.start, end: node.end, text })
  const imports: string[] = []

  for (const node of program.body) {
    if (node.type === 'ImportDeclaration') {
      const url = resolve(String(node.source.value))
      if (url === undefined) {
        return {
          error: `SyntaxError: le module « ${String(node.source.value)} » ne peut pas être importé ici, à la ligne ${node.loc!.start.line}`,
        }
      }
      imports.push(url)
      const module = `${MODULES}[${imports.length - 1}]`
      const named: string[] = []
      const declarations: string[] = []
      for (const specifier of node.specifiers) {
        if (specifier.type === 'ImportNamespaceSpecifier') {
          declarations.push(`${specifier.local.name} = ${module}`)
        } else {
          const imported =
            specifier.type === 'ImportDefaultSpecifier'
              ? 'default'
              : specifier.imported.type === 'Identifier'
                ? specifier.imported.name
                : JSON.stringify(specifier.imported.value)
          named.push(`${imported}: ${specifier.local.name}`)
        }
      }
      if (named.length > 0) declarations.push(`{ ${named.join(', ')} } = ${module}`)
      replace(node, declarations.length > 0 ? `const ${declarations.join(', ')};` : '')
    } else if (node.type === 'ExportNamedDeclaration' || node.type === 'ExportDefaultDeclaration') {
      // Exports mean nothing in a run: what they declare stays.
      const declaration = node.declaration
      if (!declaration) replace(node, '')
      else if ('id' in declaration && declaration.id) {
        edits.push({ start: node.start, end: declaration.start, text: '' })
      } else {
        edits.push({ start: node.start, end: declaration.start, text: ';(' })
        insert(declaration.end, ')', true)
      }
    } else if (node.type === 'ExportAllDeclaration') {
      replace(node, '')
    }
  }

  const last = program.body.at(-1)
  if (last?.type === 'ExpressionStatement' && !('directive' in last && last.directive)) {
    insert(last.start, 'return (')
    insert(last.expression.end, ');', true)
  }

  const guard = `${GUARD}();`
  for (const node of walk(program)) {
    switch (node.type) {
      case 'ForStatement':
      case 'ForInStatement':
      case 'ForOfStatement':
      case 'WhileStatement':
      case 'DoWhileStatement':
        if (node.body.type === 'BlockStatement') insert(node.body.start + 1, guard)
        else {
          insert(node.body.start, `{${guard}`)
          insert(node.body.end, '}', true)
        }
        break
      case 'FunctionDeclaration':
      case 'FunctionExpression':
      case 'ArrowFunctionExpression':
        if (node.body.type === 'BlockStatement') insert(node.body.start + 1, guard)
        else {
          insert(node.body.start, `(${GUARD}(), `)
          insert(node.body.end, ')', true)
        }
        break
    }
  }

  return { code: apply(js, edits), imports }
}

/**
 * Applies the edits from the end, so that each one's positions are still those of the original text.
 * The last applied at a place ends up leftmost: closings go there before openings,
 * openings outer first, closings inner first, and a replacement after what is inserted where it starts.
 */
function apply(text: string, edits: Edit[]): string {
  const rank = (edit: Edit, index: number) =>
    edit.start !== edit.end ? -Infinity : edit.close ? edits.length + index : -index
  const ordered = edits.map((edit, index) => ({ edit, rank: rank(edit, index) }))
  ordered.sort((a, b) => b.edit.start - a.edit.start || a.rank - b.rank)
  let code = text
  for (const { edit } of ordered)
    code = code.slice(0, edit.start) + edit.text + code.slice(edit.end)
  return code
}

/** The address of an imported module: a bare name from esm.sh, an address as is, nothing relative. */
function resolve(specifier: string): string | undefined {
  if (/^https?:\/\//.test(specifier)) return specifier
  if (/^[./]|^node:|^[a-z]+:/i.test(specifier)) return undefined
  return CDN + specifier
}

/** A syntax error, with the line it is on and a caret under the place. */
function syntaxError(error: unknown, source: string): string {
  const { message, loc } = error as { message?: string; loc?: { line: number; column: number } }
  const text = (message ?? String(error)).replace(/\s*\(\d+:\d+\)$/, '')
  if (!loc) return `SyntaxError: ${text}`
  const line = source.split('\n')[loc.line - 1] ?? ''
  const indent = line.length - line.trimStart().length
  return [
    `SyntaxError: ${text}, à la ligne ${loc.line} :`,
    `    ${line.trim()}`,
    `    ${' '.repeat(Math.max(0, loc.column - indent))}^`,
  ].join('\n')
}
