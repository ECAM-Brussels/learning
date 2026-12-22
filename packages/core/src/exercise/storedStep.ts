import * as v from 'valibot'
import { RawObjectSchema, ShapeSchema, type RawShape, type Shape } from './shape'

/**
 * A step's saved row as any step saves it, before its own schema reads it (`StoredStep`):
 * what a guest's browser keeps, and what the server accepts from a browser.
 */
export const SavedRow = v.object({
  skill: v.nullish(v.string()),
  stepName: v.nullish(v.string()),
  version: v.nullish(v.pipe(v.number(), v.integer(), v.minValue(1))),
  // Missing from a row saved before the step had data, which its props fill in.
  data: v.optional(v.record(v.string(), v.unknown()), {}),
  state: v.optional(v.record(v.string(), v.unknown()), {}),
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
