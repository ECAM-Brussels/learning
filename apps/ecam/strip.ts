import { parseSync } from 'vite'

type Node = {
  type?: string
  start: number
  end: number
  name?: { name?: unknown }
  callee?: { type?: string; name?: string }
  key?: { type?: string; name?: string }
  value?: Node
  arguments?: Node[]
  properties?: Node[]
}

/** What makes a step, `$…` in the code of `.step` files. */
const stepMakers = new Set(['createStep', '$createStep', 'createDerivedStep', '$createDerivedStep'])

/**
 * The ranges to blank out in the browser's build, and what to write at their start:
 * the `solution={…}` attributes of a module's JSX,
 * the value of `examples` and `accept` in a call to `feedback`, and a step's own `examples`, which only its tests read.
 */
function findStripped(node: unknown, inFeedback = false, found: [number, number, string][] = []) {
  if (Array.isArray(node)) for (const child of node) findStripped(child, inFeedback, found)
  else if (node && typeof node === 'object') {
    const n = node as Node
    if (n.type === 'JSXAttribute' && n.name?.name === 'solution') {
      found.push([n.start, n.end, ''])
      return found
    }
    if (
      inFeedback &&
      n.type === 'Property' &&
      (n.key?.name === 'examples' || n.key?.name === 'accept') &&
      n.value
    ) {
      found.push([n.value.start, n.value.end, '[]'])
      return found
    }
    if (n.type === 'CallExpression' && n.callee?.name && stepMakers.has(n.callee.name))
      for (const { properties = [] } of n.arguments ?? [])
        for (const property of properties)
          if (property.key?.name === 'examples' && property.value)
            found.push([property.value.start, property.value.end, '{}'])
    // `$feedback`, as the code of `.step` files imports it.
    const entering =
      n.type === 'CallExpression' &&
      n.callee?.type === 'Identifier' &&
      (n.callee.name === 'feedback' || n.callee.name === '$feedback')
    for (const child of Object.values(node)) findStripped(child, inFeedback || entering, found)
  }
  return found
}

/**
 * A module as the browser gets it: steps' model answers (`solution`), which students could read,
 * and the examples of a feedback, right or wrong, which only its tests read, are blanked out,
 * their line breaks kept, so that the rest keeps its place and needs no source map.
 * What they refer to stays: a model answer and examples are written in place.
 * `null` when there is nothing to strip.
 */
export function stripForBrowser(code: string, id: string) {
  const { program, errors } = parseSync(id, code)
  if (errors.length > 0) return null
  let stripped = code
  for (const [start, end, replacement] of findStripped(program)) {
    const blank = code.slice(start + replacement.length, end).replace(/[^\n]/g, ' ')
    stripped = stripped.slice(0, start) + replacement + blank + stripped.slice(end)
  }
  return stripped === code ? null : stripped
}
