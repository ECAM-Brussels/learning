import { pageLang } from './routes.js'

/**
 * The words for people that French text on the site names most, and their inclusive ending.
 * Words that also name a thing or a set phrase, such as `lecteur` (a player) or `nom d'utilisateur`, are left out.
 */
const endings = { étudiant: 'e', enseignant: 'e', professeur: 'e', administrateur: 'rice' }

// Followed by a middle dot, the word is inclusive already; by `@`, it is an address.
const pattern = new RegExp(
  `(?<![\\p{L}\\p{N}_@#./-])(${Object.keys(endings).join('|')})(s?)(?![\\p{L}\\p{N}_·@])`,
  'giu',
)

/** The feminine beside the masculine, as in `une enseignante ou un enseignant`, is inclusive too. */
const feminine = {
  étudiant: /étudiantes?/i,
  enseignant: /enseignantes?/i,
  professeur: /professeures?/i,
  administrateur: /administratrices?/i,
}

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
      for (const match of text.matchAll(pattern)) {
        const [found, word, plural] = match
        const key = word.toLowerCase()
        if (feminine[key].test(text)) continue
        const start = node.range[0] + match.index
        context.report({
          loc: {
            start: context.sourceCode.getLocFromIndex(start),
            end: context.sourceCode.getLocFromIndex(start + found.length),
          },
          messageId: 'masculine',
          data: { found, inclusive: `${word}·${endings[key]}${plural}` },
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
