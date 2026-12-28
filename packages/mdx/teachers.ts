// Kept apart from deck.ts, which needs satteri: the server reads decks' teachers with these.
import { deckBrackets } from './directives.ts'
import { findFencedBlocks } from './fence.ts'
import { readFrontmatter } from './frontmatter.ts'

/** Splits a list of emails, such as a deck's `teachers`, written with commas or spaces. */
export const emails = (list: string) =>
  list
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((email) => email.toLowerCase())

/** A page's source without its fenced code blocks, whose examples are not decks. */
function withoutCode(source: string) {
  let text = ''
  let from = 0
  for (const { start, end } of findFencedBlocks(source)) {
    text += source.slice(from, start)
    from = end
  }
  return text + source.slice(from)
}

/** The attributes of each `<Name …>` tag, not of `<Name.Part>` nor `<NameElse>`. */
const tags = (source: string, name: string) =>
  [...source.matchAll(new RegExp(`<${name}(?=[\\s/>])((?:[^>{]|\\{[^}]*\\})*)>`, 'g'))].map(
    ([, attributes]) =>
      (attribute: string) =>
        new RegExp(`\\b${attribute}="([^"]*)"`).exec(attributes!)?.[1],
  )

/**
 * The decks of a page, by id (`''` without one), with the teachers each lists:
 * `:::::deck[teachers="…"]` in MDX, `<Deck teachers="…">` in TSX.
 * A deck that lists none, `undefined`, leaves them to the page's metadata (`metaTeachers`).
 * The server reads them from the source, as it cannot trust a list sent by the browser.
 */
export function deckTeachers(source: string) {
  const decks = new Map<string, string[] | undefined>()
  /** Ids given to more than one deck, whose strokes would mix if they can be drawn on. */
  const duplicates = new Set<string>()
  const add = (id = '', teachers?: string) => {
    if (decks.has(id)) duplicates.add(id)
    decks.set(id, teachers === undefined ? decks.get(id) : emails(teachers))
  }
  const code = withoutCode(source)
  for (const [, brackets] of code.matchAll(/^:{3,}deck(?:\[(.*)\])?[ \t]*$/gm)) {
    const { deck } = deckBrackets(brackets ?? '')
    add(deck.id, deck.teachers)
  }
  for (const attribute of tags(code, 'Deck')) add(attribute('id'), attribute('teachers'))
  return { decks, duplicates }
}

/**
 * The teachers a page or a layout gives every deck below it that lists none:
 * `teachers: …` in an MDX page's frontmatter, `<Meta teachers="…">` in TSX.
 */
export function metaTeachers(source: string): string[] | undefined {
  const code = withoutCode(source)
  const meta = tags(code, 'Meta')
    .map((attribute) => attribute('teachers'))
    .find((teachers) => teachers !== undefined)
  if (meta !== undefined) return emails(meta)
  const teachers = readFrontmatter(source)?.meta?.teachers
  return teachers === undefined ? undefined : emails(teachers)
}
