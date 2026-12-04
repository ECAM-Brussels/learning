// Kept apart from deck.ts, which needs satteri: the server reads decks' annotators with these.

const titleFields = ['title', 'subtitle', 'author', 'institute', 'date']
/** Fields of a deck's brackets that configure the deck rather than its title slide. */
const deckFields = ['annotators', 'id']

/**
 * The `key="value"` fields in a deck's brackets:
 * those of its title slide, and the deck's own (`annotators`, `id`).
 */
export function deckBrackets(source: string) {
  const pair = /\s*([a-z]+)="([^"]*)"\s*/y
  const title: Record<string, string> = {}
  const deck: { annotators?: string; id?: string } = {}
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
          `and who may draw on it as annotators="…"`,
      )
    }
  }
  return { title, deck }
}

/** Splits a list of emails, such as a deck's `annotators`, written with commas or spaces. */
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
 * The decks of a page, by id (`''` without one), with the annotators each lists:
 * `:::::deck[annotators="…"]` in MDX, `<Deck annotators="…">` in TSX.
 * A deck that lists none, `undefined`, leaves them to the page's metadata (`metaAnnotators`).
 * The server reads them from the source, as it cannot trust a list sent by the browser.
 */
export function deckAnnotators(source: string) {
  const decks = new Map<string, string[] | undefined>()
  /** Ids given to more than one deck, whose strokes would mix if they can be drawn on. */
  const duplicates = new Set<string>()
  const add = (id = '', annotators?: string) => {
    if (decks.has(id)) duplicates.add(id)
    decks.set(id, annotators === undefined ? decks.get(id) : emails(annotators))
  }
  const code = withoutCode(source)
  for (const [, brackets] of code.matchAll(/^:{3,}deck(?:\[(.*)\])?[ \t]*$/gm)) {
    const { deck } = deckBrackets(brackets ?? '')
    add(deck.id, deck.annotators)
  }
  for (const attribute of tags(code, 'Deck')) add(attribute('id'), attribute('annotators'))
  return { decks, duplicates }
}

/**
 * A field of a page's or a layout's metadata, written as a literal string:
 * `defineMeta({ field: '…' })` in MDX, `<Meta field="…">` in TSX.
 */
function metaField(source: string, field: string): string | undefined {
  const code = withoutCode(source)
  const meta = tags(code, 'Meta')
    .map((attribute) => attribute(field))
    .find((value) => value !== undefined)
  if (meta !== undefined) return meta
  for (const [, fields] of code.matchAll(/defineMeta\(\{((?:[^{}]|\{[^{}]*\})*)\}\)/g)) {
    const value = new RegExp(`\\b${field}:\\s*(['"\`])((?:(?!\\1).)*)\\1`).exec(fields!)?.[2]
    if (value !== undefined) return value
  }
  return undefined
}

/** The annotators a page or a layout gives every deck below it that lists none. */
export function metaAnnotators(source: string): string[] | undefined {
  const annotators = metaField(source, 'annotators')
  return annotators === undefined ? undefined : emails(annotators)
}

/** The title a page or a layout gives itself, when it is a literal string. */
export const metaTitle = (source: string) => metaField(source, 'title')
