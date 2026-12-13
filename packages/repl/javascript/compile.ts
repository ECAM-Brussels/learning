import { parse as parseJs, type AnyNode, type Program } from 'acorn'
import { transform } from 'sucrase'

export type Lang = 'javascript' | 'typescript' | 'jsx' | 'tsx'

/** The framework a component is written for, which compiles its JSX and puts it on the page. */
export type Framework = 'solid' | 'react'

/** Solid's JSX compiler, loaded with Babel when a Solid run needs it: JavaScript with JSX in, without out. */
export type SolidCompiler = (js: string) => string

export type CompileOptions = {
  framework?: Framework | undefined
  /** The component put on the page once the code has run, `App` by default. */
  root?: string | undefined
  /** Required for Solid. */
  solid?: SolidCompiler | undefined
}

/** Code ready for the frame, with the modules it imports, or the syntax error that prevents it. */
export type Compiled = { code: string; imports: string[] } | { error: string }

/** The names the compiled code expects from the frame, as parameters of the function it becomes. */
export const GUARD = '__learning_guard'
export const MODULES = '__learning_modules'
export const ROOT = '__learning_root'
export const FAIL = '__learning_fail'
/** The module `./api` becomes, which the frame gives as the exercise's server. */
export const API_MODULE = 'learning:api'
const RESULT = '__learning_result'

/** Where a bare module name, such as `lodash`, is loaded from. */
const CDN = 'https://esm.sh/'

const hasTypes = (lang: Lang) => lang === 'typescript' || lang === 'tsx'

/**
 * The code as JavaScript, line for line, so that errors keep their lines:
 * TypeScript loses its types, and a framework's JSX becomes calls, React's with sucrase, Solid's with its own compiler.
 * Imports used only as values are kept, unlike `tsc`, so that `code.toImport` still sees them.
 */
export function transpile(
  source: string,
  lang: Lang = 'javascript',
  options: CompileOptions = {},
): string {
  const { framework } = options
  if (!hasTypes(lang) && !framework) return source
  const common = { disableESTransforms: true, keepUnusedImports: true }
  const types = hasTypes(lang) ? (['typescript'] as const) : []
  if (framework === 'react') {
    return transform(source, {
      ...common,
      transforms: [...types, 'jsx'],
      jsxRuntime: 'automatic',
      production: false,
      filePath: 'App.jsx',
    }).code
  }
  if (framework === 'solid') {
    if (!options.solid) throw new Error('Solid code needs its compiler')
    const js = transform(source, {
      ...common,
      transforms: [...types, 'jsx'],
      jsxRuntime: 'preserve',
    })
    return options.solid(js.code)
  }
  return transform(source, { ...common, transforms: [...types] }).code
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
export function compile(
  source: string,
  lang: Lang = 'javascript',
  options: CompileOptions = {},
): Compiled {
  let program: Program
  let js: string
  try {
    js = transpile(source, lang, options)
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

  const { framework } = options
  for (const node of program.body) {
    if (node.type === 'ImportDeclaration') {
      const url = resolve(String(node.source.value), framework !== undefined)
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
  const returnsLast =
    last?.type === 'ExpressionStatement' && !('directive' in last && last.directive)
  // After the code, on a line of its own: it must not move the student's lines.
  let tail = ''
  if (framework) {
    const module = (specifier: string) => {
      imports.push(resolve(specifier, true)!)
      return `${MODULES}[${imports.length - 1}]`
    }
    if (returnsLast) {
      insert(last.start, `const ${RESULT} = (`)
      insert(last.expression.end, ');', true)
    }
    const mounted = mount(program, framework, options.root ?? 'App', module)
    tail = `\n;${mounted}${returnsLast ? `return ${RESULT};` : ''}`
  } else if (returnsLast) {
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

  return { code: apply(js, edits) + tail, imports }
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

/**
 * The code that puts the root component on the page, after the student's code:
 * none if the code mounts something itself, with `render` or `createRoot`, and defines no root.
 * React's first render is flushed, and its errors reported, so that the run ends with the page built.
 */
function mount(
  program: Program,
  framework: Framework,
  root: string,
  module: (specifier: string) => string,
): string {
  const mountsItself = [...walk(program)].some(
    (node) =>
      node.type === 'CallExpression' &&
      ((node.callee.type === 'Identifier' && ['render', 'createRoot'].includes(node.callee.name)) ||
        (node.callee.type === 'MemberExpression' &&
          node.callee.property.type === 'Identifier' &&
          ['render', 'createRoot'].includes(node.callee.property.name))),
  )
  const missing = mountsItself
    ? ''
    : `throw new ReferenceError(${JSON.stringify(`${root} n'est pas défini : définissez le composant ${root}, que la page affiche`)});`
  const component = `typeof ${root} === 'undefined'`
  const render =
    framework === 'solid'
      ? `${module('@solidjs/web')}.render(() => ${module('solid-js')}.createComponent(${root}, {}), ${ROOT}(), undefined, { onError: ${FAIL} });`
      : `{ const root = ${module('react-dom/client')}.createRoot(${ROOT}(), { onUncaughtError: ${FAIL} });` +
        ` ${module('react-dom')}.flushSync(() => root.render(${module('react')}.createElement(${root}))); }`
  return `if (${component}) { ${missing} } else { ${render} }`
}

/**
 * The address of an imported module: a bare name from esm.sh, an address as is,
 * the exercise's server for `./api`, and nothing else relative.
 * A framework's run loads development builds, which explain mistakes in the console.
 */
function resolve(specifier: string, development = false): string | undefined {
  if (specifier === './api') return API_MODULE
  if (/^https?:\/\//.test(specifier)) return specifier
  if (/^[./]|^node:|^[a-z]+:/i.test(specifier)) return undefined
  return `${CDN}${specifier}${development ? '?dev' : ''}`
}

/** A syntax error, with the line it is on and a caret under the place. */
function syntaxError(error: unknown, source: string): string {
  const { message, loc } = error as { message?: string; loc?: { line: number; column: number } }
  const text = (message ?? String(error)).replace(/\(\d+:\d+\)$/, '').trimEnd()
  if (!loc) return `SyntaxError: ${text}`
  const line = source.split('\n')[loc.line - 1] ?? ''
  const indent = line.length - line.trimStart().length
  return [
    `SyntaxError: ${text}, à la ligne ${loc.line} :`,
    `    ${line.trim()}`,
    `    ${' '.repeat(Math.max(0, loc.column - indent))}^`,
  ].join('\n')
}
