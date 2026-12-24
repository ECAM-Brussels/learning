import { parse } from 'acorn'

type Edit = { start: number; end: number; text: string }

/** A compiled page as the frame runs it: a function's body, and the modules it imports. */
export type FunctionBody = { body: string; imports: string[] }

/**
 * Turns a compiled page, an ES module, into the body of a function that the frame runs (`Frame.tsx`):
 * `import { a as b } from 'm'` becomes `const { a: b } = __import('m')`, at the top,
 * and each export a property of `__exports`, which the body returns.
 * The body is a block of its own, so that a page may name a constant as a global it is given, such as `expr`.
 */
export function toFunctionBody(code: string): FunctionBody {
  const program = parse(code, { ecmaVersion: 'latest', sourceType: 'module' })
  const edits: Edit[] = []
  const declarations: string[] = []
  const exported: string[] = []
  const imports: string[] = []

  for (const statement of program.body) {
    const remove = (text = '') => edits.push({ start: statement.start, end: statement.end, text })
    switch (statement.type) {
      case 'ImportDeclaration': {
        const module = String(statement.source.value)
        if (!imports.includes(module)) imports.push(module)
        const from = `__import(${JSON.stringify(module)})`
        const named: string[] = []
        for (const specifier of statement.specifiers) {
          const local = specifier.local.name
          if (specifier.type === 'ImportNamespaceSpecifier') {
            declarations.push(`const ${local} = ${from};`)
          } else if (specifier.type === 'ImportDefaultSpecifier') {
            declarations.push(`const ${local} = ${from}.default;`)
          } else {
            const imported =
              specifier.imported.type === 'Identifier'
                ? specifier.imported.name
                : String(specifier.imported.value)
            named.push(`${JSON.stringify(imported)}: ${local}`)
          }
        }
        if (named.length > 0) declarations.push(`const { ${named.join(', ')} } = ${from};`)
        remove()
        break
      }
      case 'ExportNamedDeclaration': {
        if (statement.source) throw new Error('A page exports nothing from another module.')
        if (statement.declaration) {
          const declaration = statement.declaration
          if (declaration.type === 'VariableDeclaration') {
            for (const declarator of declaration.declarations) {
              if (declarator.id.type !== 'Identifier')
                throw new Error('Export each constant by its own name.')
              exported.push(`${declarator.id.name}: ${declarator.id.name}`)
            }
          } else {
            exported.push(`${declaration.id.name}: ${declaration.id.name}`)
          }
          edits.push({ start: statement.start, end: declaration.start, text: '' })
        } else {
          for (const specifier of statement.specifiers) {
            const local = specifier.local.type === 'Identifier' ? specifier.local.name : ''
            const name =
              specifier.exported.type === 'Identifier'
                ? specifier.exported.name
                : String(specifier.exported.value)
            exported.push(`${JSON.stringify(name)}: ${local}`)
          }
          remove()
        }
        break
      }
      case 'ExportDefaultDeclaration': {
        const declaration = statement.declaration
        if (
          (declaration.type === 'FunctionDeclaration' || declaration.type === 'ClassDeclaration') &&
          declaration.id
        ) {
          edits.push({ start: statement.start, end: declaration.start, text: '' })
          exported.push(`default: ${declaration.id.name}`)
        } else {
          edits.push({
            start: statement.start,
            end: declaration.start,
            text: 'const __default = ',
          })
          exported.push('default: __default')
        }
        break
      }
      case 'ExportAllDeclaration':
        throw new Error('A page exports nothing from another module.')
    }
  }

  let body = code
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    body = body.slice(0, edit.start) + edit.text + body.slice(edit.end)
  }
  return {
    body: `"use strict";\n{\n${declarations.join('\n')}\n${body}\nreturn { ${exported.join(', ')} };\n}`,
    imports,
  }
}
