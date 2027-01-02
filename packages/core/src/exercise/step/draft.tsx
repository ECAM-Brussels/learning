import {
  Boundary,
  cn,
  MathField,
  preloadMathLive,
  QuantityField,
  VectorField,
} from '@learning/components'
import { dynamic, type JSX } from '@solidjs/web'
import { mapValues } from 'es-toolkit'
import {
  createMemo,
  createSignal,
  createStore,
  isPending,
  latest,
  snapshot,
  useContext,
  type Accessor,
} from 'solid-js'
import type * as v from 'valibot'
import { findInputName, NewAnswerSchema, safeParseAnswer, withoutBlanks } from '../answer'
import { Choices } from '../Choices'
import { StepContext } from '../context'
import { findChoiceLabels } from '../fields'
import { CustomSchemas } from '../schemas'
import { isAsync, type RawShape } from '../shape'
import type { StepProps, StepSchema } from '../stepProps'
import type { Draft, StepBodyProps } from './props'
import type { SavedStep } from './saved'

type FieldKind = 'expr' | 'quantity' | 'vector2' | 'vector3' | 'text'

/** The field an input is entered in, from its schema or the one its pipe starts with. */
export function findFieldKind(schema: RawShape[string]): FieldKind {
  if (typeof schema === 'string') return findFieldKind(CustomSchemas[schema])
  if (schema === CustomSchemas.expr) return 'expr'
  if (schema === CustomSchemas.quantity) return 'quantity'
  if (schema === CustomSchemas.vector2) return 'vector2'
  if (schema === CustomSchemas.vector3) return 'vector3'
  if ('wrapped' in schema) return findFieldKind(schema.wrapped as RawShape[string])
  const base = 'pipe' in schema ? (schema.pipe as readonly unknown[])[0] : undefined
  return base ? findFieldKind(base as RawShape[string]) : 'text'
}

const fieldComponents = {
  expr: MathField,
  quantity: QuantityField,
  vector2: VectorField,
  vector3: VectorField,
  text: 'input',
} as const satisfies Record<FieldKind, unknown>

/** Starts loading MathLive if the step's inputs are entered in math fields, before its prompt shows them. */
export function preloadFields(inputs: RawShape) {
  if (Object.values(inputs).some((schema) => findFieldKind(schema) !== 'text')) preloadMathLive()
}

const fieldDimensions: Partial<Record<FieldKind, number>> = { vector2: 2, vector3: 3 }

/**
 * What a field shows of a saved answer: the form it was saved in, such as the LaTeX of an
 * expression or a quantity, rather than the object its schema reads it into.
 */
function savedForm(value: unknown): string {
  if (value === undefined || value === null) return ''
  const saved: unknown = JSON.parse(JSON.stringify(value))
  return typeof saved === 'string' ? saved : JSON.stringify(saved)
}

/**
 * What the student enters before submitting, validated as they type, and the fields they enter it in.
 * The draft holds what the fields hold, such as LaTeX rather than expressions.
 */
