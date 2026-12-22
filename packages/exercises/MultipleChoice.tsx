import { Attempt, Markdown } from '@learning/components'
import { createRandom, createStep, omitFromJSON, StepContext, type Hidden } from '@learning/core'
import type { JSX } from '@solidjs/web/jsx-runtime'
import { createMemo, For, useContext, type ComponentProps } from 'solid-js'
import * as v from 'valibot'

function convertToSet<const T extends string>(selection: T[]) {
  const selectionSet = new Set(selection)
  return Object.assign(selectionSet, {
    equals: (other: T[]) => selectionSet.symmetricDifference(new Set(other)).size === 0,
  })
}
type SpecialSet<T extends string> = ReturnType<typeof convertToSet<T>>

function Options<T extends v.GenericSchema<string>>(schema: T) {
  return v.union([
    v.map(
      schema,
      v.custom<JSX.Element>(() => true),
    ),
    v.pipe(
      v.record(
        schema,
        v.custom<JSX.Element>(() => true),
      ),
      v.transform((record) => new Map(Object.entries(record))),
    ),
  ])
}

type Options<K extends string> = Record<K, JSX.Element>

const common = {
  prompt: omitFromJSON(v.custom<JSX.Element>(() => true)),
  choices: omitFromJSON(Options(v.string())),
  shuffle: v.optional(v.boolean(), false),
  /** Whether one choice is picked, with radio buttons: by default, when `answer` is a single key. */
  single: v.optional(v.boolean()),
  /** Whether the prompt and the choices, given as text, are Markdown, with maths between `$`, as a question drawn on the server gives them. */
  markdown: v.optional(v.boolean(), false),
}

const _MultipleChoice = createStep({
  name: 'MultipleChoice',
  // Trying every choice ends on the right one: the wrong ones are kept, so that mastery (`getMyMastery`) can tell.
  options: { softDelete: true },
  schema: {
    // The question is checked after the union, whose own error would hide its message.
    data: v.pipe(
      v.union([
        // Each member also lists the other's key as `undefined`, so that both keys are common to the union
        // and TypeScript can still type a `grade` callback inside `createDerivedStep`.
        v.object({
          ...common,
          answer: v.union([v.string(), v.array(v.string())]),
          grade: v.optional(v.undefined()),
        }),
        v.object({
          ...common,
          answer: v.optional(v.undefined()),
          grade: omitFromJSON(v.custom<(sel: SpecialSet<string>) => boolean>(() => true)),
        }),
      ]),
      v.check(
        ({ prompt }) =>
          prompt !== null && prompt !== undefined && typeof prompt !== 'boolean' && prompt !== '',
        'A multiple choice needs its question in prompt, even after a message of the coach',
      ),
    ),
    inputs: { selection: v.array(v.string()) },
  },
  // Nothing ticked is an answer too, which the student can submit.
  initialState: () => ({ selection: [] }),
  // `answer={server$('b')}` keeps the answer on the server, which grades the answers:
  // the build renames the choices' keys and mixes their order, so that neither tells it.
  hidden: {
    fields: ['answer'],
    keysOf: 'choices',
    grade: (ctx) => convertToSet(ctx.inputs.selection).equals([ctx.hidden.answer ?? []].flat()),
  },
  grade(ctx) {
    const selection = convertToSet(ctx.inputs.selection)
    const { answer, grade } = ctx.data
    return grade ? grade(selection) : selection.equals([answer].flat())
  },
  prompt: (ctx) => {
    const step = useContext(StepContext)
    const single = () => ctx.data.single ?? typeof ctx.data.answer === 'string'
    const group = () => {
      const s = step?.()
      return `multiple-choice:${s?.url}:${s?.sequenceId}:${s?.sequencePosition}:${s?.position}`
    }
    const entries = createMemo(() => {
      const entries = Array.from(ctx.data.choices.entries())
      if (!ctx.data.shuffle) return entries
      // Seeded so that the order survives reloads and matches the read-only copy in the feedback.
      const seed = `${step?.().sequenceId}:${step?.().sequencePosition}:${entries.map(([k]) => k)}`
      return createRandom(seed).shuffle(entries)
    })
    const markdown = (content: JSX.Element) =>
      ctx.data.markdown && typeof content === 'string' ? <Markdown value={content} /> : content
    return (
      <>
        {markdown(ctx.data.prompt)}
        <Choices
          entries={(entries() as [string, JSX.Element][]).map(
            ([key, content]) => [key, markdown(content)] as const,
          )}
          single={single()}
          group={group()}
          selection={ctx.draft.current.selection}
          readOnly={ctx.draft.readOnly}
          onChange={(selection) => ctx.draft.set('selection', selection)}
        />
      </>
    )
  },
})

