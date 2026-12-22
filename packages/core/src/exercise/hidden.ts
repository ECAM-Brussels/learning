import type { StepKey } from './context'

// Symbol.for: a module loaded twice, as by the tests' mocks, still recognises its markers.
const HIDDEN = Symbol.for('learning.hidden')

/** What the server grades with, for a step whose answer the browser never sees (`server$`). */
export type GradeRequest = {
  place: StepKey
  /** The question's data, as the step saves it: without what is hidden. */
  data: Record<string, unknown>
  /** The answer, as its fields hold it. */
  inputs: Record<string, unknown>
  skill?: string
  stepName?: string
  version?: number
  options: { allowResubmissions: boolean; softDelete: boolean }
  /** A teacher's regrade of a saved answer, which grades it without saving anything. */
  regrade?: boolean
}

export type GradeResponse = { correct: boolean; marks?: Record<string, boolean> }

/** The server function that grades a step's answers with what it hides, which the build writes from `server$`. */
export type Grader = (request: GradeRequest) => Promise<GradeResponse>

/** What a question drawn on the server is asked: its data to show, or the grade of an answer to it. */
export type QuestionRequest =
  | { kind: 'render'; params: Record<string, unknown> }
  | ({ kind: 'grade'; params: Record<string, unknown> } & GradeRequest)

type HiddenState<T> =
  /** In the tests, where nothing is built: the value itself, which the step grades with in place. */
  | { value: T }
  /** In the browser's build: a value of the same form, such as `''` for a key, which tells nothing. */
  | { redacted: unknown }
  /** A question's render, in the browser's build: the server function that runs it. */
  | { remote: (request: QuestionRequest) => Promise<unknown> }

/** A value that the build keeps on the server (`server$`). */
export type Hidden<T> = { readonly [HIDDEN]: HiddenState<T> }

/**
 * Keeps a value on the server, out of what the browser receives:
 * a step's answer, such as a multiple choice's, or a question bank's `render`.
 * The build moves it into a server function, which grades the student's answers with it,
 * and gives the browser a value of the same form that tells nothing, such as `''` for a key.
 * Courses may use it: a maintainer reviews each use.
 *
 * In the tests, which run without the build, it is the value itself, which the step grades with in place.
 *
 * @example
 * <MultipleChoice id="capitale" prompt={…} choices={{ a: 'Anvers', b: 'Bruxelles' }} answer={server$('b')} />
 */
export function server$<T>(value: T): Hidden<T> {
  return { [HIDDEN]: { value } }
}

/** What the build writes in the browser's place of `server$(value)`: a value of the same form. */
server$.redacted = (redacted: unknown): Hidden<never> => ({ [HIDDEN]: { redacted } })

/** What the build writes in the browser's place of `server$(render)`: the server function that runs it. */
server$.remote = (remote: (request: QuestionRequest) => Promise<unknown>): Hidden<never> => ({
  [HIDDEN]: { remote },
})

export const isHidden = (value: unknown): value is Hidden<unknown> =>
  typeof value === 'object' && value !== null && HIDDEN in value

/** The hidden value, when the step has it: in the tests, which run without the build. */
export function findHiddenValue<T>(hidden: Hidden<T>): { value: T } | undefined {
  const state = hidden[HIDDEN]
  return 'value' in state ? state : undefined
}

/** What the browser uses in the hidden value's place: the value itself in the tests, else a value that tells nothing. */
function readHidden(hidden: Hidden<unknown>): unknown {
  const state = hidden[HIDDEN]
  if ('value' in state) return state.value
  if ('redacted' in state) return state.redacted
  throw new Error('A question rendered on the server has no value in the browser')
}

/** The server function of a question's render that the build kept on the server. */
export function findRemote(hidden: Hidden<unknown>) {
  const state = hidden[HIDDEN]
  return 'remote' in state ? state.remote : undefined
}

/** A step's props with their hidden values read as the browser has them, and whether any was hidden. */
export function readHiddenProps<T extends object>(props: T): { data: T; hides: boolean } {
  const hidden = Object.entries(props).filter(([, value]) => isHidden(value))
  if (hidden.length === 0) return { data: props, hides: false }
  return {
    data: {
      ...props,
      ...Object.fromEntries(hidden.map(([k, v]) => [k, readHidden(v as Hidden<unknown>)])),
    },
    hides: true,
  }
}
