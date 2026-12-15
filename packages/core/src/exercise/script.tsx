import type { JSX } from '@solidjs/web'
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { StepContext } from './context'
import { converse, squeeze } from './conversation'

type Student = ReturnType<typeof converse>

/** One turn of a conversation: what the student does, or what the page must do then. */
type Turn = { run: (student: Student) => Promise<void> }

const words = ['answers', 'asksHelp', 'shows', 'asks', 'refuses', 'ends']
const scripts = ['testConversation', 'conversation']

/** The file of the test calling this module, from the first frame of the stack outside it. */
function callerFile(): string | undefined {
  return (
    new Error().stack
      ?.split('\n')
      // A frame ends with `file:line:column`, in parentheses or not, or with `file:line` alone.
      .map((line) => /(\/[^\s()]+?):\d+(?::\d+)?\)?$/.exec(line)?.[1])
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
          for (let depth = 0; i < source.length; i++) {
            if (source[i] === '{') depth++
            if (source[i] === '}' && --depth === 0) break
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

/** How many scripts of each title each file has run, to tell apart scripts of the same title. */
const runs = new Map<string, number>()

/**
 * The turns of a script, as written in its file with their lines, to name the turn that fails:
 * stack traces can't, since they count the lines of the code Solid's compiler wrote.
 * The script is the nth call with its title, its turns the script words directly in its list.
 */
function turnsAsWritten(file: string, title: string, nth: number): string[] | undefined {
  let source: string
  try {
    source = readFileSync(file, 'utf8')
  } catch {
    return undefined
  }
  const calls = callsIn(source)
  const script = calls.filter((c) => scripts.includes(c.name) && c.first === title)[nth]
  if (!script) return undefined
  return calls
    .filter(
      (c) =>
        words.includes(c.name) &&
        c.start > script.start &&
        c.end < script.end &&
        c.within === `${script.within}([`,
    )
    .map((c) => {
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
 * Runs a conversation as `testConversation` does, without declaring a test:
 * the helper's own tests check that way how a script fails.
 */
export function conversation(title: string, exercise: () => JSX.Element, turns: Turn[]) {
  const file = callerFile() ?? ''
  const key = `${file}\n${title}`
  const nth = runs.get(key) ?? 0
  runs.set(key, nth + 1)
  return async () => {
    localStorage.clear()
    const sequenceId = title.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    const student = converse(() => (
      <StepContext value={() => ({ url: '/', sequenceId, sequencePosition: 0, position: 0 })}>
        {exercise()}
      </StepContext>
    ))
    for (const [i, turn] of turns.entries()) {
      try {
        await turn.run(student)
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error)
        const written = turnsAsWritten(file, title, nth)
        // Quoted only when the file shows as many turns: rather none than another one.
        const at = written?.length === turns.length ? `, ${written[i]}` : ''
        throw new Error(`Turn ${i + 1}${at}: ${reason}`, { cause: error })
      }
    }
  }
}

/**
 * A test that reads as the conversation it checks, one line per turn,
 * for teachers to read without knowing the code.
 * The exercise is written as on a page, without its `id`: the test gives it one.
 *
 * @example
 * testConversation('a root, its factor, then the quotient', () => <Factor expr="x^2 - 5x + 6" />, [
 *   answers(Factor, '(x+2)(x+3)'),
 *   shows("Ta réponse n'est pas égale à x^2 - 5x + 6"),
 *   asks(Root, 'Détermine une racine de x^2 - 5x + 6'),
 *   answers(Root, '2'),
 *   answers(FactorFromRoot, 'x-2'),
 *   ends(),
 * ])
 *
 * A failure names the turn as written and its line.
 * Text is compared as its LaTeX, without spaces or braces.
 * SymAPI's answers come from the package's contract: record it with `bun run test:record`.
 */
export function testConversation(title: string, exercise: () => JSX.Element, turns: Turn[]) {
  // Bun's 5 seconds fit no conversation: each turn renders steps and may wait for SymAPI, slower on CI's runners.
  test(title, conversation(title, exercise, turns), Math.max(5000, 1000 * turns.length))
}

/** An exercise made by `createStep`, which carries its schema. */
type Exercise = { config: { schema: { inputs: object } } }

/** Whether a union of keys has a single member. */
type IsSingle<K extends PropertyKey> = [K] extends [never]
  ? false
  : { [P in K]: [Exclude<K, P>] extends [never] ? true : false }[K]

/**
 * The values of an answer to this exercise, by the names of its fields, each required:
 * the compiler refuses a name the exercise doesn't have.
 * An exercise with a single field also takes its value alone.
 */
type AnswerTo<C extends Exercise> =
  | { [K in keyof C['config']['schema']['inputs']]: string }
  | (IsSingle<keyof C['config']['schema']['inputs']> extends true ? string : never)

/** Fails unless this exercise is the one waiting for an answer. */
async function expectWaiting(student: Student, exercise: Exercise) {
  if ((await student.waiting()) !== exercise) {
    throw new Error(`another exercise asks instead: ${await student.prompt()}`)
  }
}

const listValues = (answer: string | Record<string, string>) =>
  typeof answer === 'string' ? [answer] : ([answer] as [Record<string, string>])

/**
 * The student answers this exercise, which must be the one waiting,
 * naming its fields, `answers(RemarkableIdentity, { a: 'x', b: '3' })`,
 * or giving the value alone when it has a single one, `answers(Root, '2')`.
 * A multiple choice takes the keys of the choices to tick, `answers(MultipleChoice, 'b')`, or `'a, c'` for several,
 * or the text of the one to tick, `answers(MultipleChoice, "J'ai oublié la racine carrée")`,
 * and a point its coordinates, `answers(RightAngleVertex, '-1 ; 6')`.
 */
export const answers = <C extends Exercise>(exercise: C, answer: AnswerTo<C>): Turn => ({
  run: async (student) => {
    await expectWaiting(student, exercise)
    await student.answer(...listValues(answer))
  },
})

/** The student asks for the help of this exercise, which must be the one waiting, with its button « Aide ». */
export const asksHelp = (exercise: Exercise): Turn => ({
  run: async (student) => {
    await expectWaiting(student, exercise)
    await student.askHelp()
  },
})

/** The page shows this text since the student's last answer: text shown before doesn't count. */
export const shows = (text: string): Turn => ({
  run: (student) => student.sees(text),
})

/**
 * The next question is this exercise, such as `Root`, and says this text if given.
 * An answer already checks which exercise it answers: this is for a question's text,
 * or a question the script leaves unanswered.
 */
export const asks = (exercise: Exercise, text?: string): Turn => ({
  run: async (student) => {
    await expectWaiting(student, exercise)
    if (text !== undefined) {
      const prompt = await student.prompt()
      if (!squeeze(prompt).includes(squeeze(text))) {
        throw new Error(`the question says instead: ${prompt}`)
      }
    }
  },
})

/** Typing this answer to this exercise, the student can't submit it, and the page says why. */
export const refuses = <C extends Exercise>(
  exercise: C,
  answer: AnswerTo<C>,
  { because }: { because: string },
): Turn => ({
  run: async (student) => {
    await expectWaiting(student, exercise)
    expect(await student.refusal(...listValues(answer))).toContain(because)
  },
})

/** No question is left to answer. */
export const ends = (): Turn => ({
  run: async (student) => {
    const left = await student.waitingCount()
    if (left > 0) throw new Error(`${left} question(s) still wait for an answer`)
  },
})
