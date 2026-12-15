import { closestAddress, internalAddress, pageAddresses } from './routes.js'

const NAVIGATION = new Set(['navigate', 'redirect', 'reload'])

/** The text of a string literal, or of a template literal whose start holds the address. */
function readAddress(node) {
  if (node?.type === 'Literal' && typeof node.value === 'string') return node.value
  if (node?.type === 'TemplateLiteral') return node.quasis[0].value.cooked
  if (node?.type === 'JSXExpressionContainer') return readAddress(node.expression)
  return null
}

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Require `paths` for addresses of the site, in links and navigation' },
    messages: {
      hardcoded:
        'Write {{address}} with `paths` from the router, such as `paths.MN1M.exam`: the compiler then checks it.{{hint}}',
    },
  },
  create(context) {
    let addresses
    const check = (node) => {
      const text = readAddress(node)
      if (text === null) return
      const address = internalAddress(text)
      if (address === null) return
      addresses ??= pageAddresses()
      const closest = addresses.has(address) ? null : closestAddress(address, addresses)
      context.report({
        node,
        messageId: 'hardcoded',
        data: {
          address: text,
          hint: addresses.has(address)
            ? ''
            : ` ${text} is not a page` + (closest ? ` (did you mean ${closest}?)` : '') + '.',
        },
      })
    }
    return {
      JSXAttribute(node) {
        if (node.name.type === 'JSXIdentifier' && node.name.name === 'href') check(node.value)
      },
      CallExpression(node) {
        const { callee } = node
        const name =
          callee.type === 'Identifier'
            ? callee.name
            : callee.type === 'MemberExpression' && callee.property.type === 'Identifier'
              ? callee.property.name
              : null
        if (name && NAVIGATION.has(name)) check(node.arguments[0])
      },
    }
  },
}
