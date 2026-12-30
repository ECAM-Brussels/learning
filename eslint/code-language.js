// Steps that run JavaScript or TypeScript, or ask for a page in MDX, take the same props as the Python ones.
const otherLanguage = /^(JavaScript|TypeScript|Mdx)/
/** Functions whose first argument is Python: `expect`'s (`packages/repl/python/expect.ts`) and Pyodide's. */
const pythonFunctions = new Set([
  'plot',
  'runPython',
  'toBehaveLike',
  'toEqualThatOf',
  'toPass',
  'with',
])

const lineBreak = '\n'

/** Attribute of an opening element, by name. */
const findAttribute = (element, name) =>
  element.attributes.find((attr) => attr.type === 'JSXAttribute' && attr.name.name === name)

const readText = (node) => (node?.type === 'JSXExpressionContainer' ? node.expression : node)

const isString = (node) => node.type === 'Literal' && typeof node.value === 'string'

const isDedent = (node) =>
  node.type === 'TaggedTemplateExpression' &&
  node.tag.type === 'Identifier' &&
  node.tag.name === 'dedent'

/** The template's text, each interpolation being replaced by a character that isn't a space. */
const readTemplate = (template) => template.quasis.map((quasi) => quasi.value.cooked).join('\0')

/** Whether `dedent` gives back the same text, once it is indented between two lines of its own. */
const survivesDedent = (text) => {
  const lines = text.split(lineBreak)
  return (
    !text.includes('\r') &&
    lines[0].trim() !== '' &&
    lines.at(-1).trim() !== '' &&
    lines.every((line) => line === '' || line.trim() !== '') &&
    lines.some((line) => /^\S/.test(line))
  )
}

/**
 * VS Code highlights the code of a template that a comment naming its language precedes
 * (the extension `bierner.comment-tagged-templates`).
 *
 * @type {import('eslint').Rule.RuleModule}
 */
