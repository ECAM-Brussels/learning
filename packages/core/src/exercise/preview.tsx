/* eslint-disable @typescript-eslint/require-await -- The async interface of ExerciseContext, over memory. */
import { query } from '@solidjs/router'
import type { JSX } from '@solidjs/web'
import { createContext, createMemo, createSignal } from 'solid-js'
import type { ExerciseContext, StepContext } from './context'
import type { StoredStep } from './shape'
import type { Turn } from './turns'

/** What a step's fields hold, as its inputs read them: LaTeX for an expression, keys for choices. */
type PreviewAnswer = Record<string, unknown>

export type PreviewStore = {
  context: ExerciseContext
  /** What the student does next, of the turns: the step it names takes it as soon as it waits. */
  next: () => PreviewAction | undefined
  /**
   * Takes this turn for a step, unless another step took it already,
   * such as the same step asked again in its own feedback, while `next` still gives it.
   */
  take: (turn: PreviewAction) => boolean
}

/** A turn in which the student acts: the others check the page, and a preview passes them. */
export type PreviewAction = Extract<Turn, { word: 'answers' | 'asksHelp' }>

export const PreviewContext = createContext<PreviewStore | null>(null)

type Sequence = Record<number, Record<number, StoredStep>>

let previews = 0

/** A context that keeps answers in memory, saving nothing: a preview's, or a step's help's. */
export function createMemoryContext(): ExerciseContext {
  // Each preview caches under its own name: the router keeps a query's results between pages.
  const name = `preview-${++previews}`
  const sequences = new Map<string, Sequence>()
  const makeKey = (ctx: { url: string; sequenceId: string }) => `${ctx.url}:${ctx.sequenceId}`
  const ensureSequence = (ctx: { url: string; sequenceId: string }) => {
    const key = makeKey(ctx)
    if (!sequences.has(key)) sequences.set(key, {})
    return sequences.get(key)!
  }
  return {
    fetchSequence: query(
      async (ctx: Omit<StepContext, 'position' | 'sequencePosition'>) =>
        structuredClone(sequences.get(makeKey(ctx)) ?? {}),
      `${name}-sequence`,
    ),
    getProgress: query(async (ctx: Omit<StepContext, 'position' | 'sequencePosition'>) => {
      const progress: Record<number, boolean | null> = {}
      for (const [position, steps] of Object.entries(sequences.get(makeKey(ctx)) ?? {})) {
        const answered = Object.values(steps).filter((step) => step.submitted)
        if (answered.length === 0) progress[+position] = null
        else if (answered.some((step) => step.correct === false)) progress[+position] = false
        else if (answered.some((step) => step.correct == null)) progress[+position] = null
        else progress[+position] = true
      }
      return progress
    }, `${name}-progress`),
    saveStep: async (ctx, step) => {
      const sequence = ensureSequence(ctx)
      sequence[ctx.sequencePosition] ??= {}
      sequence[ctx.sequencePosition]![ctx.position] = structuredClone(step)
    },
    reset: async (ctx) => {
      const sequence = ensureSequence(ctx)
      const first = sequence[ctx.sequencePosition]?.[0]
      sequence[ctx.sequencePosition] = first
        ? { 0: { ...first, state: {}, submitted: false, correct: undefined } }
        : {}
    },
  }
}

/**
 * Shows the exercise inside as it is after the given answers, without saving anything:
 * answers are kept in memory, until the page is left, so that the reader can go on answering.
 * Each is graded by the step itself, as a student's would be,
 * and steps inside are left out of the page's list of exercises.
 *
 * `turns` are those of a conversation, as `testConversation` reads them:
 * each `answers(Step, …)` waits for that step to ask, and `asksHelp(Step)` opens its help (« Aide »),
 * while the turns that check the page (`asks`, `shows`, `refuses`, `ends`) are passed,
 * so that a script tested beside its step shows as it is checked.
 * A turn naming a step that isn't asked stops the preview there, rather than answer another step.
 *
 * @example
 * // Factor after a wrong answer, then a wrong root: its remediation waits for another root.
 * <Preview turns={[answers(Factor, '(x+2)(x+3)'), answers(Root, '1')]}>
 *   <Factor id="factor-wrong-root" expr="x^2 - 5x + 6" />
 * </Preview>
 */
