import type { JSX } from '@solidjs/web'
import * as v from 'valibot'
import type { CheckFormula, CheckReaction } from '../chem'
import type { Expression } from '../expr'
import { omitFromJSON } from '../validation'
import { CustomSchemas } from './schemas'
import { RawObjectSchema, type RawShape, type ResolveSchema } from './shape'

/* eslint-disable @typescript-eslint/no-explicit-any -- Valibot's generics, as in `shape.ts`: with unknown, a step's types lose its fields. */
type AnySchema = v.BaseSchema<any, any, any>
type AnySchemaAsync = v.BaseSchemaAsync<any, any, any>
/* eslint-enable @typescript-eslint/no-explicit-any */

/** A field's kind: a word of `schemas`, such as `'expr'`, or a schema of its own. */
export type Kind = keyof CustomSchemas | AnySchema | AnySchemaAsync

/** A field's schema, with the checks an answer must pass before it is graded: `.require` and `.requireAsync`. */
export type Field<S> = S & {
  /**
   * Refuses a value for which `check` doesn't hold, with `message`.
   * On an input, the student sees it as they type, and the answer can't be submitted: it doesn't count as a mistake.
   * The check reads the value of this field only, as a saved answer is read again without it.
   *
   * @example
   * inputs: { attempt: field('expr').require((attempt) => attempt.isEquation(), 'Écris une égalité, avec le signe =.') }
   */
  require: (check: (value: v.InferOutput<ResolveSchema<S>>) => boolean, message: string) => Field<S>
  /**
   * `require` with a check that asks the CAS, which only an input may have:
   * an answer it can't decide on, `undefined`, is refused.
   *
   * @example
   * inputs: { attempt: field('polynomial').requireAsync(async (attempt) => !(await attempt.isEqual(0)), "0 n'est un facteur d'aucun terme.") }
   */
  requireAsync: (
    check: (value: v.InferOutput<ResolveSchema<S>>) => Promise<boolean | undefined>,
    message: string,
  ) => Field<
    v.BaseSchemaAsync<
      v.InferInput<ResolveSchema<S>>,
      v.InferOutput<ResolveSchema<S>>,
      v.BaseIssue<unknown>
    >
  >
}

function resolve(kind: Kind): AnySchema | AnySchemaAsync {
  return typeof kind === 'string' ? CustomSchemas[kind] : kind
}

/** The actions of a schema's pipe, after its base, or none. */
function splitPipe(schema: AnySchema | AnySchemaAsync) {
  const pipe = (schema as { pipe?: readonly (AnySchema | AnySchemaAsync)[] }).pipe
  return pipe ? { base: pipe[0]!, actions: pipe.slice(1) } : { base: schema, actions: [] }
}

function withRequire<S extends AnySchema | AnySchemaAsync>(schema: S): Field<S> {
  // Not enumerable: a field is a valibot schema, which code reads by its entries.
  Object.defineProperties(schema, {
    require: {
      value: (check: (value: unknown) => boolean, message: string) => {
        const { base, actions } = splitPipe(schema)
        const pipe = ((schema as { async?: boolean }).async ? v.pipeAsync : v.pipe) as unknown as (
          ...items: unknown[]
        ) => AnySchema
        return withRequire(pipe(base, ...actions, v.check(check, message)))
      },
    },
    requireAsync: {
      value: (check: (value: unknown) => Promise<boolean | undefined>, message: string) => {
        const { base, actions } = splitPipe(schema)
        const pipe = v.pipeAsync as unknown as (...items: unknown[]) => AnySchemaAsync
        return withRequire(
          pipe(
            base,
            ...actions,
            v.checkAsync(async (value) => (await check(value)) === true, message),
          ),
        )
      },
    },
  })
  return schema as Field<S>
}

/** What is wrong in a chemical formula or reaction given as a default, to read in the compiler's error: nothing for any other. */
type CheckDefault<K extends Kind, D> = D extends string
  ? K extends 'formula'
    ? Mistake<D, CheckFormula<D>>
    : K extends 'reaction'
      ? Mistake<D, CheckReaction<D>>
      : unknown
  : unknown
type Mistake<D, Checked> = [Checked] extends [D] ? unknown : { mistake: Checked }

type FieldOptions = { optional?: true; default?: unknown }

/**
 * A field of a step's data or inputs: `kind`, a word of `schemas` or a schema of its own,
 * optional (`{ optional: true }`), or filled in with `default` when the page leaves it out.
 * A default computed from the other fields is the data's `.default(name, fill)`.
 *
 * @example
 * data({ f: 'expr', average: field('boolean', { default: false }), type: field(v.picklist(['forward', 'central']), { optional: true }) })
 */