export default {
  meta: {
    type: 'problem',
    fixable: 'code',
    docs: { description: 'Require a comment naming the language before code in a template' },
    messages: {
      python: 'Write this Python as /* python */ `…`, so that VS Code highlights it.',
      lines:
        "Write this Python as dedent /* python */ `…` (`dedent` from 'es-toolkit/string'), on lines of its own, so that VS Code highlights it.",
      language:
        'Name the language of this code, as in dedent /* python */ `…`, so that VS Code highlights it.',
    },
  },
  create(context) {
    const { sourceCode } = context
    /** Strings and templates that hold Python. */
    const python = new Set()
    const dedents = []
    // Tests pass their components and functions short made-up strings, and JavaScript's `expect` has the methods of Python's.
    const onlyDedents = /\.test\.tsx?$|[\\/]javascript[\\/]/.test(context.filename)
    const inOtherLanguage = (node) =>
      sourceCode
        .getAncestors(node)
        .some(
          (ancestor) =>
            ancestor.type === 'JSXOpeningElement' && otherLanguage.test(ancestor.name.name),
        )

    const importDedent = (fixer) => {
      const imports = sourceCode.ast.body.filter((node) => node.type === 'ImportDeclaration')
      const binds = (node) => node.specifiers.some((specifier) => specifier.local.name === 'dedent')
      if (imports.some(binds)) return []
      const line = "import { dedent } from 'es-toolkit/string'"
      // With the other packages, before the files of the project.
      const last = imports.findLast((node) => !node.source.value.startsWith('.'))
      return [
        last
          ? fixer.insertTextAfter(last, `\n${line}`)
          : fixer.insertTextBefore(sourceCode.ast.body[0], `${line}\n`),
      ]
    }

    /** The value of a constant of this file. */
    const findConstant = (identifier) => {
      let scope = sourceCode.getScope(identifier)
      while (scope && !scope.set.has(identifier.name)) scope = scope.upper
      const definition = scope?.set.get(identifier.name).defs[0]
      const declared = definition?.type === 'Variable' && definition.parent.kind === 'const'
      return declared && definition.node.id.type === 'Identifier' ? definition.node.init : null
    }

    /** Finds the strings an expression is made of: `expressions` lets those of a single line be plain strings. */
    const collect = (node, expressions = false) => {
      const visit = (child) => collect(child, expressions)
      switch (node?.type) {
        case 'Literal':
          if (isString(node) && node.value.trim() !== '') {
            if (!expressions || node.value.includes(lineBreak)) python.add(node)
          }
          break
        case 'TemplateLiteral':
          node.expressions.forEach((expression) => collect(expression, true))
          // A template may only put together code written elsewhere.
          if (node.quasis.every((quasi) => quasi.value.cooked.trim() === '')) break
          if (!expressions || readTemplate(node).includes(lineBreak)) python.add(node)
          break
        case 'TaggedTemplateExpression':
          if (!isDedent(node)) break
          node.quasi.expressions.forEach((expression) => collect(expression, true))
          python.add(node)
          break
        case 'Identifier':
          visit(findConstant(node))
          break
        case 'ConditionalExpression':
          visit(node.consequent)
          visit(node.alternate)
          break
        case 'LogicalExpression':
        case 'BinaryExpression':
          visit(node.left)
          visit(node.right)
          break
        case 'TSAsExpression':
        case 'TSSatisfiesExpression':
          visit(node.expression)
          break
        case 'CallExpression':
          // `[a, b].join('\n')`
          if (
            node.callee.type === 'MemberExpression' &&
            node.callee.property.name === 'join' &&
            node.callee.object.type === 'ArrayExpression'
          ) {
            node.callee.object.elements.forEach(visit)
          }
          break
      }
    }

    const getComment = (template) => {
      const before = sourceCode.getTokenBefore(template, { includeComments: true })
      if (before?.type === 'Block') return before
      // MDX's parser keeps no comment among the tokens of a page's JSX: the comment is read from its text.
      const text = sourceCode.text.slice(0, template.range[0])
      const match = /\/\*([^*]*)\*\/\s*$/.exec(text)
      return match ? { value: match[1], range: [match.index, match.index + match[0].length] } : null
    }
    const isNamed = (template, language) => {
      const comment = getComment(template)
      return (
        comment !== null &&
        (language ? comment.value === ` ${language} ` : /^ \w+ $/.test(comment.value))
      )
    }

    /** Replaces a string or a template, with the comment before it, and the braces an attribute needs. */
    const replace = (fixer, node, text) => {
      const comment = node.type === 'TemplateLiteral' ? getComment(node) : null
      const start = comment ? comment.range[0] : node.range[0]
      const code = node.parent.type === 'JSXAttribute' ? `{${text}}` : text
      return fixer.replaceTextRange([start, node.range[1]], code)
    }

    /** The source of a string's text, as a template would hold it. */
    const getTemplateSource = (node) =>
      node.type === 'TemplateLiteral'
        ? sourceCode.getText(node).slice(1, -1)
        : node.value.replace(/\\|`|\$\{/g, '\\$&')

    const checkPython = (node) => {
      if (isDedent(node)) {
        if (isNamed(node.quasi, 'python')) return
        context.report({
          node,
          messageId: 'lines',
          fix: (fixer) =>
            fixer.replaceTextRange([node.tag.range[1], node.quasi.range[0]], ' /* python */ '),
        })
        return
      }
      const text = node.type === 'TemplateLiteral' ? readTemplate(node) : node.value
      if (!text.includes(lineBreak)) {
        if (node.type === 'TemplateLiteral' && isNamed(node, 'python')) return
        context.report({
          node,
          messageId: 'python',
          fix: (fixer) => replace(fixer, node, `/* python */ \`${getTemplateSource(node)}\``),
        })
        return
      }
      // An interpolation that holds line breaks or a template of its own would be indented too.
      const simple =
        node.type !== 'TemplateLiteral' ||
        node.expressions.every((expression) => !/[\n`\\]/.test(sourceCode.getText(expression)))
      context.report({
        node,
        messageId: 'lines',
        fix:
          simple && survivesDedent(text)
            ? (fixer) => {
                const [indent] = /^\s*/.exec(sourceCode.lines[node.loc.start.line - 1])
                const lines = getTemplateSource(node)
                  .replace(/\\[\s\S]/g, (escape) => (escape === '\\n' ? lineBreak : escape))
                  .split(lineBreak)
                  .map((line) => (line === '' ? '' : `${indent}  ${line}`))
                  .join(lineBreak)
                return [
                  replace(fixer, node, `dedent /* python */ \`\n${lines}\n${indent}\``),
                  ...importDedent(fixer),
                ]
              }
            : null,
      })
    }

    return {
      JSXOpeningElement(node) {
        const name = node.name.type === 'JSXIdentifier' ? node.name.name : ''
        if (name === 'Highlight' || name === 'Code') {
          const lang = readText(findAttribute(node, 'lang')?.value)
          if (lang?.value !== 'python') return
          collect(readText(findAttribute(node, name === 'Code' ? 'run' : 'code')?.value))
          return
        }
        if (otherLanguage.test(name)) return
        collect(readText(findAttribute(node, 'initialCode')?.value))
        const solution = readText(findAttribute(node, 'solution')?.value)
        if (solution?.type !== 'ObjectExpression') return
        collect(solution.properties.find((property) => property.key?.name === 'code')?.value)
      },
      // The deprecated `{ desc, test, check }` tests.
      'JSXAttribute[name.name="tests"] Property[key.name="test"]': (node) => {
        if (!inOtherLanguage(node)) collect(node.value, true)
      },
      CallExpression(node) {
        const { callee } = node
        if (callee.type !== 'MemberExpression' || !pythonFunctions.has(callee.property.name)) return
        if (!inOtherLanguage(node)) collect(node.arguments[0], true)
      },
      TaggedTemplateExpression(node) {
        if (isDedent(node)) dedents.push(node)
      },
      'Program:exit'() {
        if (!onlyDedents) python.forEach(checkPython)
        for (const node of dedents) {
          if ((onlyDedents || !python.has(node)) && !isNamed(node.quasi)) {
            context.report({ node, messageId: 'language' })
          }
        }
      },
    }
  },
}
