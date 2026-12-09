import type { JSX } from '@solidjs/web'
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { StepContext } from './context'
import { converse, squeeze } from './conversation'

if (!('IntersectionObserver' in globalThis)) {
  Object.assign(globalThis, {
    IntersectionObserver: class {
      observe() {
        // No step is ever seen: none is saved before it is answered.
      }
      unobserve() {
        // Nothing to stop observing.
      }
      disconnect() {
        // Nothing to stop observing.
      }
      takeRecords() {
        return []
      }
    },
  })
}

type Student = ReturnType<typeof converse>

/** One turn of a conversation: what the student does, or what the page must do then. */
type Turn = { run: (student: Student) => Promise<void> }

const words = ['answers', 'shows', 'asks', 'refuses', 'ends']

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

/**
 * Turn `index` of the test with this title, as written in its file, and its line.
 * Stack traces can't give it: they count the lines of the code Solid's compiler wrote.
 * The test's title locates its turns, and its nth script word is its nth turn.
 */
function turnAsWritten(file: string | undefined, title: string, index: number): string {
  let source: string
  try {
    source = readFileSync(file!, 'utf8')
  } catch {
    return `Turn ${index + 1}`
  }
  const start = source.indexOf(title)
  const next = source.indexOf('testConversation(', start)
  const block = source.slice(start, next === -1 ? undefined : next)
  const found = Array.from(block.matchAll(new RegExp(`\\b(${words.join('|')})\\(`, 'g')))[index]
  if (start === -1 || found?.index === undefined) return `Turn ${index + 1}`
  let depth = 0
  let end = found.index
  for (; end < block.length; end++) {
    if (block[end] === '(') depth++
    if (block[end] === ')' && --depth === 0) break
  }
  const line = source.slice(0, start + found.index).split('\n').length
  const written = block
    .slice(found.index, end + 1)
    .replace(/\s+/g, ' ')
    .replace(/\( /g, '(')
    .replace(/,? \)$/, ')')
  return `Turn ${index + 1}, line ${line}: ${written}`
}

/**
 * A test that reads as the conversation it checks, one line per turn,
 * for teachers to read without knowing the code.
 * The exercise is written as on a page, without its `id`: the test gives it one.
 *
 * @example
 * testConversation('a root, its factor, then the quotient', () => <Factor expr="x^2 - 5x + 6" />, [
 *   answers('(x+2)(x+3)'),
 *   shows("Ta réponse n'est pas égale à x^2 - 5x + 6"),
 *   asks(Root, 'Détermine une racine de x^2 - 5x + 6'),
 *   answers('2'),
 *   asks(FactorFromRoot),
 *   ends(),
 * ])
 *
 * Text is compared as its LaTeX, without spaces or braces.
 * SymAPI's answers come from the package's contract: record it with `bun run test:record`.
 */
export function testConversation(title: string, exercise: () => JSX.Element, turns: Turn[]) {
  const file = callerFile()
  test(title, async () => {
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
        throw new Error(`${turnAsWritten(file, title, i)}: ${reason}`, { cause: error })
      }
    }
  })
}

/**
 * The student answers the question asked, one value per field, in order,
 * or by the names of its fields, `answers({ a: 'x', b: '3' })`.
 */
export const answers = (...values: string[] | [Record<string, string>]): Turn => ({
  run: (student) => student.answer(...values),
})

/** The page shows this text since the student's last answer: text shown before doesn't count. */
export const shows = (text: string): Turn => ({
  run: (student) => student.sees(text),
})

/** The next question is this exercise, such as `Root`, and says this text if given. */
export const asks = (exercise: unknown, text?: string): Turn => ({
  run: async (student) => {
    if ((await student.waiting()) !== exercise) {
      throw new Error(`another exercise asks instead: ${await student.prompt()}`)
    }
    if (text !== undefined) {
      const prompt = await student.prompt()
      if (!squeeze(prompt).includes(squeeze(text))) {
        throw new Error(`the question says instead: ${prompt}`)
      }
    }
  },
})

/** Typing this answer, the student can't submit it, and the page says why. */
export const refuses = (
  answer: string | Record<string, string>,
  { because }: { because: string },
): Turn => ({
  run: async (student) => {
    const message = await (typeof answer === 'string'
      ? student.refusal(answer)
      : student.refusal(answer))
    expect(message).toContain(because)
  },
})

/** No question is left to answer. */
export const ends = (): Turn => ({
  run: async (student) => {
    const left = await student.waitingCount()
    if (left > 0) throw new Error(`${left} question(s) still wait for an answer`)
  },
})
