import { getUnitDimension } from '@cortex-js/compute-engine/numerics'
import ts from 'typescript'
import { listWrittenProperties, type Property, scanCode, writeFormulas } from './code'

const space = '[ \\u00a0\\u202f]'
/** `30`, `9.81`, `1.5e3`, or its digits by three, `30 000`. */
const number = `(\\d{1,3}(?:${space}\\d{3})+(?!\\d)|\\d+)(\\.\\d+)?(e[+-]?\\d+)?`
const symbol = '[A-Za-z°µμΩ²³·]+'
const factor = `(?:${symbol}|\\([^()\\s]+\\))(?:\\^-?\\d+)?`
/** `km`, `m/s^2`, `J/(kg*K)`: no space, so that `90 km / h` divides by the value `h`. */
const unit = `${symbol}(?:\\^-?\\d+)?(?:[*/]${factor})*`
/** A whole unit that code can write after a number. */
export const unitPattern = new RegExp(`^${unit}$`, 'u')
const written = new RegExp(`${number}(?:${space}+(${unit}))?`, 'uy')
/** What JavaScript or TypeScript writes after a number, `3 in x`: never a unit. */
const keywords = new Set(['as', 'in', 'instanceof', 'of', 'satisfies'])

const renamed: Record<string, string> = { '°C': 'degC', '°F': 'degF', '°': 'deg', Ω: 'ohm', l: 'L' }

/** Why a quantity can't be in that unit, with what to write instead, or `undefined`. */
function findUnitMistake(text: string) {
  const names = [...text.matchAll(new RegExp(symbol, 'gu'))].map(([name]) => name)
  for (const name of names) {
    const dimension = getUnitDimension(name)
    // Compute Engine counts a currency last, which `quantity` refuses.
    if (dimension && !dimension[7]) continue
    if (renamed[name]) return `Write \`${renamed[name]}\` for \`${name}\``
    if (/[²³·]/.test(name)) return 'Write a unit as `m^2`, `m^3` or `kg*m`'
    return name === names[0]
      ? `\`${name}\` is not a unit that the site knows`
      : `\`${name}\` is not a unit that the site knows: to divide or multiply by a value, put spaces around the sign, \`3 ${names[0]} / ${name}\``
  }
  // Compute Engine reads an inverse such as `s^-1` as no unit.
  if (/^[^*/]+\^-1$/.test(text))
    return `The inverse of a unit is not read on its own: write \`1 / (3 ${names[0]})\`, or \`Hz\` for \`s^-1\``
  // Compute Engine reads `J/kg/K` as `J/(kg/K)`.
  const levels = [text.replace(/\([^()]*\)/g, ''), ...(text.match(/\([^()]*\)/g) ?? [])]
  if (levels.some((level) => level.split('/').length > 2))
    return 'Write a single `/`, the units it divides by in parentheses: `J/(kg*K)`'
  return undefined
}

export type UnitMistake = { message: string; at: number }

