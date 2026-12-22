import * as v from 'valibot'
import { isAsync, resolveEntries, type InferShape, type RawShape } from './shape'
import type { MaybeAsync } from './stepProps'

/** The schema of an answer to inputs `I`, every input optional until the student fills it in. */
export type AnswerSchema<I extends RawShape> =
  | v.GenericSchema<InferShape<I>, InferShape<I, 'output'>>
  | v.GenericSchemaAsync<InferShape<I>, InferShape<I, 'output'>>

/**
 * The schema of a new answer, async checks included,
 * whose messages are shown to the student until they hold (`useDraft`).
 * Every input is required, unless its schema is `v.optional`, as for a field a step shows only for some data.
 */
export function NewAnswerSchema<I extends RawShape>(inputs: I): AnswerSchema<I> {
  const entries = resolveEntries(inputs)
  // Built from entries that `resolveEntries` can only type as any schema: `ResolveSchema` types them.
  return Object.values(entries).some(isAsync)
    ? v.objectAsync(entries)
    : v.object(entries as Record<string, v.GenericSchema>)
}

/** The issue of a check that couldn't run, such as one whose request to SymAPI failed. */
const uncheckedIssue = (input: unknown) =>
  ({
    kind: 'validation',
    type: 'unchecked',
    input,
    expected: null,
    received: 'unknown',
    message: "Ta réponse n'a pas pu être vérifiée\u00a0: complète-la ou réessaie.",
  }) as const satisfies v.BaseIssue<unknown>

/** Whether a check couldn't run, rather than refused the answer. */
export const isUnchecked = (issue: v.BaseIssue<unknown>) => issue.type === 'unchecked'

/**
 * The answer parsed with the step's schema: at once when no check is async,
 * so that a step without any validates as it is typed.
 * A check that fails to run, such as one whose request to SymAPI fails, refuses the answer with a message,
 * rather than taking the step down while the student types.
 */
export function safeParseAnswer<I extends RawShape>(
  schema: AnswerSchema<I>,
  input: unknown,
): MaybeAsync<v.SafeParseResult<AnswerSchema<I>>> {
  if (!schema.async) return v.safeParse(schema, input)
  return v.safeParseAsync(schema, input).catch((error: unknown) => {
    console.error(error)
    return { success: false, typed: false, output: input, issues: [uncheckedIssue(input)] } as const
  })
}

/** The input an issue is about, by its name: none for an issue about the whole answer. */
export function findInputName(issue: v.BaseIssue<unknown>): string | undefined {
  const key: unknown = issue.path?.[0]?.key
  return typeof key === 'string' ? key : undefined
}

/**
 * The answer without the fields left blank, which are missing rather than unreadable:
 * a field emptied after typing holds `''`.
 */
export function withoutBlanks<T extends Record<string, unknown>>(answer: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(answer).filter(([, value]) => !(typeof value === 'string' && !value.trim())),
  ) as Partial<T>
}
