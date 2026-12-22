import { mapValues } from 'es-toolkit'
import * as v from 'valibot'
import type { Expression } from '../expr'
import { CustomSchemas } from './schemas'
import type { MaybeAsync } from './stepProps'

/* eslint-disable @typescript-eslint/no-explicit-any -- Valibot's generics: with unknown or GenericSchema, a step's types lose the keys of its data and inputs. */
type ResolveSchema<T> =
  T extends v.BaseSchema<any, any, any>
    ? T
    : // An input's async checks don't change its types: it is typed as the sync schema it is once read.
      T extends v.BaseSchemaAsync<infer I, infer O, infer Issue>
      ? v.BaseSchema<I, O, Issue>
      : T extends keyof CustomSchemas
        ? CustomSchemas[T] extends v.BaseSchema<any, any, any>
          ? CustomSchemas[T]
          : CustomSchemas[T] extends v.BaseSchemaAsync<infer I, infer O, infer Issue>
            ? v.BaseSchema<I, O, Issue>
            : never
        : never

export type RawShape = Record<
  string,
  v.BaseSchema<any, any, any> | v.BaseSchemaAsync<any, any, any> | keyof CustomSchemas
>
type ObjectLikeSchema = v.GenericSchema<Record<string, unknown>, Record<string, unknown>>
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * Anything that describes an object:
 *
 * - a raw shape, e.g. `{ a: 'number', b: v.string() }`, wrapped in `v.object` for you
 * - a full valibot schema producing an object, e.g. `v.union([...])` or `v.variant('type', [...])`
 * - an array of raw shapes, shorthand for `v.union([v.object(...), v.object(...)])`
 */
export type Shape = RawShape | ObjectLikeSchema | readonly [RawShape, ...RawShape[]]

type RawObjectSchema<T extends RawShape> = v.ObjectSchema<
  { [K in keyof T]: ResolveSchema<T[K]> },
  undefined
>

type ResolveShape<T> = T extends ObjectLikeSchema
  ? T
  : T extends readonly RawShape[]
    ? v.UnionSchema<
        { [K in keyof T]: T[K] extends RawShape ? RawObjectSchema<T[K]> : never },
        undefined
      >
    : T extends RawShape
      ? RawObjectSchema<T>
      : never

export type InferShape<T, U extends 'input' | 'output' = 'input'> = U extends 'output'
  ? v.InferOutput<ResolveShape<T>>
  : v.InferInput<ResolveShape<T>>

/**
 * The schema of a shape, typed as a plain `GenericSchema` so that TypeScript
 * still knows it is a schema while `T` is generic (e.g. inside `Step`).
 */
export type ShapeSchema<T> = v.GenericSchema<InferShape<T>, InferShape<T, 'output'>>

function isSchema(value: unknown): value is v.GenericSchema {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { kind?: unknown }).kind === 'schema' &&
    typeof (value as { '~run'?: unknown })['~run'] === 'function'
  )
}

type AnySchema = v.GenericSchema | v.GenericSchemaAsync

export const isAsync = (schema: unknown) => (schema as { async?: boolean }).async === true

function resolveEntries(rawSchema: RawShape) {
  return Object.fromEntries(
    Object.entries(rawSchema).map(([key, value]) => [
      key,
      typeof value === 'string' && Object.keys(CustomSchemas).includes(value)
        ? CustomSchemas[value]
        : value,
    ]),
  ) as Record<string, AnySchema>
}

/**
 * An input's schema without its async checks, such as `isPolynomial` asked to the CAS,
 * to read a saved answer: the checks validated it when it was submitted,
 * and one added since must not make it unreadable.
 * An async input is a pipe of a sync schema, sync actions and async checks.
 */
function withoutAsyncChecks(schema: AnySchema): v.GenericSchema {
  if (!isAsync(schema)) return schema as v.GenericSchema
  const pipe = (schema as { pipe?: readonly AnySchema[] }).pipe
  const [base, ...actions] = pipe ?? []
  const kept = actions.filter(
    (a) => !(isAsync(a) && (a as { kind?: string }).kind === 'validation'),
  )
  if (!base || isAsync(base) || kept.some(isAsync)) {
    throw new Error('An async input must pipe a sync schema into async checks (v.checkAsync)')
  }
  return v.pipe(base as v.GenericSchema, ...(kept as never[]))
}

