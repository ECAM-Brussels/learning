// Kept apart from deck.ts, which needs satteri: the server reads decks' teachers with these.

const titleFields = ['title', 'subtitle', 'author', 'institute', 'date']
/** Fields of a deck's brackets that configure the deck rather than its title slide. */
const deckFields = ['teachers', 'id']

/**
 * The `key="value"` fields in a deck's brackets:
 * those of its title slide, and the deck's own (`teachers`, `id`).
 */
export function deckBrackets(source: string) {
  const pair = /\s*([a-z]+)="([^"]*)"\s*/y
  const title: Record<string, string> = {}
  const deck: { teachers?: string; id?: string } = {}
  while (pair.lastIndex < source.length) {
    const start = pair.lastIndex
    const match = pair.exec(source)
    const [, field, value] = match ?? []
    if (field && titleFields.includes(field)) title[field] = value!
    else if (field && deckFields.includes(field)) deck[field as keyof typeof deck] = value!
    else {
      throw new Error(
        `Unexpected \`${source.slice(start).trim()}\` in the deck's brackets: ` +
          `write its title slide as ${titleFields.map((name) => `${name}="…"`).join(', ')}, ` +
          `and who may draw on it as teachers="…"`,
      )
    }
  }
  return { title, deck }
}

/** Splits a list of emails, such as a deck's `teachers`, written with commas or spaces. */
export const emails = (list: string) =>
  list
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((email) => email.toLowerCase())

/** A page's source without its fenced code blocks, whose examples are not decks. */
const withoutCode = (source: string) =>
  source.replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[ \t]*$/gm, '')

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
 * `defineMeta({ teachers: '…' })` in MDX, `<Meta teachers="…">` in TSX.
 */
export function metaTeachers(source: string): string[] | undefined {
  const code = withoutCode(source)
  const meta = tags(code, 'Meta')
    .map((attribute) => attribute('teachers'))
    .find((teachers) => teachers !== undefined)
  if (meta !== undefined) return emails(meta)
  for (const [, fields] of code.matchAll(/defineMeta\(\{((?:[^{}]|\{[^{}]*\})*)\}\)/g)) {
    const teachers = /\bteachers:\s*(['"`])([^'"`]*)\1/.exec(fields!)?.[2]
    if (teachers !== undefined) return emails(teachers)
  }
  return undefined
}