/** The number of a percentage after `±`, `1%` or `0.5 %`, rather than a remainder, `5 % n`. */
const percentage = /([ \u00a0\u202f]*)(\d+(?:\.\d+)?)([ \u00a0\u202f]*%)(?!\s*[\w$(])/y

/**
 * Where code writes `±`, the tolerance of a comparison, `a == b ± 1%`, and the percentages after it, by the place of their `±`.
 * `hide` writes code as long that TypeScript can parse: `|`, which binds less than `==`, for `±`,
 * and a percentage as a number as long, its sign a digit.
 */
export function findMargins(code: string) {
  const found = new Set<number>()
  const percentages = new Map<number, string>()
  const written: { at: number; text: string }[] = []
  if (code.includes('±'))
    scanCode(code, (at) => {
      if (code[at] !== '±') return 0
      found.add(at)
      written.push({ at, text: '|' })
      percentage.lastIndex = at + 1
      const match = percentage.exec(code)
      if (match) {
        const [, space, number, sign] = match as unknown as [string, string, string, string]
        percentages.set(at, number)
        written.push({
          at: at + 1 + space.length + number.length,
          text: (number.includes('.') ? '0' : '.').padEnd(sign.length, '0'),
        })
      }
      return 0
    })
  const hide = (text: string) => {
    let hidden = text
    for (const { at, text } of written)
      hidden = hidden.slice(0, at) + text + hidden.slice(at + text.length)
    return hidden
  }
  return { found, percentages, hide }
}

/** Code as long, whose quantities and numbers with digits by three are names, for TypeScript to parse. */
export function hideQuantities(code: string) {
  let hidden = code
  scanCode(code, (at) => {
    if (!/\d/.test(code[at]!) || /[\w$.]/.test(code[at - 1] ?? '')) return 0
    written.lastIndex = at
    const [whole, digits, decimals = '', exponent = '', name] = written.exec(code) ?? []
    if (!whole) return 0
    const isUnit = name !== undefined && !keywords.has(name)
    const length = isUnit ? whole.length : digits!.length + decimals.length + exponent.length
    if (isUnit || /\D/.test(digits!))
      hidden = hidden.slice(0, at) + '$'.padEnd(length, '_') + hidden.slice(at + length)
    return length
  })
  return hidden
}

/**
 * Code whose quantities, `30 km` or `9.81 m/s^2`, are values, as are numbers whose digits go by three, `30 000`:
 * a number followed by a name or by digits is a mistake in JavaScript, whose own code thus stays as it is.
 * `asTyped`, a quantity is the LaTeX a student types, as `writeFormulas` gives formulas.
 */
export function writeQuantities(code: string, asTyped = false) {
  const unchanged = {
    code,
    toInput: (offset: number) => offset as number | undefined,
    mistakes: [] as UnitMistake[],
  }
  if (!/\d[ \u00a0\u202f]+[\dA-Za-z°µμΩ]/.test(code)) return unchanged
  const found: { start: number; end: number; text: string; unit?: string; unitAt: number }[] = []
  scanCode(code, (at) => {
    if (!/\d/.test(code[at]!) || /[\w$.]/.test(code[at - 1] ?? '')) return 0
    written.lastIndex = at
    const match = written.exec(code)
    if (!match) return 0
    const [whole, digits, decimals = '', exponent = '', name] = match as unknown as string[]
    const grouped = digits!.replace(/\D/g, '')
    const isUnit = name !== undefined && !keywords.has(name)
    const length = isUnit ? whole!.length : digits!.length + decimals.length + exponent.length
    if (!isUnit && grouped === digits) return length
    // A student types the sign too, where it isn't a difference: `{ attempt: -30 km }`.
    const signed =
      asTyped && code[at - 1] === '-' && !/[\w$)\]}'"`]\s*$/.test(code.slice(0, at - 1))
    found.push({
      start: signed ? at - 1 : at,
      end: at + length,
      text: `${signed ? '-' : ''}${grouped}${decimals}${exponent}`,
      unit: isUnit ? name : undefined,
      unitAt: at + whole!.length - (name?.length ?? 0),
    })
    return length
  })
  if (found.length === 0) return unchanged
  // The text of an element, `<p>3 km</p>`, stays text: only the parsed code tells it, each quantity a name in its place.
  let parsed = findMargins(code).hide(code)
  for (const { start, end } of found)
    parsed = parsed.slice(0, start) + '$'.padEnd(end - start, '_') + parsed.slice(end)
  const file = ts.createSourceFile('x.tsx', `(${parsed}\n)`, ts.ScriptTarget.Latest, true)
  const names = new Set<number>()
  const visit = (node: ts.Node) => {
    if (ts.isIdentifier(node)) names.add(node.getStart(file) - 1)
    ts.forEachChild(node, visit)
  }
  visit(file)
  let result = ''
  const from: (number | undefined)[] = []
  let last = 0
  const mistakes: UnitMistake[] = []
  for (const { start, end, text, unit, unitAt } of found) {
    if (!names.has(start)) continue
    for (let at = last; at < start; at++) from.push(at)
    result += code.slice(last, start)
    const mistake = unit && findUnitMistake(unit)
    if (mistake) mistakes.push({ message: mistake, at: unitAt })
    const value = !unit
      ? text
      : asTyped
        ? `$tex.raw\`${text}\\,\\mathrm{${unit}}\``
        : `$quantity('${text}', '${unit}')`
    // Its first character stands for the quantity, where a mistake about it is reported, and its last for its end.
    for (let i = 0; i < value.length; i++)
      from.push(i === 0 ? start : i === value.length - 1 ? end - 1 : undefined)
    result += value
    last = end
  }
  for (let at = last; at < code.length; at++) from.push(at)
  return {
    code: result + code.slice(last),
    toInput: (offset: number) => (offset < from.length ? from[offset] : code.length),
    mistakes,
  }
}

/** Code as a student types its values: its formulas and its quantities are their LaTeX. */
export function writeTyped(code: string) {
  const formulas = writeFormulas(code, true)
  const quantities = writeQuantities(formulas.code, true)
  const toInput = (offset: number) => {
    const at = quantities.toInput(offset)
    return at === undefined ? undefined : formulas.toInput(at)
  }
  return {
    code: quantities.code,
    toInput,
    mistakes: [
      ...formulas.mistakes,
      ...quantities.mistakes.map(({ message, at }) => ({ message, at: formulas.toInput(at) ?? 0 })),
    ],
  }
}

/**
 * The properties of an object literal, `{ names: 'AC', attempt: $5$ }`, each as `code` writes it, at its offset there,
 * or `undefined`. Its formulas and quantities are read as values (`writeTyped`), and kept as written.
 */
export function listProperties(code: string): Property[] | undefined {
  const typed = writeTyped(code)
  const properties = listWrittenProperties(typed.code)
  if (typed.code === code || !properties) return properties
  return properties.map((property) => {
    const start = typed.toInput(property.start)!
    // The last character of a formula, or of a quantity, stands for the backtick that ends what it is read as.
    const end = typed.toInput(property.start + property.text.length - 1)! + 1
    return { ...property, start, text: code.slice(start, end) }
  })
}