export function field<K extends Kind>(kind: K): Field<ResolveSchema<K>>
export function field<K extends Kind>(
  kind: K,
  options: { optional: true },
): Field<v.OptionalSchema<ResolveSchema<K>, undefined>>
export function field<K extends Kind, const D extends v.InferInput<ResolveSchema<K>>>(
  kind: K,
  options: { default: D & CheckDefault<K, D> },
): Field<v.OptionalSchema<ResolveSchema<K>, D>>
export function field(kind: Kind, options: FieldOptions = {}) {
  const schema = resolve(kind)
  const async = (schema as { async?: boolean }).async === true
  // A pipe of the kind, which stays its base, from which the step finds the field to show (`findFieldKind`):
  // an async kind, such as `polynomial`, is a sync schema and its async checks, which a saved answer is read without.
  const piped = async
    ? v.pipeAsync(splitPipe(schema).base as AnySchema, ...(splitPipe(schema).actions as never[]))
    : v.pipe(schema as AnySchema)
  const optional = async ? v.optionalAsync : v.optional
  if ('default' in options)
    return withRequire((optional as typeof v.optional)(piped as AnySchema, options.default))
  if (options.optional) return withRequire((optional as typeof v.optional)(piped as AnySchema))
  return withRequire(piped)
}

/** A field that the page gives but that isn't saved with the answers, such as JSX: `omitFromJSON`. */
export function unsaved<K extends keyof CustomSchemas | AnySchema>(kind: K) {
  return omitFromJSON(resolve(kind) as ResolveSchema<K>)
}

const variableMark = Symbol('variableOf')
type VariableField<Strict extends boolean> = v.OptionalSchema<
  v.StringSchema<undefined>,
  undefined
> & {
  [variableMark]: { field: string; strict: Strict }
}

/**
 * The variable of the expression in the data's field `name`: the one the page gives,
 * or else its only unknown, refused when it has several, as `withVariable` does;
 * `{ optional: true }` leaves it unknown instead, which a step that can do without it takes.
 *
 * @example
 * data({ f: 'expr', variable: variableOf('f') }) // the variable of f = '\\sin(3t)' is t
 */
export function variableOf(name: string): VariableField<true>
export function variableOf(name: string, options: { optional: true }): VariableField<false>
export function variableOf(name: string, options: { optional?: true } = {}) {
  return Object.assign(v.optional(v.string()), {
    [variableMark]: { field: name, strict: !options.optional },
  })
}

const isVariableField = (schema: unknown): schema is VariableField<boolean> =>
  typeof schema === 'object' && schema !== null && variableMark in schema

const choiceMark = Symbol('choice')

/** The options of a choice, each a key, which is saved, and how the student reads it. */
export type ChoiceLabels = Record<string, string | (() => JSX.Element)>

/**
 * An input whose answer is one of several options, which the student picks among, as in a multiple choice:
 * the key of the one picked is saved.
 *
 * @example
 * inputs: { technique: choice({ table: 'La table et la linéarité', parts: 'Une intégration par parties' }) }
 */
export function choice<const L extends ChoiceLabels>(labels: L) {
  const keys = Object.keys(labels) as (keyof L & string)[]
  return withRequire(
    Object.assign(v.picklist(keys as [keyof L & string, ...(keyof L & string)[]]), {
      [choiceMark]: labels,
    }),
  )
}

/** The options of an input made by `choice`, or `undefined`. */
export function findChoiceLabels(schema: unknown): ChoiceLabels | undefined {
  if (typeof schema !== 'object' || schema === null) return undefined
  if (choiceMark in schema) return (schema as { [choiceMark]: ChoiceLabels })[choiceMark]
  const pipe = (schema as { pipe?: readonly unknown[] }).pipe
  return pipe ? findChoiceLabels(pipe[0]) : undefined
}

type Output<F extends RawShape> = {
  -readonly [K in keyof F]: F[K] extends VariableField<infer Strict>
    ? Strict extends true
      ? string
      : string | undefined
    : v.InferOutput<ResolveSchema<F[K]>>
}
type Input<F extends RawShape> = v.InferInput<
  v.ObjectSchema<{ -readonly [K in keyof F]: ResolveSchema<F[K]> }, undefined>
>
type Simplify<T> = { [K in keyof T]: T[K] } & {}

/** The data of a step, as `data` reads it: what the step and its helpers read. */
export type DataOf<T extends v.GenericSchema> = v.InferOutput<T>

/**
 * A step's data, as `data` builds it: a valibot schema, with what fills it in and refuses it in order.
 * Each method returns a new schema.
 */