/** The schema whose shape is that of `rawSchema`, async checks left out (`withoutAsyncChecks`). */
function RawObjectSchema<T extends RawShape>(rawSchema: T) {
  const entries = mapValues(resolveEntries(rawSchema), withoutAsyncChecks)
  return v.object(entries as { [K in keyof T]: ResolveSchema<T[K]> })
}

/**
 * A step's data, `shape`, with its `variable` filled in once: the one given,
 * or else the only unknown of the expression in `field`, which is in this variable.
 * Data saved before a step took a variable reads as it did then: in `x` when it is a constant,
 * or when `x` is one of several unknowns, such as `x^2 + x + C`.
 * Other data with several unknowns needs its variable, and is refused without it.
 *
 * @example
 * schema: {
 *   data: withVariable({ f: 'expr' }, 'f'), // ctx.data.variable: 't' for f = '\\sin(3t)'
 *   inputs: { attempt: 'expr' },
 * }
 */
export function withVariable<T extends RawShape>(shape: T, field: keyof T & string) {
  return v.pipe(
    v.object({
      ...RawObjectSchema(shape).entries,
      /** The variable of the expression, needed when it has other unknowns. */
      variable: v.optional(v.string()),
    }),
    v.rawTransform(({ dataset: { value }, addIssue, NEVER }) => {
      const e = value[field] as Expression<'output'>
      const unknowns = e.unknowns()
      const variable =
        e.variable(value.variable) ??
        (unknowns.length === 0 || unknowns.includes('x') ? 'x' : undefined)
      if (variable === undefined) {
        addIssue({
          message: `Name the variable of ${e.toString()}: it has the unknowns ${unknowns.join(', ')}`,
        })
        return NEVER
      }
      return { ...value, variable }
    }),
  )
}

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

export function ShapeSchema<T extends Shape>(shape: T): ShapeSchema<T> {
  if (isAsync(shape)) throw new Error('Async checks are for inputs, not data')
  if (isSchema(shape)) return shape
  if (Array.isArray(shape)) return v.union(shape.map(RawObjectSchema))
  return RawObjectSchema(shape as RawShape)
}

/**
 * A step's saved row as any step saves it, before its own schema reads it (`StoredStep`):
 * what a guest's browser keeps, and what the server accepts from a browser.
 */
export const SavedRow = v.object({
  skill: v.nullish(v.string()),
  stepName: v.nullish(v.string()),
  version: v.nullish(v.pipe(v.number(), v.integer(), v.minValue(1))),
  data: v.record(v.string(), v.unknown()),
  state: v.record(v.string(), v.unknown()),
  submitted: v.optional(v.boolean()),
  correct: v.nullish(v.boolean()),
})

export function StoredStep<D extends Shape, I extends RawShape>(data: D, inputs: I) {
  return v.object({
    skill: v.nullish(v.string(), undefined),
    data: ShapeSchema(data),
    state: v.partial(RawObjectSchema(inputs)),
    submitted: v.optional(v.boolean(), false),
    correct: v.pipe(
      v.nullish(v.boolean()),
      v.transform((value) => (value === null ? undefined : value)),
    ),
  })
}

export type StoredStep<
  D extends Shape = Record<string, v.UnknownSchema>,
  I extends RawShape = Record<string, v.UnknownSchema>,
  U extends 'input' | 'output' = 'input',
> = U extends 'output'
  ? v.InferOutput<ReturnType<typeof StoredStep<D, I>>>
  : v.InferInput<ReturnType<typeof StoredStep<D, I>>> & {
      // Read before the schema, which leaves them out: they say how to migrate the row (`migrate.ts`).
      /** The name of the step that saved it (`name`). */
      stepName?: string | null
      /** The version of the step that saved it, 1 before versions were (`migrations`). */
      version?: number | null
    }