/**
 * Choices to pick, as buttons, inside a step's `Attempt`: one with radio buttons when `single`, else any.
 * Their input is `data-field` `field`, `selection` by default, whose value is the keys picked.
 */
export function Choices(props: {
  entries: readonly (readonly [string, JSX.Element])[]
  single: boolean
  /** The radio buttons' name, the same for every copy of a step so that they read as one question. */
  group: string
  selection: string[] | undefined
  readOnly: boolean
  onChange: (selection: string[]) => void
  field?: string
}) {
  return (
    <div class="my-4 flex flex-wrap gap-4">
      <Attempt class="flex-wrap justify-start">
        <For each={props.entries} keyed={([name]) => name}>
          {(entry) => (
            <label class="rounded-md border border-slate-100 p-2 px-4 text-slate-800 shadow-sm hover:bg-slate-50 has-checked:border-blue-200 has-checked:bg-blue-50 has-checked:text-sky-700">
              <input
                type={props.single ? 'radio' : 'checkbox'}
                name={props.single ? props.group : undefined}
                data-field={props.field ?? 'selection'}
                data-choice={entry()[0]}
                class="mr-2"
                disabled={props.readOnly}
                checked={props.selection?.includes(entry()[0])}
                onChange={(event) => {
                  const [name] = entry()
                  if (props.single) return props.onChange([name])
                  const previous = new Set(props.selection ?? [])
                  if (event.currentTarget.checked) previous.add(name)
                  else previous.delete(name)
                  props.onChange(Array.from(previous))
                }}
              />
              {entry()[1]}
            </label>
          )}
        </For>
      </Attempt>
    </div>
  )
}

type MultipleChoiceProps<K extends string> = Omit<
  ComponentProps<typeof _MultipleChoice>,
  'prompt' | 'choices' | 'answer' | 'grade' | 'shuffle'
> & {
  /** The question, never empty, even after a coach's message. */
  prompt: JSX.Element
  /** The choices, each named by a key, and shown as text or JSX, such as `{ A: 'Oui', B: 'Non' }`. */
  choices: Options<K>
  /** Whether to mix the choices, in the same order on every visit. */
  shuffle?: boolean
} & (
    | {
        /**
         * The key of the right choice, or the keys of all right choices.
         * `server$` keeps it on the server, which then grades the answers: `answer={server$('B')}`.
         */
        answer: K | K[] | Hidden<K | K[]>
        grade?: undefined
      }
    | {
        answer?: undefined
        /** Whether the selection, a set of keys with `equals`, is right, for a correction `answer` can't express. */
        grade: (sel: SpecialSet<K>) => boolean
      }
  )

type MultipleChoiceComponent = {
  <K extends string>(props: MultipleChoiceProps<K>): JSX.Element
  (props: ComponentProps<typeof _MultipleChoice>): JSX.Element
} & Pick<typeof _MultipleChoice, 'config'>

/**
 * A multiple choice question.
 * `choices` names each choice with a key, and `answer` gives the right key:
 * a single key shows radio buttons, a list shows checkboxes, all of which must be ticked.
 * `shuffle` mixes the choices, in the same order on every visit.
 * `single` shows radio buttons when `grade` decides, as when several choices are right but one is picked.
 * Prefer `answer` over `grade`: tests can check the answer without rendering.
 *
 * @example
 * <MultipleChoice
 *   id="derivee"
 *   prompt={<p>Quelle fonction est égale à sa dérivée ?</p>}
 *   choices={{ A: tex`x^2`, B: tex`e^x`, C: tex`\ln x` }}
 *   answer="B"
 *   shuffle
 * />
 * // Several right choices, as checkboxes:
 * <MultipleChoice id="paires" prompt={<p>Lesquelles sont paires ?</p>}
 *   choices={{ a: tex`x^2`, b: tex`x^3`, c: tex`\cos x` }} answer={['a', 'c']} />
 */
export const MultipleChoice: MultipleChoiceComponent = _MultipleChoice