export function Preview(props: { turns?: Turn[]; children: JSX.Element }) {
  const [taken, setTaken] = createSignal(0, { name: 'preview-taken' })
  const actions = createMemo(
    () =>
      (props.turns ?? []).filter(
        (turn): turn is PreviewAction => turn.word === 'answers' || turn.word === 'asksHelp',
      ),
    { name: 'preview-actions' },
  )
  const claimed = new WeakSet<PreviewAction>()
  const store: PreviewStore = {
    context: createMemoryContext(),
    next: () => actions()[taken()],
    take: (turn) => {
      if (claimed.has(turn)) return false
      claimed.add(turn)
      // After the flush of the effect that took it, which read `next`: it isn't that effect's to settle.
      queueMicrotask(() => setTaken((n) => n + 1))
      return true
    },
  }
  return <PreviewContext value={store}>{props.children}</PreviewContext>
}

/**
 * A turn's answer as a step takes it, as `converse` types it into its fields:
 * a single value for its single field, a point's coordinates separated by semicolons,
 * and the choices to tick, by their keys separated by commas or by the text of one.
 * Choices are ticked in the step's form, whose `onChange` stores them as the step reads them,
 * and also given as their keys to a field that holds a list of them;
 * `unknown` lists the values that name no choice.
 * A choice's text is matched as it shows, a formula's LaTeX without its markup (`asRendered`).
 */
function readTurnAnswer(
  answer: string | Record<string, string>,
  inputs: Record<string, unknown>,
  form: HTMLFormElement | null,
): { values: PreviewAnswer; ticks: HTMLInputElement[]; unknown: string[] } {
  const names = Object.keys(inputs)
  const typed = typeof answer === 'string' ? { [names[0] ?? '']: answer } : answer
  const values: PreviewAnswer = {}
  const ticks: HTMLInputElement[] = []
  const unknown: string[] = []
  for (const [name, value] of Object.entries(typed)) {
    const type = (inputs[name] as { type?: string } | undefined)?.type
    const choices = Array.from(
      form?.querySelectorAll<HTMLInputElement>(`input[data-choice][data-field="${name}"]`) ?? [],
    )
    if (choices.length === 0) {
      values[name] = type === 'tuple' ? value.split(';').map((part) => Number(part.trim())) : value
      continue
    }
    const keys = value.split(',').map((key) => key.trim())
    const label = (choice: HTMLInputElement) => choice.closest('label')?.textContent ?? ''
    const holding = choices.filter((choice) =>
      asRendered(label(choice)).includes(asRendered(value)),
    )
    const ticked = keys.every((key) => choices.some((choice) => choice.dataset.choice === key))
      ? choices.filter((choice) => keys.includes(choice.dataset.choice ?? ''))
      : choices.filter((choice) => asRendered(label(choice)) === asRendered(value))
    const chosen = ticked.length > 0 ? ticked : holding.length === 1 ? holding : []
    if (chosen.length === 0) unknown.push(value)
    ticks.push(...chosen)
    if (type === 'array') values[name] = chosen.map((choice) => choice.dataset.choice ?? '')
  }
  return { values, ticks, unknown }
}

/**
 * `readTurnAnswer` once the form shows the choices it names, enabled:
 * a formula in a choice's label may show after the step settles.
 * Read again whenever the form changes, for `timeout` milliseconds at most.
 */
export function waitForTurnAnswer(
  answer: string | Record<string, string>,
  inputs: Record<string, unknown>,
  form: HTMLFormElement | null,
  timeout = 10_000,
): Promise<ReturnType<typeof readTurnAnswer>> {
  const read = () => readTurnAnswer(answer, inputs, form)
  const isReady = (result: ReturnType<typeof read>) =>
    result.unknown.length === 0 && result.ticks.every((tick) => !tick.disabled)
  const first = read()
  if (!form || isReady(first)) return Promise.resolve(first)
  return new Promise((resolve) => {
    const finish = () => {
      observer.disconnect()
      clearTimeout(timer)
      resolve(read())
    }
    const observer = new MutationObserver(() => {
      if (isReady(read())) finish()
    })
    observer.observe(form, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    })
    const timer = setTimeout(finish, timeout)
  })
}

/**
 * Text as it shows, a formula as KaTeX writes it, `u = x^{2}` as `u=x2`:
 * spaces, braces, backslashes, `^` and `_` left out, and the commands that only lay out.
 */
const asRendered = (text: string) =>
  text
    .replace(/\\(?:d?frac|left|right|displaystyle|mathrm|[,;!])/g, '')
    .replace(/[\s{}\\^_\u200b]/g, '')
