import * as v from 'valibot'
import { isMap, isNode, isScalar, parseDocument } from 'yaml'
import { coachNames } from './coaches.ts'

const text = (key: string) => v.string(`\`${key}\` is text: put it in quotes`)

/**
 * What a page may say of itself, as the frontmatter of an MDX page or the props of `<Meta>`.
 * The frontmatter is checked against it by `eslint/page-meta.js` and when the page is compiled.
 */
export const pageMeta = v.strictObject({
  /**
   * The page's title, shown in the browser tab and the breadcrumbs, and on a presentation's title slide.
   * A level without one, such as a course's home page, adds no breadcrumb and takes the title of the level around it.
   */
  title: v.optional(text('title')),
  /** Put before the title in the browser tab; inherited by the levels inside. */
  prefix: v.optional(text('prefix')),
  /** Inherited by the levels inside; French if no level sets it. */
  lang: v.optional(v.picklist(['fr', 'en'], '`lang` is fr or en')),
  /**
   * Who may draw on the decks inside that list none themselves, emails separated by commas or spaces;
   * inherited by the levels inside.
   * The server reads them from the source of the page or layout, so write them as a plain string.
   */
  teachers: v.optional(text('teachers')),
  /**
   * The coach of the remediations, inherited by the levels inside:
   * each page draws its own from its address if no level names one.
   */
  coach: v.optional(v.picklist(coachNames, `\`coach\` is one of ${coachNames.join(', ')}`)),
  /** Whether `Page` shows the table of contents; inherited by the levels inside, shown if no level sets it. */
  toc: v.optional(v.boolean('`toc` is true or false')),
  /**
   * When the page is published, such as `2026-11-24 07:00`:
   * before then, only readers who may see unreleased pages see it,
   * and its exercises don't count in students' progress.
   */
  release: v.optional(
    v.pipe(
      text('release'),
      v.check(
        (release) => !Number.isNaN(Date.parse(release)),
        '`release` is a date and time, such as 2026-11-24 07:00',
      ),
    ),
  ),
  /** Shown with the title on a presentation's title slide, like the next three. */
  subtitle: v.optional(text('subtitle')),
  author: v.optional(text('author')),
  institute: v.optional(text('institute')),
  date: v.optional(text('date')),
})

export type PageMeta = v.InferOutput<typeof pageMeta>

type Frontmatter = {
  /** Where the block ends in the source, after its closing `---` and the line break that follows. */
  end: number
  /** What it says, if it is valid. */
  meta: PageMeta | undefined
  /** Where it is not, in the source. */
  issues: { message: string; start: number; end: number }[]
}

const block = /^---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n|$)/

/** The YAML frontmatter that opens an MDX page, `---` lines around it, as satteri finds it. */
export function readFrontmatter(source: string): Frontmatter | undefined {
  const match = block.exec(source)
  if (!match) return undefined
  const yaml = match[1] ?? ''
  const offset = match[0].indexOf('\n') + 1
  const end = match[0].length
  const at = (message: string, range: number[] | null | undefined) => ({
    message,
    start: offset + (range?.[0] ?? 0),
    end: offset + (range?.[1] ?? yaml.length),
  })

  const document = parseDocument(yaml)
  if (document.errors.length > 0) {
    const issues = document.errors.map((error) =>
      at(
        error.message.replace(/ at line \d+, column \d+:?[\s\S]*/, '') +
          ' (a text with a colon goes in quotes, `title: "Séance 3: Dérivées"`)',
        error.pos,
      ),
    )
    return { end, meta: undefined, issues }
  }
  const contents = document.contents
  if (contents !== null && !isMap(contents)) {
    return { end, meta: undefined, issues: [at('The frontmatter is keys and values', null)] }
  }

  const result = v.safeParse(pageMeta, document.toJS() ?? {})
  if (result.success) return { end, meta: result.output, issues: [] }
  const keys = Object.keys(pageMeta.entries)
  const issues = result.issues.map((issue) => {
    const key = issue.path?.[0]?.key
    const pair = contents?.items.find((item) => isScalar(item.key) && item.key.value === key)
    if (typeof key !== 'string' || !keys.includes(key)) {
      const range = isScalar(pair?.key) ? pair.key.range : null
      return at(`Unknown key \`${String(key)}\`: a page takes ${keys.join(', ')}`, range)
    }
    const node = pair?.value
    return at(issue.message, isNode(node) ? node.range : null)
  })
  return { end, meta: undefined, issues }
}
