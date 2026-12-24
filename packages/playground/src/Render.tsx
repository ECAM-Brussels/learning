import { Deck, Formula, Highlight, Latex, Steps } from '@learning/components'
import { intrinsic, useMDXComponents } from '@learning/mdx'
import { isDisplayedTex } from '@learning/mdx/katex'
import type { JSX } from '@solidjs/web'
import type { Component } from 'solid-js'
import { allowed, findDeckPart, isAllowed, isDeckPart } from './components'
import { readLiteral, TexLiteral, type Literal } from './literal'
import type { Attribute, Node } from './tree'

type AnyComponent = Component<Record<string, unknown>>

/** The tags Markdown and the directives write. */
const TAGS = new Set([
  ...['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'a', 'strong', 'em', 'del', 's', 'code', 'pre'],
  ...['blockquote', 'ul', 'ol', 'li', 'hr', 'br', 'img', 'input', 'sup', 'sub', 'span', 'div'],
  ...['table', 'thead', 'tbody', 'tr', 'th', 'td', 'section', 'dl', 'dt', 'dd', 'kbd'],
])

/** Their attributes that show something: none that runs code, or sets a style. */
const ATTRIBUTES = new Set([
  ...['class', 'href', 'src', 'alt', 'title', 'id', 'start', 'type', 'checked', 'disabled'],
  ...['align', 'colspan', 'rowspan', 'data-type', 'data-label', 'aria-describedby', 'aria-label'],
  ...['data-footnotes', 'data-footnote-ref', 'data-footnote-backref'],
])

/** A link or an image's address, unless it would run code (`javascript:`): an address of the site, the web or an email. */
function safeAddress(address: unknown) {
  if (typeof address !== 'string') return undefined
  try {
    const { protocol } = new URL(address, 'https://site.invalid/')
    return ['http:', 'https:', 'mailto:'].includes(protocol) ? address : undefined
  } catch {
    return undefined
  }
}

function readProperties(properties: Record<string, unknown>) {
  const read: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(properties)) {
    if (!ATTRIBUTES.has(name)) continue
    if (name === 'href' || name === 'src') {
      const address = safeAddress(value)
      if (address !== undefined) read[name] = address
    } else if (['string', 'number', 'boolean'].includes(typeof value)) {
      read[name] = value
    }
  }
  return read
}

/** A value read from the page as a prop: a formula becomes the component `tex` gives. */
function toProp(value: Literal): unknown {
  if (value instanceof TexLiteral) {
    return (
      <Latex value={value.latex} displayMode={isDisplayedTex(value.latex, value.displayMode)} />
    )
  }
  if (Array.isArray(value)) return value.map(toProp)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, toProp(item)]))
  }
  return value
}

/**
 * A component's props from its attributes, each read where the component reads it, as a compiled page's are:
 * a formula's JSX is made anew at each read.
 * An attribute that isn't a value written as it is, or that the page may not give, is left out.
 */
function readAttributes(attributes: Attribute[], leaveOut: readonly string[] = []) {
  const props = {}
  for (const attribute of attributes) {
    const { name } = attribute
    if (name === undefined || leaveOut.includes(name) || /^on[A-Z]|^ref$/.test(name)) continue
    let value: Literal
    if (attribute.text !== undefined) value = attribute.text
    else {
      const read = readLiteral(attribute.expression ?? '')
      if ('error' in read) continue
      value = read.value
    }
    Object.defineProperty(props, name, { enumerable: true, get: () => toProp(value) })
  }
  return props as Record<string, unknown>
}

const isBlank = (node: Node) => node.type === 'text' && node.value.trim() === ''

/** What the pipeline turns code blocks into: highlighted code, which doesn't run here. */
const Shown = (props: { lang?: string; children?: string; code?: string }) => (
  <Highlight lang={props.lang} code={props.children ?? props.code ?? ''} />
)

/** A component that the pipeline made of what the page writes: a formula, code, steps or a deck. */
function findMadeComponent(name: string, components: ReturnType<typeof useMDXComponents>) {
  if (name.startsWith('Deck.')) return findDeckPart(name)
  const made: Record<string, unknown> = {
    Formula: components.Formula ?? Formula,
    Highlight: components.Highlight ?? Highlight,
    Code: Shown,
    Playground: (props: { code: string }) => <Highlight lang="jsx" code={props.code} />,
    Steps: components.Steps ?? Steps,
    Deck: components.Deck ?? Deck,
  }
  return made[name] as AnyComponent | undefined
}

const Refused = (props: { name: string }) => (
  <p class="my-2 rounded-sm bg-red-50 px-2 py-1 text-sm text-red-800">
    {`<${props.name}>`} ne s'affiche pas dans le bac à sable.
  </p>
)

/**
 * Builds what a page's tree describes, with the components the playground allows and nothing else:
 * nothing written in the page runs, since nothing is evaluated.
 */
export function createRenderer() {
  const components = useMDXComponents({})

  const renderNodes = (nodes: readonly Node[], skipBlank = false): JSX.Element =>
    (skipBlank ? nodes.filter((node) => !isBlank(node)) : nodes).map(renderNode)

  function renderNode(node: Node): JSX.Element {
    switch (node.type) {
      case 'text':
        return node.value
      case 'expression':
      case 'esm':
        return null
      case 'element': {
        if (!TAGS.has(node.tag)) return null
        const Tag = (components[node.tag as 'div'] ??
          intrinsic({ [node.tag]: node.tag })[node.tag]) as AnyComponent
        const properties = readProperties(node.properties)
        if (node.tag === 'input' || node.tag === 'img' || node.tag === 'hr' || node.tag === 'br')
          return <Tag {...properties} />
        return <Tag {...properties}>{renderNodes(node.children)}</Tag>
      }
      case 'component': {
        if (node.written && !isDeckPart(node.name)) {
          if (!isAllowed(node.name)) return <Refused name={node.name} />
          const entry = allowed[node.name]!
          const Allowed = entry.component
          const props = readAttributes(node.attributes)
          if (!entry.children || node.children.length === 0) return <Allowed {...props} />
          return <Allowed {...props}>{renderNodes(node.children, true)}</Allowed>
        }
        const Made = findMadeComponent(node.name, components)
        if (!Made) return <Refused name={node.name} />
        // Drawing on a deck saves strokes on the server.
        const props = readAttributes(node.attributes, ['teachers'])
        if (node.children.length === 0) return <Made {...props} />
        return <Made {...props}>{renderNodes(node.children, true)}</Made>
      }
    }
  }

  return renderNode
}
