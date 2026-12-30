import { checkPage } from './check'
import type { Attribute, Issue, Node, Parsed } from './tree'

/** A box a directive writes, `:::definition[Discriminant]`: its type, its title, and the text it holds. */
export type WrittenBox = { type: string; title: string; text: string }

/** A component the page writes itself, `<Factor id="f" expr="x^2 - 9" />`: its attributes as written, and its text. */
export type WrittenComponent = {
  name: string
  /** Each attribute's text, `"x^2 - 9"` for `expr="x^2 - 9"`, or its code between braces, `true` for `{true}`. */
  attributes: Record<string, string | undefined>
  text: string
}

/**
 * A page that a reader wrote, as the site's pipeline reads it, for the checks of an exercise (`MdxCode`):
 * what it shows, read from its tree, and what is wrong in it.
 */
export type WrittenPage = {
  /** The page as it was written. */
  source: string
  /** Its errors, such as a box never closed or a space before `?`, and its warnings. */
  issues: readonly Issue[]
  /** Its headings of a level, `1` for `#`, as text. */
  headings: (level: 1 | 2 | 3) => string[]
  /** Its boxes of a type, `'definition'`, or all of them. */
  boxes: (type?: string) => WrittenBox[]
  /** The components of a name that it writes, `'Factor'`, and the exercises it writes in `step` and `exercise` blocks. */
  components: (name: string) => WrittenComponent[]
  /** The text of its prose, without its formulas, which `source` holds. */
  text: string
  /** Its code blocks of a language, as ```` ```step Sine ```` writes `step`: what follows the language on the opening line, and the code. */
  fences: (lang: string) => WrittenFence[]
}

/** A code block of the page: what follows its language on the opening line, such as a step's name, and its code. */
export type WrittenFence = { info: string; code: string }

/** The code blocks of a page that open at the start of a line with three backticks or more, each closed by as many. */
function listFences(source: string): (WrittenFence & { lang: string })[] {
  const fences: (WrittenFence & { lang: string })[] = []
  const lines = source.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const open = /^(`{3,})(\S*)\s*(.*)$/.exec(lines[i]!)
    if (!open) continue
    const end = lines.findIndex((line, j) => j > i && line.trim() === open[1])
    const close = end === -1 ? lines.length : end
    fences.push({
      lang: open[2]!,
      info: open[3]!.trim(),
      code: lines.slice(i + 1, close).join('\n'),
    })
    i = close
  }
  return fences
}

const joinText = (nodes: readonly Node[]): string =>
  nodes
    .map((node) =>
      node.type === 'text' ? node.value : 'children' in node ? joinText(node.children) : '',
    )
    .join('')

/** The text of nodes, its spaces collapsed: a formula leaves none behind, as it isn't text (read it in `source`). */
const readText = (nodes: readonly Node[]) => joinText(nodes).replaceAll(/\s+/g, ' ').trim()

function readAttributes(attributes: readonly Attribute[]) {
  return Object.fromEntries(
    attributes.flatMap((attribute) =>
      attribute.name ? [[attribute.name, attribute.text ?? attribute.expression]] : [],
    ),
  )
}

function* walk(nodes: readonly Node[]): Generator<Node> {
  for (const node of nodes) {
    yield node
    if ('children' in node) yield* walk(node.children)
  }
}

/**
 * The page of `source` as the server read it (`compilePage`): nothing of it runs.
 * Its issues are those its preview shows, an import the frame lacks or an id used twice included.
 */
export function readWrittenPage(source: string, parsed: Parsed): WrittenPage {
  const nodes = parsed.nodes ?? []
  const all = [...walk(nodes)]
  return {
    source,
    issues: [...parsed.issues, ...checkPage(nodes)],
    headings: (level) =>
      all.flatMap((node) =>
        node.type === 'element' && node.tag === `h${level}` ? [readText(node.children)] : [],
      ),
    boxes: (type) =>
      all.flatMap((node) => {
        if (node.type !== 'element') return []
        const { 'data-type': kind, 'data-label': title } = node.properties
        if (typeof kind !== 'string') return []
        const box = {
          type: kind,
          title: typeof title === 'string' ? title : '',
          text: readText(node.children),
        }
        return type === undefined || box.type === type ? [box] : []
      }),
    components: (name) =>
      all.flatMap((node) =>
        node.type === 'component' && node.name === name
          ? [{ name, attributes: readAttributes(node.attributes), text: readText(node.children) }]
          : [],
      ),
    text: readText(nodes),
    fences: (lang) =>
      listFences(source).flatMap((fence) =>
        fence.lang === lang ? [{ info: fence.info, code: fence.code }] : [],
      ),
  }
}
