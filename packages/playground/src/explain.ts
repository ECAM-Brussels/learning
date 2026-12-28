/**
 * TypeScript's mistakes in a page, said as a teacher reads them, in French:
 * which attribute a component lacks or doesn't take, and what an attribute expects.
 * TypeScript writes the types of a component's attributes in full, a page long for a step,
 * and says that a step without its data lacks `generate`, the other way to give it data.
 */

/** A message of TypeScript as it writes them: each cause under what it explains. */
export type MessageChain = { messageText: string; code: number; next?: MessageChain[] }

/** Where TypeScript puts the mistake: the word it underlines and the tag it is in, if any. */
export type Place = { word: string; tag: string | undefined }

const quote = (name: string) => `«\u00a0${name}\u00a0»`

const listAttributes = (names: string[]) =>
  names.length === 1
    ? `son attribut ${quote(names[0]!)}`
    : `ses attributs ${names.slice(0, -1).map(quote).join(', ')} et ${quote(names.at(-1)!)}`

/** The last cause of a message: what TypeScript found wrong, under what it couldn't assign. */
function findCause(message: MessageChain): MessageChain {
  const next = message.next?.[0]
  return next ? findCause(next) : message
}

/** The keys required by an object type that TypeScript wrote, `{ expr: ExprInput; variable?: string }`. */
function listRequired(type: string) {
  const keys: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < type.length; i++) {
    const char = type[i]!
    if ('{(<['.includes(char)) depth++
    else if ('})>]'.includes(char)) depth--
    if ((depth === 1 && char === '{') || (depth === 1 && char === ';')) start = i + 1
    else if (depth === 1 && char === ':') {
      const key = type.slice(start, i).trim()
      if (/^\w+$/.test(key)) keys.push(key)
      start = type.length
    }
  }
  return keys
}

/** A type as TypeScript wrote it, short enough to read, or nothing when it isn't. */
const shorten = (type: string) => (type.length <= 60 ? type : undefined)

/**
 * The French of a mistake, or nothing when it isn't one of those a teacher meets most:
 * the editor then shows TypeScript's.
 */
export function explainMistake(message: MessageChain, place: Place): string | undefined {
  const cause = findCause(message)
  const text = cause.messageText
  const component = place.tag
  // An attribute the component doesn't take.
  const unknown =
    /^Property '(\w+)' does not exist on type '(.*)'\.(?: Did you mean '(\w+)'\?)?$/s.exec(text)
  if (unknown) {
    const [, name, type, suggestion] = unknown
    const owner = type!.startsWith('IntrinsicAttributes') ? component : shorten(type!)
    if (!owner) return undefined
    const what = type!.startsWith('IntrinsicAttributes')
      ? `${quote(name!)} n'est pas un attribut de ${owner}.`
      : `${quote(name!)} n'existe pas sur ${owner}.`
    return suggestion ? `${what} Vouliez-vous dire ${quote(suggestion)}\u202f?` : what
  }
  // A step without its data: TypeScript names `generate`, which gives data too.
  const missing = /^Property '(\w+)' is missing in type '.*' but required in type '(.*)'\.$/s.exec(
    text,
  )
  if (missing && component) {
    const [, name, type] = missing
    if (name === 'generate') {
      const data = /MaybeAsync<(\{.*\})>/s.exec(type!)?.[1]
      const required = data ? listRequired(data) : []
      return required.length > 0
        ? `Il manque à ${component} ${listAttributes(required)}.`
        : `Il manque à ${component} ses données, que son exemple montre au survol.`
    }
    return `Il manque à ${component} ${listAttributes([name!])}.`
  }
  // An attribute given a value of another type.
  const wrong = /^Type '(.*)' is not assignable to type '(.*)'\.$/s.exec(text)
  if (wrong && !message.next && component && place.word !== component) {
    const [, given, expected] = wrong
    const readable = shorten(expected!)
    if (!readable) return undefined
    return `${quote(place.word)} attend ${readable.replace(/ \| undefined$/, '')}, pas ${given}.`
  }
  return undefined
}

/** The longest a type shows on hover: the rest is the platform's machinery, not what a page writes. */
const MAX_TYPE_LINES = 12

/**
 * A type as a teacher reads it: a step's data only, `Step<{ expr: ExprInput }>`,
 * without its schema and what its feedback receives, which TypeScript writes after it;
 * and no more than a dozen lines.
 */
export function shortenType(type: string) {
  let short = type
  const start = short.indexOf('Step<')
  if (start >= 0) {
    let depth = 0
    let comma: number | undefined
    for (let i = start + 'Step'.length; i < short.length; i++) {
      const char = short[i]!
      if ('<{(['.includes(char)) depth++
      else if ('>})]'.includes(char) && short[i - 1] !== '=') depth--
      if (depth === 1 && char === ',' && comma === undefined) comma = i
      if (depth === 0) {
        if (comma !== undefined) short = short.slice(0, comma) + short.slice(i)
        break
      }
    }
  }
  const lines = short.split('\n')
  return lines.length > MAX_TYPE_LINES
    ? [...lines.slice(0, MAX_TYPE_LINES), '    …'].join('\n')
    : short
}

/** A snippet of « Insérer » as a page would write it: its placeholders' values, without its tab stops. */
export const fillSnippet = (snippet: string) =>
  snippet
    .replace(/\$\{\d+:([^}]*)\}/g, '$1')
    .replace(/\$\d+/g, '')
    .replaceAll('\\\\', '\\')

/** The word TypeScript underlines in the shadow, and the tag it is in, to name both. */
export function findPlace(shadow: string, start: number, length: number): Place {
  const word = shadow.slice(start, start + length)
  const before = shadow.slice(0, start + length)
  const open = before.lastIndexOf('<')
  const tag =
    open < 0 || before.includes('>', open)
      ? undefined
      : /^<([A-Z][\w.]*)/.exec(before.slice(open))?.[1]
  return { word, tag }
}

/**
 * The documentation of what a module exports under `name`, from the sources the editor reads,
 * for a global of the playground, which TypeScript declares without it:
 * in the file whose path ends as `module` does, or else the first that exports it with one.
 */
export function findDocumentation(files: Record<string, string>, name: string, module: string) {
  const declaration = new RegExp(
    String.raw`(/\*\*(?:(?!\*/)[\s\S])*\*/)\s*export\s+(?:async\s+)?(?:const|function)\s+${name}\b`,
  )
  const tail = module.replace(/^@learning\/[^/]+\/?/, '')
  const paths = Object.keys(files).sort(
    (a, b) => Number(tail !== '' && b.includes(tail)) - Number(tail !== '' && a.includes(tail)),
  )
  for (const path of paths) {
    const doc = declaration.exec(files[path]!)?.[1]
    if (doc) return doc
  }
  return undefined
}
