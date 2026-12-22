import { Boundary, MathField, QuantityField, VectorField } from '@learning/components'
import { dynamic, type JSX } from '@solidjs/web'
import { mapValues } from 'es-toolkit'
import { createMemo, createStore, isPending, snapshot, type Accessor } from 'solid-js'
import { CustomSchemas } from '../schemas'
import { isAsync, issueMessages, NewAnswerSchema, safeParseAnswer, type RawShape } from '../shape'
import type { StepProps, StepSchema } from '../stepProps'
import type { Draft, StepBodyProps } from './props'
import type { SavedStep } from './saved'

type FieldKind = 'expr' | 'quantity' | 'vector2' | 'vector3' | 'text'

/** The field an input is entered in, from its schema or the one its pipe starts with. */
function findFieldKind(schema: RawShape[string]): FieldKind {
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
      const draft: unknown = JSON.parse(JSON.stringify(state))
      return safeParseAnswer(answerSchema(), draft)
    },
    { name: 'step-validation' },
  )

  const fields = createMemo(() =>
    mapValues<S['inputs'], keyof S['inputs'] & string, JSX.Element>(
      props.schema.inputs,
      (schema, name) => {
        const kind = findFieldKind(schema)
        const Field = dynamic(() => fieldComponents[kind])
        return (
          <Boundary>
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
  } satisfies Parameters<StepProps<S, B, A>['prompt']>[0]['state']

  return {
    state,
    answerSchema,
    validation,
    isValid: () => validation().success,
    /** The messages of the checks the draft fails, which the student sees until they hold. */
    checkMessages: () => issueMessages(validation().issues),
    /** Whether a check that asks the CAS is still running on the draft. */
    isChecking: () => isAsync(answerSchema()) && isPending(validation),
    fields,
    promptState,
  }
}

export type StepDraft<S extends StepSchema> = ReturnType<typeof useDraft<S, unknown, unknown>>
