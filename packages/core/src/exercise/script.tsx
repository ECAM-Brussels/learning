import { expect, test } from 'bun:test'
import type { Component } from 'solid-js'

// The fields and server functions of the tests, before any step loads.
await import('./test.mocks')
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
const { converse } = await import('./conversation')

type Student = ReturnType<typeof converse>

/** One turn of a conversation: what the student does, or what the page must do then. */
type Turn = { said: string; run: (student: Student) => Promise<void> }

/** The step's props, without the `id` the test gives it. */
type PropsOf<C> = C extends Component<infer P> ? (P extends unknown ? Omit<P, 'id'> : never) : never

/**
 * A test that reads as the conversation it checks, one line per turn,
 * for teachers to read without knowing the code:
 *
 * @example
 * testConversation('a root, its factor, then the quotient', Factor, { expr: 'x^2 - 5x + 6' }, [
 *   answers('(x+2)(x+3)'),
 *   shows("Ta réponse n'est pas égale à x^2 - 5x + 6"),
 *   asks(Root),
 *   answers('2'),
 *   asks(FactorFromRoot),
 *   ends(),
 * ])
 *
 * Formulas are compared as their LaTeX, without spaces or braces.
 * SymAPI's answers come from the package's contract: record it with `bun run test:record`.
 */
export function testConversation<C extends Component<never>>(
  title: string,
  step: C,
  props: PropsOf<C>,
  turns: Turn[],
) {
  test(title, async () => {
    localStorage.clear()
    const Step = step as unknown as Component<Record<string, unknown>>
    const id = title.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    const student = converse(() => <Step {...props} id={id} />)
    for (const [i, turn] of turns.entries()) {
      try {
        await turn.run(student)
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error)
        throw new Error(`Turn ${i + 1}, ${turn.said}: ${reason}`, { cause: error })
      }
    }
  })
}

/** The student answers the question asked, one value per field, in order. */
export const answers = (...values: string[]): Turn => ({
  said: `answers ${values.join(', ')}`,
  run: (student) => student.answer(...values),
})

/** The page shows this text, now or once its feedback has loaded. */
export const shows = (text: string): Turn => ({
  said: `shows "${text}"`,
  run: (student) => student.sees(text),
})

/** The next question is this step, such as `Root`. */
export const asks = (step: unknown): Turn => ({
  said: 'asks the step expected',
  run: async (student) => {
    if ((await student.waiting()) !== step) {
      throw new Error(`another step asks instead: ${await student.prompt()}`)
    }
  },
})

/** Typing this answer, the student can't submit it, and the page says why. */
export const refuses = (answer: string | string[], message: string): Turn => ({
  said: `refuses ${[answer].flat().join(', ')}`,
  run: async (student) => {
    expect(await student.refusal(...[answer].flat())).toContain(message)
  },
})

/** No question is left to answer. */
export const ends = (): Turn => ({
  said: 'ends',
  run: async (student) => {
    const left = await student.waitingCount()
    if (left > 0) throw new Error(`${left} question(s) still wait for an answer`)
  },
})
