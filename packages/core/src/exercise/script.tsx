import type { JSX } from '@solidjs/web'
import { expect } from 'bun:test'
import { readFileSync } from 'node:fs'
import { StepContext } from './context'
import { converse } from './conversation'
import { type Exercise, squeeze, type Turn } from './turns'

type Student = ReturnType<typeof converse>

const words = ['answers', 'asksHelp', 'shows', 'asks', 'refuses', 'ends']

/** The file of the test calling this module, from the first frame of the stack outside it. */
function callerFile(): string | undefined {
  return (
    new Error().stack
      ?.split('\n')
      // A frame ends with `file:line:column`, in parentheses or not, or with `file:line` alone.
      .map((line) => {
        const location = line.slice(Math.max(line.lastIndexOf(' '), line.lastIndexOf('(')) + 1)
        return /^(\/.+?)(?::\d+){1,2}$/.exec(location.replace(/\)$/, ''))?.[1]
      })
      .find((file) => file && file !== import.meta.path)
  )
}

type Call = {
  name: string
  start: number
  /** Where its parentheses close. */
  end: number
  /** The brackets open around it, `([` inside a call's list. */
  within: string
  /** Its first argument, when it is a string written as such. */
  first?: string
}

/**
 * The calls written in a source, skipping strings and comments,
 * so that `shows('answers(…)')` is one call.
 * Text in JSX isn't told apart from code: an apostrophe there would be read as a string.
 */
