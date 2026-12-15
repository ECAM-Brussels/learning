import { markStart, pronounceMath } from './pronunciation'

/** A formula the video writes, then changes: `isolate` lists the parts that are highlighted while it's shown. */
type Expression = { kind: 'write' | 'transform'; tex: string; isolate: string[] }

type Point = [number, number]

const colors = ['blue', 'green', 'red', 'yellow', 'orange', 'purple', 'teal', 'grey'] as const

type Action =
  | Expression
  | { kind: 'highlight' | 'note'; tex: string }
  | { kind: 'box' | 'clear' }
  | { kind: 'wait'; seconds: number }
  | { kind: 'polygon' | 'segment'; name: string; points: Point[]; color?: (typeof colors)[number] }
  | { kind: 'label'; name: string; tex: string; at: Point }
  | { kind: 'move'; name: string; by: Point }
  | { kind: 'remove'; names: string[] }
  | { kind: 'copy'; names: string[]; by: Point }

/** Actions that start together at a word of the narration: `at` is that word's offset in the speech. */
type Cue = { at: number; actions: Action[] }

/** A sentence: `text` for the captions, `speech` for the voice, where the cues' offsets are. */
type Step = Action | { kind: 'say'; text: string; speech: string; cues: Cue[] }

/**
 * What the renderer plays, step by step: the script without its syntax, checked.
 * `figure` is the part of the plane that the figure's shapes and labels ever take, `[x0, y0, x1, y1]`.
 */
export type Plan = { title?: string; figure?: [number, number, number, number]; steps: Step[] }

export class ScriptError extends Error {
  constructor(
    message: string,
    readonly line: number,
  ) {
    super(`line ${line}: ${message}`)
  }
}

