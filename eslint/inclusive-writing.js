import { findMasculine } from '../packages/playground/src/prose.js'
import { pageLang } from './routes.js'

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'suggestion',
    docs: { description: 'Require inclusive writing for the people that French text names' },
    messages: {
      masculine:
        'Write “{{inclusive}}” rather than “{{found}}”, and make the words that agree with it inclusive too.',
    },
  },
  create(context) {
    if (pageLang(context.filename) !== 'fr') return {}
    const check = (node) => {
      const text = context.sourceCode.getText(node)
      for (const { index, found, inclusive } of findMasculine(text)) {
        const start = node.range[0] + index
        context.report({
          loc: {
            start: context.sourceCode.getLocFromIndex(start),
            end: context.sourceCode.getLocFromIndex(start + found.length),
          },
          messageId: 'masculine',
          data: { found, inclusive },
        })
      }
    }
    return {
      JSXText: check,
      MDText: check,
      TemplateElement: check,
      Literal: (node) => {
        if (typeof node.value === 'string') check(node)
      },
    }
  },
}