function callsIn(source: string): Call[] {
  const found: Call[] = []
  const open: { bracket: string; call?: Call }[] = []
  const name = /[A-Za-z_$][\w$]*/y
  const string = /(['"])((?:\\.|(?!\1)[^\\])*)\1/y
  let i = 0
  while (i < source.length) {
    const c = source[i]!
    if (source.startsWith('//', i)) {
      const end = source.indexOf('\n', i)
      i = end === -1 ? source.length : end
    } else if (source.startsWith('/*', i)) {
      const end = source.indexOf('*/', i)
      i = end === -1 ? source.length : end + 2
    } else if (c === "'" || c === '"') {
      string.lastIndex = i
      i = string.exec(source) ? string.lastIndex : source.length
    } else if (c === '`') {
      // Expressions in a template are skipped with it: tests don't nest templates there.
      for (i++; i < source.length && source[i] !== '`'; i++) {
        if (source[i] === '\\') i++
        else if (source.startsWith('${', i)) {
          let depth = 0
          while (i < source.length) {
            if (source[i] === '{') depth++
            if (source[i] === '}' && --depth === 0) break
            i++
          }
        }
      }
      i++
    } else if (/[A-Za-z_$]/.test(c) && !/[\w$]/.test(source[i - 1] ?? '')) {
      name.lastIndex = i
      const word = name.exec(source)![0]
      i += word.length
      if (source[i] === '(') {
        string.lastIndex = i + 1 + /^\s*/.exec(source.slice(i + 1, i + 200))![0].length
        const first = string.exec(source)?.[2]
        const call = { name: word, start: i - word.length, end: -1, within: '', first }
        call.within = open.map((o) => o.bracket).join('')
        found.push(call)
        open.push({ bracket: '(', call })
        i++
      }
    } else {
      if ('([{'.includes(c)) open.push({ bracket: c })
      if (')]}'.includes(c)) {
        const closed = open.pop()
        if (closed?.call) closed.call.end = i
      }
      i++
    }
  }
  return found
}

/** How many scripts of the same words each file has run, to tell them apart. */
const runs = new Map<string, number>()

/**
 * The turns of a script, as written in its file with their lines, to name the turn that fails:
 * stack traces can't, since they count the lines of the code Solid's compiler wrote.
 * Its turns are the script words directly in the list of a call to `conversation`,
 * the nth of those whose words are `said`, in order.
 */
function turnsAsWritten(file: string, said: string, nth: number): string[] | undefined {
  let source: string
  try {
    source = readFileSync(file, 'utf8')
  } catch {
    return undefined
  }
  const calls = callsIn(source)
  const listTurns = (script: Call) =>
    calls.filter(
      (c) =>
        words.includes(c.name) &&
        c.start > script.start &&
        c.end < script.end &&
        c.within === `${script.within}([`,
    )
  const turns = calls
    .filter((c) => c.name === 'conversation')
    .map(listTurns)
    .filter((turns) => turns.map((c) => c.name).join(' ') === said)[nth]
  return turns?.map((c) => {
    const line = source.slice(0, c.start).split('\n').length
    const written = source
      .slice(c.start, c.end + 1)
      .replace(/\s+/g, ' ')
      .replace(/\( /g, '(')
      .replace(/,? \)$/, ')')
    return `line ${line}: ${written}`
  })
}

/**
 * A test that plays the conversation it checks, one line per turn: `test(title, conversation(exercise, turns))`.
 * The exercise is written as on a page, without its `id`: the test gives it one.
 *
 * @example
 * test(
 *   'a root, its factor, then the quotient',
 *   conversation(() => <Factor expr="x^2 - 5x + 6" />, [
 *     answers(Factor, '(x+2)(x+3)'),
 *     shows("Ta réponse n'est pas égale à x^2 - 5x + 6"),
 *     asks(Root, 'Détermine une racine de x^2 - 5x + 6'),
 *     answers(Root, '2'),
 *     answers(FactorFromRoot, 'x-2'),
 *     ends(),
 *   ]),
 * )
 *
 * A failure names the turn as written and its line.
 * Text is compared as its LaTeX, without spaces or braces.
 * It asks the SymAPI at SYMAPI_URL, which must be running;
 * `test.setup.ts` gives tests the time a conversation takes.
 */
export function conversation(exercise: () => JSX.Element, turns: Turn[]) {
  const file = callerFile() ?? ''
  const said = turns.map((turn) => turn.word).join(' ')
  const key = `${file}\n${said}`
  const nth = runs.get(key) ?? 0
  runs.set(key, nth + 1)
  return async () => {
    localStorage.clear()
    const student = converse(() => (
      <StepContext
        value={() => ({ url: '/', sequenceId: 'conversation', sequencePosition: 0, position: 0 })}
      >
        {exercise()}
      </StepContext>
    ))
    for (const [i, turn] of turns.entries()) {
      try {
        await play(student, turn)
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error)
        const written = turnsAsWritten(file, said, nth)
        // Quoted only when the file shows as many turns: rather none than another one.
        const at = written?.length === turns.length ? `, ${written[i]}` : ''
        throw new Error(`Turn ${i + 1}${at}: ${reason}`, { cause: error })
      }
    }
  }
}

/** Fails unless this exercise is the one waiting for an answer. */
async function expectWaiting(student: Student, exercise: Exercise) {
  if ((await student.waiting()) !== exercise) {
    throw new Error(`another exercise asks instead: ${await student.prompt()}`)
  }
}

const listValues = (answer: string | Record<string, string>) =>
  typeof answer === 'string' ? [answer] : ([answer] as [Record<string, string>])

/** Does what a turn says the student does, or checks what it says the page does. */
async function play(student: Student, turn: Turn) {
  switch (turn.word) {
    case 'answers':
      await expectWaiting(student, turn.exercise)
      return student.answer(...listValues(turn.answer))
    case 'asksHelp':
      await expectWaiting(student, turn.exercise)
      return student.askHelp()
    case 'shows':
      return student.sees(turn.text)
    case 'asks': {
      await expectWaiting(student, turn.exercise)
      if (turn.text === undefined) return
      const prompt = await student.prompt()
      if (!squeeze(prompt).includes(squeeze(turn.text))) {
        throw new Error(`the question says instead: ${prompt}`)
      }
      return
    }
    case 'refuses':
      await expectWaiting(student, turn.exercise)
      expect(await student.refusal(...listValues(turn.answer))).toContain(turn.because)
      return
    case 'ends': {
      const left = await student.waitingCount()
      if (left > 0) throw new Error(`${left} question(s) still wait for an answer`)
    }
  }
}