export function useDraft<S extends StepSchema, B, A>(
  props: Pick<StepBodyProps<S, B, A>, 'schema' | 'initialState'>,
  saved: SavedStep<S>,
  canSubmit: Accessor<boolean>,
) {
  const { step } = saved
  const [state, setState] = createStore<Draft<S>>(
    () => ({
      // From the store, which only changes what changed: a new object at each refetch
      // would reset the draft, and lose what the student is typing.
      ...props.initialState?.(snapshot(step.data)),
      // An answer's JSON is what its fields hold.
      ...(JSON.parse(JSON.stringify(step.state)) as Draft<S>),
    }),
    {} as never,
  )
  const answerSchema = () => NewAnswerSchema(props.schema.inputs)
  const validation = createMemo(
    () => {
      // A copy, read before parsing: async checks run after an await, where the store isn't tracked.
      const draft = JSON.parse(JSON.stringify(state)) as Record<string, unknown>
      return safeParseAnswer(answerSchema(), withoutBlanks(draft))
    },
    { name: 'step-validation' },
  )

  /** The fields the student has left, or every field once they try to submit: only then is an unreadable value pointed out. */
  const [left, setLeft] = createSignal<ReadonlySet<string>>(new Set(), {
    name: 'step-fields-left',
  })
  /**
   * Whether the student is told of an issue: a check the step adds to an input, as soon as it fails,
   * or a value that can't be read, such as an expression left incomplete, once they leave its field.
   * A field left empty only keeps the answer from being submitted.
   */
  const isShown = (issue: v.BaseIssue<unknown>) => {
    if (issue.kind === 'validation') return true
    const name = findInputName(issue)
    return name !== undefined && issue.input !== undefined && left().has(name)
  }
  const shownIssues = () => (validation().issues ?? []).filter(isShown)
  /**
   * Whether a field is pointed out, while the step waits for an answer.
   * As the issues last settled: reading them as checks ask the CAS would hide the field the student types in.
   */
  const isInvalid = (name: string) =>
    canSubmit() && latest(shownIssues).some((issue) => findInputName(issue) === name)

  const context = useContext(StepContext)
  /** The radio buttons' name, the same for every copy of a step so that they read as one question. */
  const group = (name: string) => {
    const s = context?.()
    return `${name}:${s?.url}:${s?.sequenceId}:${s?.sequencePosition}:${s?.position}`
  }

  const fields = createMemo(() =>
    mapValues<S['inputs'], keyof S['inputs'] & string, JSX.Element>(
      props.schema.inputs,
      (schema, name) => {
        const labels = findChoiceLabels(schema)
        if (labels)
          return (
            <Choices
              entries={Object.entries(labels).map(([key, label]) => [
                key,
                typeof label === 'string' ? label : label(),
              ])}
              single
              unmarked
              group={group(name)}
              field={name}
              selection={state[name] === undefined ? [] : [state[name]]}
              readOnly={!canSubmit()}
              onChange={([key]) => {
                setState((s) => {
                  ;(s as Record<string, unknown>)[name] = key
                })
              }}
            />
          )
        const kind = findFieldKind(schema)
        const Field = dynamic(() => fieldComponents[kind])
        return (
          <Boundary>
            {/* Every field built from the schema is pointed out alike when its value can't be read. */}
            <span
              class={cn('inline-block rounded-md', isInvalid(name) && 'ring-2 ring-amber-400')}
              data-invalid={isInvalid(name) || undefined}
              onFocusOut={() => setLeft((names) => new Set(names).add(name))}
            >
              <Field
                dimension={fieldDimensions[kind]}
                class="rounded-md border border-slate-300 bg-white"
                name={name}
                value={savedForm(saved.answer()[name])}
                onInput={(e: { currentTarget: { value: string } }) => {
                  setState((s) => {
                    // A field built from the schema holds text, which its input's schema reads.
                    ;(s as Record<string, unknown>)[name] = e.currentTarget.value
                  })
                }}
                readonly={!canSubmit()}
              />
            </span>
          </Boundary>
        )
      },
    ),
  )

  const promptState = {
    get saved() {
      return saved.answer()
    },
    get current() {
      return state
    },
    set: (key, value) => {
      setState((s) => {
        s[key] = value instanceof Function ? value(s[key]) : value
      })
    },
    get correct() {
      return step.correct
    },
    get readOnly() {
      return !canSubmit()
    },
  } satisfies Parameters<StepProps<S, B, A>['prompt']>[0]['draft']

  /** An input's value and how to change it, for a field of the prompt's own, `<PointInput {...ctx.bind('attempt')} />`. */
  const bind = ((name: string) => ({
    get value() {
      return (state as Record<string, unknown>)[name]
    },
    onChange: (value: unknown) => {
      setState((s) => {
        ;(s as Record<string, unknown>)[name] = value
      })
    },
    get readOnly() {
      return !canSubmit()
    },
  })) as Parameters<StepProps<S, B, A>['prompt']>[0]['bind']

  return {
    state,
    answerSchema,
    validation,
    isValid: () => validation().success,
    /** The messages of the checks the draft fails, which the student sees until they hold. */
    messages: () => [...new Set(shownIssues().map((issue) => issue.message))],
    /** Points out every unreadable value, as when the student tries to submit. */
    leaveAll: () => setLeft(new Set(Object.keys(props.schema.inputs))),
    /** Whether a check that asks the CAS is still running on the draft. */
    isChecking: () => isAsync(answerSchema()) && isPending(validation),
    fields,
    promptState,
    bind,
  }
}

export type StepDraft<S extends StepSchema> = ReturnType<typeof useDraft<S, unknown, unknown>>
