import {
  createEffect,
  createMemo,
  createOptimisticStore,
  isHydrating,
  onSettled,
  refresh,
  useContext,
  type Accessor,
} from 'solid-js'
import * as v from 'valibot'
import { isAnotherStep, migrateSaved } from '../migrate'
import { PreviewContext } from '../preview'
import { fetchSavedSequence } from '../sequenceAnswers'
import { isDrawn, type StepSchema, type TypesOf } from '../stepProps'
import { StoredStep } from '../storedStep'
import type { StepPlace } from './place'
import type { ParsedStep, StepBodyProps } from './props'

/** Compares parsed objects by content: each refetch parses new ones. */
const sameJSON = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * The step as saved, from the source of truth (the database, or `localStorage` for a guest),
 * layered over its props, which may hold what can't be saved, such as JSX.
 */
export function useSavedStep<S extends StepSchema, B, A>(
  props: Pick<
    StepBodyProps<S, B, A>,
    'schema' | 'data' | 'generate' | 'onChange' | 'name' | 'migrations'
  >,
  { sequenceContext, stepContext }: StepPlace,
  exerciseData: Accessor<TypesOf<S>['dataInput']>,
) {
  const preview = useContext(PreviewContext)
  const schema = () => StoredStep<S['data'], S['inputs']>(props.schema.data, props.schema.inputs)
  const all = createMemo(
    async () => {
      const seq = sequenceContext()
      if (preview) return (await preview.context.fetchSequence(seq)) ?? {}
      return fetchSavedSequence(seq)
    },
    { name: 'all' },
  )
  // A step the server rendered hydrates with the answers the server found, without a guest's, which their browser holds:
  // read them again once hydrated. Registered on both sides: on the server, `onSettled` takes a hydration key.
  const hydrating = isHydrating()
  onSettled(() => {
    if (hydrating) void refresh(all)
  })
  /**
   * The saved row, as the step's current version saves it,
   * or none when it is an answer to another exercise, which a page put in this one's place.
   */
  const fetched = createMemo(
    () => {
      const row = all()[stepContext().sequencePosition]?.[stepContext().position]
      if (!row || isAnotherStep(row, props.name)) return null
      return migrateSaved(props.migrations, row)
    },
    // Migrating makes a new object: the same content keeps the previous one, which the store and the draft are built from.
    { name: 'step-fetched', equals: sameJSON },
  )
  /**
   * Whether the question shown is the one saved with the answer:
   * data drawn by a function, or the question a generated sequence drew for this position.
   * Data written in the source comes from it instead, so that a fix to it shows.
   */
  const isGenerated = () =>
    isDrawn(props) || (stepContext().generated && stepContext().position === 0)
  const parseStored = (): ParsedStep<S> =>
    v.parse(schema(), {
      state: {},
      ...(fetched() ?? {}),
      data: {
        ...exerciseData(),
        ...(isGenerated() ? (fetched()?.data as object | undefined) : {}),
      },
    })
  const [step, setStep] = createOptimisticStore(parseStored, {} as never)
  /**
   * The step as saved, parsed apart from the store: its data and answer are what `prompt`, `grade` and `feedback` receive,
   * plain objects rather than the store's proxies,
   * which can't be read after an `await` while the step is refetched, and left formulas empty.
   */
  const stored = createMemo(parseStored, {
    name: 'step-stored',
    // The same content keeps the previous objects, so that what `feedback` computes from them doesn't run again.
    equals: sameJSON,
  })
  /**
   * Data written in the source, parsed without waiting for the saved answer, which only generated data comes from:
   * the prompt, and what it asks the CAS, then start while the answer is fetched.
   */
  const sourceData = createMemo(
    (): ParsedStep<S>['data'] => v.parse(schema().entries.data, exerciseData()),
    {
      name: 'step-source-data',
      equals: sameJSON,
    },
  )

  createEffect(
    () => [all(), stepContext().sequencePosition, props.onChange] as const,
    ([all, sequencePosition, onChange]) => {
      onChange?.(all[sequencePosition] ?? {})
    },
  )

  return {
    fetched,
    /** The store of the step, which the page reads and resets: it only changes what changed. */
    step,
    setStep,
    stored,
    /** The question's data, parsed. */
    data: () => (isGenerated() ? stored().data : sourceData()),
    /**
     * The saved answer, parsed, as `feedback` and what follows the step take it once it is submitted.
     * Its schema is partial, since a step is saved unanswered when seen,
     * but a submitted answer gives every input its step requires.
     */
    answer: () => stored().state as TypesOf<S>['inputs'],
  }
}

export type SavedStep<S extends StepSchema> = ReturnType<typeof useSavedStep<S, unknown, unknown>>