const verbs = [
  'title',
  'say',
  'at',
  'write',
  'transform',
  'highlight',
  'note',
  'box',
  'clear',
  'wait',
  'polygon',
  'label',
  'move',
  'remove',
  'segment',
  'copy',
]
/** A mark, `@name`, or a part said otherwise than it's shown, `[shown|said]`. */
const part = /@([\p{L}\p{N}_]+)\s*|\[([^\]|]*)\|([^\]]*)\]/gu
// Private characters that stand for said parts while the speech is respelled, after those of marks.
const saidStart = 0xe800
const saidCharacter = /[\u{E800}-\u{EFFF}]/gu
const number = String.raw`-?(?:\d+\.?\d*|\.\d+)`
const point = new RegExp(String.raw`^\(\s*(${number})\s*,\s*(${number})\s*\)`)
const name = /^[\p{L}\p{N}_'-]+$/u

/**
 * A sentence as the captions show it, as the voice says it, and where each mark falls in what it says.
 * `[shown|said]` gives both forms of a part, which the respellings of `pronounceMath` then leave alone.
 */
function readSentence(sentence: string, line: number) {
  const marks: string[] = []
  const said: string[] = []
  let text = ''
  let speech = ''
  let last = 0
  for (const match of sentence.matchAll(part)) {
    const plain = sentence.slice(last, match.index)
    text += plain
    speech += plain
    last = match.index + match[0].length
    const [, mark, shown, spoken] = match
    if (mark !== undefined) {
      if (marks.includes(mark)) throw new ScriptError(`@${mark} is used twice`, line)
      speech += String.fromCodePoint(markStart + marks.length)
      marks.push(mark)
    } else {
      if (!spoken?.trim())
        throw new ScriptError(`[${shown}|…] needs what the voice says after |`, line)
      text += shown ?? ''
      speech += String.fromCodePoint(saidStart + said.length)
      said.push(spoken)
    }
  }
  text += sentence.slice(last)
  speech = pronounceMath(speech + sentence.slice(last)).replace(
    saidCharacter,
    (character) => said[character.codePointAt(0)! - saidStart]!,
  )
  const offsets = new Map<string, number>()
  let spoken = ''
  for (const character of speech) {
    const index = character.codePointAt(0)! - markStart
    if (index >= 0 && index < marks.length) offsets.set(marks[index]!, spoken.length)
    else spoken += character
  }
  return { text: text.trimEnd(), speech: spoken.trimEnd(), marks: offsets }
}

/** The points at the start of `text`, `(x, y) (x, y)…`, and what follows them. */
function readPoints(text: string) {
  const points: Point[] = []
  let rest = text.trim()
  for (let match = point.exec(rest); match; match = point.exec(rest)) {
    points.push([Number(match[1]), Number(match[2])])
    rest = rest.slice(match[0].length).trim()
  }
  return { points, rest }
}

function readName(text: string, verb: string, line: number) {
  const [, found = '', rest = ''] = /^(\S+)\s*(.*)$/.exec(text) ?? []
  if (!name.test(found)) throw new ScriptError(`${verb} needs a name first`, line)
  return { name: found, rest }
}

function readOnePoint(text: string, what: string, line: number) {
  const { points, rest } = readPoints(text)
  if (points.length !== 1 || rest) throw new ScriptError(`${what} needs one point, (x, y)`, line)
  return points[0]!
}

function readAction(verb: string, arg: string, line: number): Action {
  switch (verb) {
    case 'write':
    case 'transform':
      if (!arg) throw new ScriptError(`${verb} needs a formula`, line)
      return { kind: verb, tex: arg, isolate: [] }
    case 'highlight':
    case 'note':
      if (!arg) throw new ScriptError(`${verb} needs a formula`, line)
      return { kind: verb, tex: arg }
    case 'box':
    case 'clear':
      if (arg) throw new ScriptError(`${verb} takes nothing after it`, line)
      return { kind: verb }
    case 'wait': {
      const seconds = Number(arg)
      if (!arg || !(seconds > 0)) throw new ScriptError('wait needs a number of seconds', line)
      return { kind: 'wait', seconds }
    }
    case 'polygon':
    case 'segment': {
      const { name, rest } = readName(arg, verb, line)
      const { points, rest: color } = readPoints(rest)
      if (verb === 'polygon' && points.length < 3) {
        throw new ScriptError('polygon needs at least three points', line)
      }
      if (verb === 'segment' && points.length !== 2) {
        throw new ScriptError('segment needs two points', line)
      }
      if (!color) return { kind: verb, name, points }
      const known = colors.find((known) => known === color)
      if (!known) {
        throw new ScriptError(
          `unknown colour "${color}", expected one of ${colors.join(', ')}`,
          line,
        )
      }
      return { kind: verb, name, points, color: known }
    }
    case 'label': {
      const { name, rest } = readName(arg, verb, line)
      const [, tex = '', at = ''] = /^(.+?)\s+at\s+(\(.*)$/.exec(rest) ?? []
      if (!tex)
        throw new ScriptError(
          'label needs a formula and where it goes: label <name> <formula> at (x, y)',
          line,
        )
      return { kind: 'label', name, tex, at: readOnePoint(at, verb, line) }
    }
    case 'move': {
      const { name, rest } = readName(arg, verb, line)
      const [, by = ''] = /^by\s+(.*)$/.exec(rest) ?? []
      if (!by) throw new ScriptError('move needs how far: move <name> by (dx, dy)', line)
      return { kind: 'move', name, by: readOnePoint(by, verb, line) }
    }
    case 'remove': {
      const names = arg.split(/\s+/).filter(Boolean)
      if (!names.length) throw new ScriptError('remove needs the names of what it removes', line)
      return { kind: 'remove', names }
    }
    case 'copy': {
      const [, names = '', by = ''] = /^(.*?)\s*\bby\s+(\(.*)$/.exec(arg) ?? []
      if (!names || !by)
        throw new ScriptError('copy needs names and how far: copy <names> by (dx, dy)', line)
      return { kind: 'copy', names: names.split(/\s+/), by: readOnePoint(by, verb, line) }
    }
    default:
      throw new ScriptError(`unknown command "${verb}", expected one of ${verbs.join(', ')}`, line)
  }
}

/**
 * Reads a video script: one command a line, `say` for what the voice says,
 * and under it, `at <mark> <action>` for an action that starts at a `@mark` of its sentence.
 */
export function parseScript(source: string): Plan {
  const plan: Plan = { steps: [] }
  let shown: Expression | undefined
  /** The figure's shapes and labels on screen, by name, with their points where they are. */
  const figure = new Map<string, Point[]>()
  const extent = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  let sentence:
    | {
        line: number
        text: string
        speech: string
        marks: Map<string, number>
        cues: Map<string, { action: Action; line: number }[]>
      }
    | undefined

  function place(name: string, points: Point[]) {
    figure.set(name, points)
    for (const [x, y] of points) {
      extent.x0 = Math.min(extent.x0, x)
      extent.y0 = Math.min(extent.y0, y)
      extent.x1 = Math.max(extent.x1, x)
      extent.y1 = Math.max(extent.y1, y)
    }
  }

  function findShown(name: string, line: number) {
    const points = figure.get(name)
    if (!points) throw new ScriptError(`nothing named ${name} is shown`, line)
    return points
  }

  /** The names shown that the patterns of `copy` or `remove` give, where `*` stands for any characters. */
  function findNames(patterns: string[], line: number) {
    const names = new Set<string>()
    for (const pattern of patterns) {
      const glob = new RegExp(
        `^${pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replaceAll('*', '.*')}$`,
        'u',
      )
      const found = [...figure.keys()].filter((name) => glob.test(name))
      if (!found.length) throw new ScriptError(`nothing named ${pattern} is shown`, line)
      for (const name of found) names.add(name)
    }
    return [...names]
  }

  function act(action: Action, line: number) {
    switch (action.kind) {
      case 'write':
        shown = action
        return
      case 'clear':
        shown = undefined
        figure.clear()
        return
      case 'note':
      case 'wait':
        return
      case 'polygon':
      case 'segment':
      case 'label':
        if (figure.has(action.name)) throw new ScriptError(`${action.name} is shown already`, line)
        place(action.name, action.kind === 'label' ? [action.at] : action.points)
        return
      case 'move': {
        const [dx, dy] = action.by
        place(
          action.name,
          findShown(action.name, line).map(([x, y]) => [x + dx, y + dy]),
        )
        return
      }
      case 'remove':
        // Saved with the names the patterns give, which the renderer removes.
        action.names = findNames(action.names, line)
        for (const name of action.names) figure.delete(name)
        return
      case 'copy': {
        action.names = findNames(action.names, line)
        const [dx, dy] = action.by
        for (const name of action.names) {
          const copy = `${name}'`
          if (figure.has(copy)) throw new ScriptError(`${copy} is shown already`, line)
          place(
            copy,
            findShown(name, line).map(([x, y]) => [x + dx, y + dy]),
          )
        }
        return
      }
    }
    if (!shown)
      throw new ScriptError(`there is no formula to ${action.kind}: write one first`, line)
    if (action.kind === 'transform') shown = action
    if (action.kind === 'highlight') {
      if (!shown.tex.includes(action.tex)) {
        throw new ScriptError(`${action.tex} is not part of the formula shown, ${shown.tex}`, line)
      }
      if (!shown.isolate.includes(action.tex)) shown.isolate.push(action.tex)
    }
  }

  /** Ends a sentence once its `at` lines are read: its actions happen in the order of its marks. */
  function endSentence() {
    if (!sentence) return
    const { line, text, speech, marks, cues } = sentence
    const missing = [...marks.keys()].find((mark) => !cues.has(mark))
    if (missing) throw new ScriptError(`@${missing} has no "at ${missing}" line below it`, line)
    const ordered = [...cues].map(([mark, actions]) => ({ at: marks.get(mark)!, actions }))
    ordered.sort((a, b) => a.at - b.at)
    for (const cue of ordered) for (const { action, line } of cue.actions) act(action, line)
    plan.steps.push({
      kind: 'say',
      text,
      speech,
      cues: ordered.map(({ at, actions }) => ({
        at,
        actions: actions.map(({ action }) => action),
      })),
    })
    sentence = undefined
  }

  for (const [index, raw] of source.split('\n').entries()) {
    const line = index + 1
    const text = raw.trim()
    if (!text || text.startsWith('#')) continue
    const [, verb = '', arg = ''] = /^(\S+)\s*(.*)$/.exec(text)!
    if (verb === 'at') {
      if (!sentence) throw new ScriptError('"at" goes under the "say" whose mark it names', line)
      const [, mark = '', action = ''] = /^@?(\S+)\s*(.*)$/.exec(arg) ?? []
      if (!sentence.marks.has(mark)) {
        throw new ScriptError(`the sentence above has no @${mark}`, line)
      }
      const [, actionVerb = '', actionArg = ''] = /^(\S+)\s*(.*)$/.exec(action) ?? []
      if (['say', 'at', 'title', 'wait'].includes(actionVerb)) {
        throw new ScriptError(`"at" can't start "${actionVerb}"`, line)
      }
      const cue = sentence.cues.get(mark) ?? []
      cue.push({ action: readAction(actionVerb, actionArg, line), line })
      sentence.cues.set(mark, cue)
      continue
    }
    endSentence()
    if (verb === 'title') {
      if (plan.title !== undefined) throw new ScriptError('the video already has a title', line)
      if (!arg) throw new ScriptError('title needs a text', line)
      plan.title = arg
    } else if (verb === 'say') {
      const read = readSentence(arg, line)
      if (!read.speech) throw new ScriptError('say needs a sentence', line)
      sentence = { line, ...read, cues: new Map() }
    } else {
      const action = readAction(verb, arg, line)
      act(action, line)
      plan.steps.push(action)
    }
  }
  endSentence()
  if (!plan.steps.some((step) => step.kind === 'say')) {
    throw new ScriptError('the video says nothing: add a "say" line', 1)
  }
  if (extent.x0 <= extent.x1) plan.figure = [extent.x0, extent.y0, extent.x1, extent.y1]
  return plan
}
