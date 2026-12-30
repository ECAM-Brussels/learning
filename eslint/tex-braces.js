/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    fixable: 'code',
    docs: { description: 'Require `tex` instead of `$…$` for MDX math that contains curly braces' },
    messages: {
      braces:
        'Write this formula as {{suggestion}}: the MDX language server reads the braces in $…$ as expressions.',
    },
  },
  create(context) {
    const { sourceCode } = context

    // A fix that adds the import, when the page doesn't import `tex` yet. Every report inserts it
    // at the same place, so ESLint applies one per pass and the next pass sees the import.
    const importTex = (fixer) => {
      const imports = sourceCode.ast.body.filter((node) => node.type === 'ImportDeclaration')
      const binds = (node) => node.specifiers.some((specifier) => specifier.local.name === 'tex')
      if (imports.some(binds)) return []
      const core = imports.find(
        (node) =>
          node.source.value === '@learning/core' &&
          node.specifiers.length > 0 &&
          node.specifiers.every((specifier) => specifier.type === 'ImportSpecifier'),
      )
      if (core) return [fixer.insertTextAfter(core.specifiers.at(-1), ', tex')]
      const line = "import { tex } from '@learning/core'\n"
      if (imports.length) return [fixer.insertTextAfter(imports.at(-1), `\n${line.trimEnd()}`)]
      // Below the frontmatter, which must stay the page's first lines to be read as such.
      const frontmatter = /^---\r?\n[\s\S]*?\r?\n---\r?\n/.exec(sourceCode.text)?.[0].length ?? 0
      return [
        frontmatter
          ? fixer.insertTextAfterRange([0, frontmatter], `\n${line}`)
          : fixer.insertTextBeforeRange([0, 0], `${line}\n`),
      ]
    }

    const check = (node, display) => {
      const text = sourceCode.getText(node)
      const fence = display ? /^\$\$+/.exec(text)[0] : /^\$+/.exec(text)[0]
      const body = text.slice(fence.length, text.length - fence.length)
      if (!/[{}]/.test(body)) return
      const latex = body.trim()
      const tag = display ? 'tex.display' : 'tex'
      const suggestion = `{${tag}\`…\`}`
      // String.raw keeps every backslash, so a backtick or `${` can't be escaped in the template.
      // In a blockquote, the lines of a display formula start with `>`, which the fix would keep.
      const column = node.loc.start.column
      const quoted = body
        .split('\n')
        .slice(1)
        .some((line) => line.slice(0, column).trim() !== '')
      const fixable = !/`|\$\{/.test(latex) && !latex.endsWith('\\') && !quoted
      context.report({
        node,
        messageId: 'braces',
        data: { suggestion },
        fix: fixable
          ? (fixer) => [fixer.replaceText(node, `{${tag}\`${latex}\`}`), ...importTex(fixer)]
          : null,
      })
    }

    return {
      MDInlineMath: (node) => check(node, false),
      MDMath: (node) => check(node, true),
    }
  },
}