export type Data<F extends RawShape, O, I = Input<F>> = v.GenericSchema<I, O> & {
  /** The fields, which another data spreads, `data({ ...Triangle.fields, unit: … })`. */
  readonly fields: F
  readonly entries: { [K in keyof F]: ResolveSchema<F[K]> }
  /**
   * Fills in `name` from the other fields when the page leaves it out:
   * every default is filled in before any `require` or `complete`.
   */
  default: <K extends keyof O & string>(
    name: K,
    fill: (data: O) => Exclude<O[K], undefined>,
  ) => Data<F, Simplify<Omit<O, K> & Record<K, Exclude<O[K], undefined>>>, I>
  /** Refuses data for which `check` doesn't hold, with `message`, for the teacher who writes the page. */
  require: (check: (data: O) => boolean, message: string) => Data<F, O, I>
  /**
   * Completes the data with what follows from it, such as the names of a triangle's sides:
   * `fill` returns the completed data, or a message that refuses it.
   * What the step computes for its question, such as the expected answer, is a value of the step instead.
   */
  complete: <P extends object>(fill: (data: O) => P | string) => Data<F, P, I>
  /**
   * This data with more fields: its defaults, checks and completions first, then those added to it.
   *
   * @example
   * export const LabelledAxis = AxisData.extend({ label: 'string' })
   */
  extend: <const G extends RawShape>(
    fields: G,
  ) => Data<F & G, Simplify<O & Output<G>>, Simplify<I & Input<G>>>
}

type Action =
  | { kind: 'default'; name: string; fill: (data: never) => unknown }
  | { kind: 'require'; check: (data: never) => boolean; message: string }
  | { kind: 'complete'; fill: (data: never) => unknown }

function fillVariable(
  value: Record<string, unknown>,
  name: string,
  { field, strict }: { field: string; strict: boolean },
) {
  const e = value[field] as Expression<'output'>
  const given = value[name] as string | undefined
  if (!strict) return { value: { ...value, [name]: e.variable(given) } }
  const unknowns = e.unknowns()
  const variable =
    e.variable(given) ?? (unknowns.length === 0 || unknowns.includes('x') ? 'x' : undefined)
  if (variable === undefined)
    return {
      issue: `Name the variable of ${e.toString()}: it has the unknowns ${unknowns.join(', ')}`,
    }
  return { value: { ...value, [name]: variable } }
}

function buildData<F extends RawShape>(fields: F, actions: Action[]): Data<F, Output<F>> {
  const object = RawObjectSchema(fields)
  const variables = Object.entries(fields).flatMap(([name, schema]) =>
    isVariableField(schema) ? [{ name, mark: schema[variableMark] }] : [],
  )
  // Defaults first, then checks and completions in the order they are written.
  const ordered = [
    ...actions.filter((a) => a.kind === 'default'),
    ...actions.filter((a) => a.kind !== 'default'),
  ]
  const steps = [
    ...variables.map(({ name, mark }) =>
      v.rawTransform<Record<string, unknown>, Record<string, unknown>>(
        ({ dataset: { value }, addIssue, NEVER }) => {
          const filled = fillVariable(value, name, mark)
          if (filled.issue === undefined) return filled.value
          addIssue({ message: filled.issue })
          return NEVER
        },
      ),
    ),
    ...ordered.map((action) => {
      if (action.kind === 'default')
        return v.transform((value: Record<string, unknown>) =>
          value[action.name] === undefined
            ? { ...value, [action.name]: (action.fill as (d: unknown) => unknown)(value) }
            : value,
        )
      if (action.kind === 'require')
        return v.check(action.check as (d: unknown) => boolean, action.message)
      return v.rawTransform<unknown, unknown>(({ dataset: { value }, addIssue, NEVER }) => {
        const completed = (action.fill as (d: unknown) => unknown)(value)
        if (typeof completed !== 'string') return completed
        addIssue({ message: completed })
        return NEVER
      })
    }),
  ]
  const schema = steps.length === 0 ? object : v.pipe(object, ...(steps as never[]))
  const next = (action: Action) => buildData(fields, [...actions, action]) as never
  return Object.assign(schema, {
    fields,
    entries: object.entries,
    default: (name: string, fill: (data: never) => unknown) =>
      next({ kind: 'default', name, fill }),
    require: (check: (data: never) => boolean, message: string) =>
      next({ kind: 'require', check, message }),
    complete: (fill: (data: never) => unknown) => next({ kind: 'complete', fill }),
    extend: (more: RawShape) => buildData({ ...fields, ...more }, actions) as never,
  })
}

/**
 * A step's data: its fields, a word of `schemas` or a `field`, each read by its name,
 * then what fills it in (`.default`), refuses it (`.require`) and completes it (`.complete`).
 * Every field is saved with the answers, but those marked `unsaved`.
 * The data's type, for helpers, is `DataOf<typeof Data>`.
 *
 * @example
 * export const AxisData = data({ A: 'point', B: 'point', figure: field('boolean', { optional: true }) })
 *   .default('figure', ({ A, B }) => [A, B].every(drawable))
 *   .require(({ A, B }) => A.N().some((a, i) => a === B.N()[i]), 'A and B are on a parallel to an axis')
 */
export function data<const F extends RawShape>(fields: F): Data<F, Simplify<Output<F>>> {
  // An async check of a field, such as `polynomial`'s, is left out: nothing asks the CAS to read data.
  return buildData(fields, [])
}
