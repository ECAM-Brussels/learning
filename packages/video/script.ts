/** A formula the video writes, then changes: `isolate` lists the parts that are highlighted while it's shown. */
type Expression = { kind: 'write' | 'transform'; tex: string; isolate: string[] }

type Action =
  | Expression
  | { kind: 'highlight' | 'note'; tex: string }
  | { kind: 'box' | 'clear' }
  | { kind: 'wait'; seconds: number }

/** An action that starts at a word of the narration: `at` is that word's offset in the spoken text. */
type Cue = { at: number; action: Action }

type Step = Action | { kind: 'say'; text: string; cues: Cue[] }

/** What the renderer plays, step by step: the script without its syntax, checked. */
export type Plan = { title?: string; steps: Step[] }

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
]
const marker = /@([\p{L}\p{N}_]+)\s*/gu

/** The narration without its markers, and where each marker falls in it. */
function readMarkers(text: string, line: number) {
  const marks = new Map<string, number>()
  let spoken = ''
  let last = 0
  for (const match of text.matchAll(marker)) {
    spoken += text.slice(last, match.index)
    last = match.index + match[0].length
    if (marks.has(match[1]!)) throw new ScriptError(`@${match[1]} is used twice`, line)
    marks.set(match[1]!, spoken.length)
  }
  return { spoken: spoken + text.slice(last), marks }
}

/**
 * Reads a video script: one command a line, `say` for what the voice says,
 * and under it, `at <mark> <action>` for an action that starts at a `@mark` of its sentence.
 */
export function parseScript(source: string): Plan {
  const plan: Plan = { steps: [] }
  let shown: Expression | undefined
  let sentence:
    | { line: number; text: string; marks: Map<string, number>; cues: Map<string, Action> }
    | undefined

  function act(action: Action, line: number) {
    if (action.kind === 'write') shown = action
    else if (action.kind === 'clear') shown = undefined
    else if (action.kind !== 'note' && action.kind !== 'wait') {
      if (!shown)
        throw new ScriptError(`there is no formula to ${action.kind}: write one first`, line)
      if (action.kind === 'transform') shown = action
      if (action.kind === 'highlight') {
        if (!shown.tex.includes(action.tex)) {
          throw new ScriptError(
            `${action.tex} is not part of the formula shown, ${shown.tex}`,
            line,
          )
        }
        if (!shown.isolate.includes(action.tex)) shown.isolate.push(action.tex)
      }
    }
  }

  /** Ends a sentence once its `at` lines are read: its actions happen in the order of its marks. */
  function endSentence() {
    if (!sentence) return
    const { line, text, marks, cues } = sentence
    const missing = [...marks.keys()].find((mark) => !cues.has(mark))
    if (missing) throw new ScriptError(`@${missing} has no "at ${missing}" line below it`, line)
    const ordered = [...cues].map(([mark, action]) => ({ at: marks.get(mark)!, action }))
    ordered.sort((a, b) => a.at - b.at)
    for (const cue of ordered) act(cue.action, line)
    plan.steps.push({ kind: 'say', text, cues: ordered })
    sentence = undefined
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
      default:
        throw new ScriptError(
          `unknown command "${verb}", expected one of ${verbs.join(', ')}`,
          line,
        )
    }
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
      if (sentence.cues.has(mark)) throw new ScriptError(`@${mark} already has an action`, line)
      const [, actionVerb = '', actionArg = ''] = /^(\S+)\s*(.*)$/.exec(action) ?? []
      if (actionVerb === 'say' || actionVerb === 'at' || actionVerb === 'title') {
        throw new ScriptError(`"at" starts an action, not "${actionVerb}"`, line)
      }
      sentence.cues.set(mark, readAction(actionVerb, actionArg, line))
      continue
    }
    endSentence()
    if (verb === 'title') {
      if (plan.title !== undefined) throw new ScriptError('the video already has a title', line)
      if (!arg) throw new ScriptError('title needs a text', line)
      plan.title = arg
    } else if (verb === 'say') {
      const { spoken, marks } = readMarkers(arg, line)
      if (!spoken.trim()) throw new ScriptError('say needs a sentence', line)
      sentence = { line, text: spoken.trimEnd(), marks, cues: new Map() }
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
  return plan
}
