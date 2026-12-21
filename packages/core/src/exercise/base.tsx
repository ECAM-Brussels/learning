import {
  Attempt,
  Boundary,
  ClientOnly,
  cn,
  ErrorFallback,
  FeedbackContext,
  Form,
  MathField,
  PageRecorder,
  QuantityField,
  VectorField,
} from '@learning/components'
import { isWithin, type SkillId } from '@learning/skills'
import { query, revalidate, useLocation } from '@solidjs/router'
import { dynamic, type JSX } from '@solidjs/web'
import { allKeyed, mapValues, noop, throttle } from 'es-toolkit'
import {
  action,
  affects,
  createEffect,
  createMemo,
  createOptimistic,
  createOptimisticStore,
  createRoot,
  createSignal,
  createStore,
  Errored,
  flush,
  For,
  isPending,
  Loading,
  Match,
  omit,
  onSettled,
  refresh,
  Show,
  snapshot,
  Switch,
  until,
  untrack,
  useContext,
  type Component,
  type ComponentProps,
} from 'solid-js'
import * as v from 'valibot'
import { getUser } from '../auth'
import {
  isFormula,
  isReaction,
  parseFormula,
  parseReaction,
  type Formula,
  type Reaction,
} from '../chem'
import {
  expr,
  Expression,
  quantity,
  vector,
  vectorFromField,
  type QuantityLike,
  type Vector,
} from '../expr'
import { hasPermissions } from '../permissions'
import { omitFromJSON } from '../validation'
import { createIsVisible } from '../visibility'
import { exerciseAnchor, SkillContext, StepContext, useScrollWhenLinked } from './context'
import local, { readSequence } from './context.local'
import remote, { fetchSequence as fetchRemoteSequence } from './context.remote'
import { GradingTools, toolClass, type GradeSaved } from './grading'
import { ExerciseOptions, Options, OptionsContext } from './options'
import { ExercisePlaceholder } from './placeholder'
import {
  createMemoryContext,
  PreviewContext,
  waitForTurnAnswer,
  type PreviewAction,
} from './preview'
import { getMyMastery, getMyProgress } from './progress.remote'
import { ExerciseStats } from './stats'
import type { Exercise } from './turns'
import { StepVideo } from './video'

type MaybeAsync<T> = T | Promise<T>

/**
 * What `grade` returns: a verdict, a list of verdicts that must all hold,
 * or a verdict for each input, which the `Attempt` of that input marks (`<ctx.Attempt field="b">`).
 */
type Verdicts<K extends string> =
  MaybeAsync<boolean> | MaybeAsync<boolean>[] | Record<K, MaybeAsync<boolean>>

/** The grade of the verdicts, and the mark of each input when there is one for each. */
async function settleVerdicts(result: MaybeAsync<Verdicts<string>>) {
  const verdicts = await result
  if (typeof verdicts === 'boolean') return { correct: verdicts }
  if (Array.isArray(verdicts)) {
    const settled = await Promise.all(verdicts.map((verdict) => Promise.resolve(verdict)))
    return { correct: settled.every(Boolean) }
  }
  const settled = await Promise.all(
    Object.entries(verdicts).map(
      async ([name, verdict]) => [name, await Promise.resolve(verdict)] as const,
    ),
  )
  const marks = Object.fromEntries(settled)
  return { correct: settled.every(([, verdict]) => verdict), marks }
}

/**
 * A mathematical expression, given as LaTeX:
 * in `grade` and `feedback`, it is an expression of `expr`, with `isEqual`, `diff`…
 */
const exprSchema = v.union([
  v.pipe(
    v.string(),
    v.check((latex) => {
      try {
        expr(latex)
        return true
      } catch {
        return false
      }
    }),
    v.transform((latex) => expr(latex)),
  ),
  Expression,
])

const vectorSchema = v.union([
  v.pipe(
    v.array(exprSchema),
    v.minLength(1, 'Give at least one component'),
    v.transform((components) => vector(components)),
  ),
  // A vector already read, as a step's data passed on to another step.
  v.custom<Vector>(
    (value) =>
      typeof value === 'object' && value !== null && 'components' in value && 'norm' in value,
  ),
])

/**
 * A vector of `dimension` components, which a student enters in one field, a box for each,
 * or given as the list of its components.
 */
const vectorInput = (dimension: number) =>
  v.union([
    v.pipe(
      v.string(),
      v.check((latex) => {
        try {
          return vectorFromField(latex).dimension === dimension
        } catch {
          return false
        }
      }, 'Remplis chaque composante du vecteur.'),
      v.transform(vectorFromField),
    ),
    v.pipe(
      vectorSchema,
      v.check((x) => x.dimension === dimension, `Il faut ${dimension} composantes.`),
    ),
  ])

const CustomSchemas = {
  /**
   * `true` or `false`.
   */
  boolean: v.boolean(),
  /**
   * A mathematical expression, given as LaTeX:
   * in `grade` and `feedback`, it is an expression of `expr`, with `isEqual`, `diff`…
   */
  expr: exprSchema,
  /**
   * A polynomial in its symbols, given as LaTeX, read as an `expr`:
   * an answer that isn't one, such as a fraction left to simplify, can't be submitted,
   * and the student is told why as they type (the CAS checks it).
   * In `data`, where nothing asks the CAS, it is read as an `expr`.
   */
  polynomial: v.pipeAsync(
    exprSchema,
    v.checkAsync(
      (polynomial) => polynomial.isPolynomial(),
      'Il faut un polynôme, écrit sans fraction à simplifier.',
    ),
  ),
  /**
   * An exact value, read as an `expr`: a decimal such as `3.61` can't be submitted,
   * and the student is told to give the exact value, as for « donnez la valeur exacte ».
   */
  exact: v.pipe(
    exprSchema,
    v.check((value) => value.isExact(), "Donne la valeur exacte, sans l'arrondir."),
  ),
  /**
   * A vector, or the coordinates of a point, given as the list of its components in LaTeX, `['1', '-2']`:
   * a vector of `expr`, with `components`, `norm`, `coordinates`…
   */
  vector: vectorSchema,
  /**
   * A vector of ℝ², as an input: one field, a column with a box for each component,
   * between the delimiters of the course (`MathNotation`). Read as `'vector'` is, with `isEqual`…
   * A step that asks for a vector of ℝ² or of ℝ³ has both inputs, and shows the one its data needs.
   */
  vector2: vectorInput(2),
  /** A vector of ℝ³, as an input: see `'vector2'`. */
  vector3: vectorInput(3),
  /**
   * The coordinates of a point of the plane, `['1', '-2']`, read as a vector of `expr`, as `'vector'` is:
   * two coordinates, or it is refused.
   */
  point: v.pipe(
    vectorSchema,
    v.check((p) => p.dimension === 2, 'A point of the plane has two coordinates'),
  ),
  /**
   * A physical quantity, a magnitude with a unit,
   * given as LaTeX such as `'9.81\,\mathrm{m/s^2}'` or as `['9.81', 'm/s^2']`:
   * in `grade` and `feedback`, it is a quantity of `expr`, with `isEqual`, `convert`, `isInUnit`…
   * As an input, it is a field with two boxes, one for the magnitude and one for the unit.
   */
  quantity: v.pipe(
    v.custom<string | QuantityLike>((value) => {
      try {
        quantity(value as string | QuantityLike)
        return true
      } catch {
        return false
      }
    }),
    v.transform((value) => quantity(value)),
  ),
  /**
   * A chemical formula, given as text such as `'Fe2(SO4)3'` or `'SO4^2-'`:
   * in `grade` and `feedback`, it is a formula of `formula`, with `isEqual`, `diagnose`…
   */
  formula: v.union([
    v.pipe(
      v.string(),
      v.check((text) => parseFormula(text).success),
      v.transform((text) => (parseFormula(text) as { formula: Formula }).formula),
    ),
    v.custom<Formula>(isFormula),
  ]),
  /**
   * A chemical reaction, given as text such as `'2H2 + O2 -> 2H2O'`:
   * in `grade` and `feedback`, it is a reaction of `reaction`, with `isBalanced`, `diagnose`…
   */
  reaction: v.union([
    v.pipe(
      v.string(),
      v.check((text) => parseReaction(text).success),
      v.transform((text) => (parseReaction(text) as { reaction: Reaction }).reaction),
    ),
    v.custom<Reaction>(isReaction),
  ]),
  /**
   * Text or JSX, such as a statement: JSX is not saved with the answers, text is.
   */
  jsx: v.union([v.string(), omitFromJSON(v.custom<JSX.Element>(() => true))]),
  /**
   * Text, such as the code a student writes.
   */
  string: v.string(),
  /**
   * A JavaScript number.
   */
  number: v.number(),
} as const
type CustomSchemas = typeof CustomSchemas

/**
 * The schemas a step's `schema` can name with a word: `'expr'`, `'polynomial'`, `'exact'`, `'vector'`, `'point'`, `'quantity'`, `'formula'`, `'reaction'`, `'number'`, `'string'`, `'boolean'` and `'jsx'`.
 * They can be combined with valibot's, as in `v.optional(schemas.jsx)`.
 *
 * @example
 * schema: {
 *   data: { expr: 'expr', prompt: v.optional(schemas.jsx) },
 *   inputs: { attempt: 'expr' },
 * }
 */
export const schemas = CustomSchemas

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

type RawShape = Record<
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
type Shape = RawShape | ObjectLikeSchema | readonly [RawShape, ...RawShape[]]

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
type ShapeSchema<T> = v.GenericSchema<InferShape<T>, InferShape<T, 'output'>>

/**
 * Same type as `T`, but written as a mapped type so that TypeScript can still use it as a
 * contextual type while `T` is generic (otherwise e.g. callbacks inside `.map()` lose their types).
 * Being a homomorphic mapped type over a type parameter, it distributes over unions.
 */
type Contextual<T> = { [K in keyof T]: T[K] }

/** The values a field takes in any member of a union of data, such as a multiple choice's `answer`. */
type FieldValue<T, K extends PropertyKey> = T extends unknown
  ? K extends keyof T
    ? T[K]
    : never
  : never

/** Each field as it is, or as a promise of it, of any of the values it takes in a union of data. */
type MaybeAsyncFields<T, All = T> = T extends unknown
  ? { [K in keyof T]: T[K] | Promise<FieldValue<All, K>> }
  : never

/** Whether a value is a promise, told by its `then`: while a page hydrates, `Promise` is not the global one. */
const isThenable = <T,>(value: T | PromiseLike<T>): value is PromiseLike<T> =>
  typeof (value as { then?: unknown } | null)?.then === 'function'

function isSchema(value: unknown): value is v.GenericSchema {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { kind?: unknown }).kind === 'schema' &&
    typeof (value as { '~run'?: unknown })['~run'] === 'function'
  )
}

type AnySchema = v.GenericSchema | v.GenericSchemaAsync

const isAsync = (schema: unknown) => (schema as { async?: boolean }).async === true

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

/**
 * The schema of a new answer, async checks included,
 * whose messages are shown to the student until they hold (`issueMessages`).
 */
function NewAnswerSchema(inputs: RawShape) {
  const entries = resolveEntries(inputs)
  return Object.values(entries).some(isAsync)
    ? v.partialAsync(v.objectAsync(entries))
    : v.partial(v.object(entries as Record<string, v.GenericSchema>))
}

const uncheckedMessage = "Ta réponse n'a pas pu être vérifiée\u00a0: complète-la ou réessaie."

/** Parses at once when no check is async, so that a step without any validates as it is typed. */
/**
 * The answer parsed with the step's schema.
 * A check that fails to run, such as one whose request to SymAPI fails, refuses the answer with a message,
 * rather than taking the step down while the student types.
 */
function safeParseAnswer(schema: ReturnType<typeof NewAnswerSchema>, input: unknown) {
  if (!isAsync(schema)) return v.safeParse(schema as v.GenericSchema, input)
  return v
    .safeParseAsync(schema, input)
    .catch((error: unknown): v.SafeParseResult<typeof schema> => {
      console.error(error)
      const issue = {
        kind: 'validation',
        type: 'check',
        input,
        expected: null,
        received: 'unknown',
        message: uncheckedMessage,
      } as const
      return { success: false, typed: false, output: input, issues: [issue] }
    })
}

/** The messages of the checks a step adds to its inputs: those of a field left empty or malformed aren't shown. */
function issueMessages(issues: readonly v.BaseIssue<unknown>[] | undefined) {
  return [...new Set((issues ?? []).filter((i) => i.kind === 'validation').map((i) => i.message))]
}

/** The field an input is entered in, from its schema or the one its pipe starts with. */
function fieldKind(schema: RawShape[string]): 'expr' | 'quantity' | 'vector2' | 'vector3' | 'text' {
  if (typeof schema === 'string') return fieldKind(CustomSchemas[schema])
  if (schema === CustomSchemas.expr) return 'expr'
  if (schema === CustomSchemas.quantity) return 'quantity'
  if (schema === CustomSchemas.vector2) return 'vector2'
  if (schema === CustomSchemas.vector3) return 'vector3'
  const base =
    typeof schema === 'object' ? (schema as { pipe?: readonly unknown[] }).pipe?.[0] : undefined
  return base ? fieldKind(base as RawShape[string]) : 'text'
}

function ShapeSchema<T extends Shape>(shape: T): ShapeSchema<T> {
  if (isAsync(shape)) throw new Error('Async checks are for inputs, not data')
  if (isSchema(shape)) return shape
  if (Array.isArray(shape)) return v.union(shape.map(RawObjectSchema))
  return RawObjectSchema(shape as RawShape)
}

/**
 * What a field shows of a saved answer: the form it was saved in, such as the LaTeX of an
 * expression or a quantity, rather than the object its schema reads it into.
 */
function savedForm(value: unknown): string {
  if (value === undefined || value === null) return ''
  const saved: unknown = JSON.parse(JSON.stringify(value))
  return typeof saved === 'string' ? saved : JSON.stringify(saved)
}

function StoredStep<D extends Shape, I extends RawShape>(data: D, inputs: I) {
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
  : v.InferInput<ReturnType<typeof StoredStep<D, I>>>

export type StepSchema = { inputs: RawShape; data: Shape }

/**
 * A step's model answer, as its inputs take it, such as `{ code }` for `PythonCode`.
 * A test grades it on every page that gives one (`apps/ecam/solutions.test.tsx`);
 * the browser's build leaves it out, so that students can't read it.
 */
type Solution<S extends StepSchema> = InferShape<S['inputs']>

/**
 * The props a step made by `createStep` takes for itself, besides its data:
 * a step's data can't use these names, or the prop would never reach it.
 */
const stepProps = [
  'id',
  'class',
  'feedback',
  'data',
  'children',
  'options',
  'onChange',
  'skill',
  'solution',
] as const

/** The names of a step's data that `createStep` takes as its own props: none, unless by mistake. */
type TakenNames<S extends StepSchema> = Extract<
  S['data'] extends readonly RawShape[]
    ? S['data'][number] extends infer U
      ? U extends RawShape
        ? keyof U
        : never
      : never
    : S['data'] extends RawShape
      ? keyof S['data']
      : never,
  (typeof stepProps)[number]
>

/** The names of a step's data: its fields, a valibot object's entries, or those of each shape of a list. */
function listDataNames(shape: Shape): string[] {
  if (Array.isArray(shape)) return (shape as RawShape[]).flatMap(listDataNames)
  if ('kind' in shape && shape.kind === 'schema') {
    return 'entries' in shape ? Object.keys(shape.entries as object) : []
  }
  return Object.keys(shape)
}

/** Fails to compile a step whose data takes a name of `stepProps`, naming the field. */
type FreeOfStepProps<S extends StepSchema> = [TakenNames<S>] extends [never]
  ? unknown
  : Record<
      `Rename the data field ${TakenNames<S>}: createStep takes it as a prop of every step`,
      never
    >

/**
 * An earlier answer to the same question in a conversation, as `feedback` remembers it (`ctx.attempts`):
 * what the student entered, whether it was right,
 * and `note`, a word the feedback gave it when asking again, `<ctx.Self note="near" />`, such as how it was remediated.
 */
export type Attempt<Inputs = Record<string, unknown>> = {
  inputs: Inputs
  correct: boolean
  note?: string
}

/** What a step computes when it has no `compute`: no key, so that `computed` merges with what it computes. */
// eslint-disable-next-line @typescript-eslint/no-generated-empty-object-type -- An object without keys is what it means.
export type Nothing = Record<never, never>

/** `A` over `B`, as `{ ...b, ...a }` merges them: what `compute` gives once answered. */
type Merge<B, A> = Omit<B, keyof A> & A

/**
 * What `feedback` receives, for a step whose data and answer are `Data` and `Inputs` (as parsed),
 * so that a helper can write a step's feedback, as `remediation` does in `@learning/exercises`.
 */
export type FeedbackProps<Data, Inputs, Computed = Nothing> = {
  data: Data
  /** What the step computes once asked and once answered (`compute`), such as what SymAPI finds, merged. */
  computed: Computed
  inputs: Inputs
  correct: boolean
  /** The earlier answers to the same question in this conversation, the first first: each `Self` remembers the one before it. */
  attempts: readonly Attempt<Inputs>[]
  /**
   * The same question again, with the same data: place it at the end of a remediation.
   * Its props replace the step's, `data` included:
   * `<ctx.Self data={{ expr: factor }}>` asks the same question about other data,
   * as `Factor` does to have a factor of the answer factored first,
   * and its children follow once that is answered, such as `<ctx.Self />` to come back.
   * `note` is remembered with this answer, for the feedback of the next one (`attempts`).
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- The step's own props, which a helper can't name.
  Self: Component<{ note?: string; children?: JSX.Element; data?: any }>
  /**
   * What follows the step once answered correctly, its `children`, to show it elsewhere, such as after a wrong answer.
   */
  next: JSX.Element
}

/* eslint-disable @typescript-eslint/no-explicit-any -- Valibot's generics: with unknown or GenericSchema, a step's types lose the keys of its data and inputs. */
type Infer<T, U extends 'input' | 'output' = 'input'> =
  T extends v.BaseSchema<any, any, any>
    ? U extends 'output'
      ? v.InferOutput<T>
      : v.InferInput<T>
    : T
/* eslint-enable @typescript-eslint/no-explicit-any */

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- As above: the keys of the inputs.
type StepBaseProps<D, I extends v.ObjectSchema<any, any>, B = Nothing, A = Nothing> = {
  /**
   * The skill of the graph (`@learning/skills`) the exercise practises, saved with every answer.
   * A function finds it from the data, such as whether an equation is linear or quadratic;
   * it may ask the CAS, and it runs in the browser when an answer is saved.
   * A fixed skill wins over a `SkillContext` around the step, a function's answer only when it is within it.
   *
   * @example
   * skill: async (data) => ((await data.expr.degree()) === 1 ? 'algebra/linear-equations' : 'algebra/quadratic-equations')
   */
  skill?: SkillId | ((data: Infer<NoInfer<D>, 'output'>) => MaybeAsync<SkillId | undefined>)
  /**
   * Which step made by `createStep` this is, which it sets itself:
   * the page marks it with `data-step`, for tests that check which step comes next (`converse`).
   */
  kind?: string
  /**
   * Classes added to the exercise's frame.
   */
  class?: string
  /**
   * The exercise's data, as the schema's `data` describes it.
   * A function draws new data, possibly random:
   * it is called once, and the data saved with the first answer is used afterwards.
   */
  data: Infer<D> | (() => MaybeAsync<Infer<D>>)
  /**
   * Whether an answer is right, from the data and what the student entered.
   * It returns a boolean, a promise of one, or a list of them, which must all be true,
   * or one for each input, by its name, every input given one: each `<ctx.Attempt field="…">` then shows its own mark.
   *
   * @example
   * grade: (ctx) => ctx.inputs.attempt.isEqual(ctx.data.expr.diff())
   * grade: (ctx) => [ctx.inputs.attempt.isEqual(ctx.data.expr), ctx.inputs.attempt.isFactored()]
   * grade: (ctx) => ({ alpha: ctx.inputs.alpha.isEqual(2), beta: ctx.inputs.beta.isEqual(-1) })
   */
  grade: (ctx: {
    data: Infer<NoInfer<D>, 'output'>
    inputs: v.InferOutput<NoInfer<I>>
    /** {@inheritDoc FeedbackProps.computed} */
    computed: NoInfer<Merge<B, A>>
  }) => MaybeAsync<Verdicts<keyof NoInfer<I>['entries'] & string>>
  /**
   * What the step computes, such as what SymAPI finds, rather than an async memo in its prompt or feedback:
   * `asked` from the data, as soon as the question shows, given to `prompt` and `help` as `computed`,
   * then `answered` from the data, the saved answer and what `asked` found, once the student answers,
   * given with it to `grade` and `feedback`, which then share one computation.
   * Each returns an object, `answered`'s keys over `asked`'s; a regrade computes both again.
   * Place it right after `schema`: TypeScript infers its types before the functions that read them.
   *
   * @example
   * compute: {
   *   asked: async ({ data }) => ({ found: await data.expr.findIntegrationTechnique() }),
   *   answered: async ({ data, inputs, found }) => ({ right: await inputs.u.isEqual(found?.u ?? 0) }),
   * }
   */
  compute?: {
    asked?: (ctx: { data: Infer<NoInfer<D>, 'output'> }) => MaybeAsync<B>
    answered?: (
      ctx: Omit<NoInfer<B>, 'data' | 'inputs'> & {
        data: Infer<NoInfer<D>, 'output'>
        inputs: v.InferOutput<NoInfer<I>>
      },
    ) => MaybeAsync<A>
  }
  /**
   * What the student sees: the statement and the fields to answer in.
   * `props.data` is the data, and `props.inputs` holds a field for each input, to place in the JSX.
   * `props.state` reads and sets what has been entered, for custom fields.
   *
   * @example
   * prompt: (ctx) => (
   *   <>
   *     <p>Calculez la dérivée de {tex`${ctx.data.f}`}.</p>
   *     <Attempt>{tex`f'(x) =`} {ctx.inputs.attempt}</Attempt>
   *   </>
   * )
   */
  prompt: (props: {
    data: Infer<NoInfer<D>, 'output'>
    /** What `compute.asked` found. */
    computed: NoInfer<B>
    inputs: { [K in keyof NoInfer<I>['entries']]: JSX.Element }
    /**
     * `Attempt` from `@learning/components`, whose `field` names one of the step's inputs,
     * for a `grade` that gives a verdict for each.
     *
     * @example
     * <ctx.Attempt field="alpha">{tex`\alpha=`}{ctx.inputs.alpha}</ctx.Attempt>
     */
    Attempt: Component<
      Omit<ComponentProps<typeof Attempt>, 'field'> & {
        field?: keyof NoInfer<I>['entries'] & string
      }
    >
    /**
     * What the student entered: the saved answer, the current draft, and a function to change it.
     */
    state: {
      saved?: Partial<v.InferInput<NoInfer<I>>>
      current: Partial<v.InferInput<NoInfer<I>>>
      set: <K extends keyof NoInfer<I>['entries']>(
        key: K,
        value:
          | v.InferInput<NoInfer<I>>[K]
          | ((prev: v.InferInput<NoInfer<I>>[K] | undefined) => v.InferInput<NoInfer<I>>[K]),
      ) => void
      correct?: boolean
      /** Whether the answer can't be changed: submitted without a resubmission allowed, or read-only. */
      readOnly: boolean
    }
  }) => JSX.Element
  /**
   * Help the student may ask for while the step awaits an answer, with the button « Aide »,
   * shown under the step: the choices for `u` of a substitution, a reminder of the rule.
   * Asking for it counts as a wrong attempt on an exercise's first step, for mastery (`getMyMastery`),
   * as the teachers decided: the help gives part of the answer away.
   * It may hold other steps, but no `Self`.
   *
   * @example
   * help: (ctx) => <Coach>Cherche une fonction dont la dérivée apparaît en facteur dans {tex`${ctx.data.expr}`}.</Coach>
   */
  help?: (props: { data: Infer<NoInfer<D>, 'output'>; computed: NoInfer<B> }) => JSX.Element
  /**
   * What the fields hold before the student types, from the data:
   * for instance code to complete, as `PythonCode`'s `initialCode` does.
   */
  initialState?: (data: Infer<NoInfer<D>, 'output'>) => Partial<v.InferInput<NoInfer<I>>>
  /**
   * What is shown after an answer:
   * `props.correct` tells whether it was right.
   * It can contain anything, other steps included, which makes the exercise a conversation:
   * after a wrong answer, ask simpler questions, then the same one again with `props.Self`.
   * By default, a check mark tells whether the answer was right.
   *
   * @example
   * feedback: (ctx) => (
   *   <Show when={!ctx.correct}>
   *     <Coach>Commence par factoriser le numérateur.</Coach>
   *     <Factor expr={ctx.data.numerator}>
   *       <ctx.Self />
   *     </Factor>
   *   </Show>
   * )
   */
  feedback?: (
    props: Omit<
      FeedbackProps<Infer<NoInfer<D>, 'output'>, v.InferOutput<NoInfer<I>>, NoInfer<Merge<B, A>>>,
      'Self'
    > & {
      /** {@inheritDoc FeedbackProps.Self} */
      Self: Component<Partial<StepBaseProps<NoInfer<D>, I, B, A>> & { note?: string }>
    },
  ) => JSX.Element
  /**
   * The earlier answers to the same question in this conversation, which `Self` passes on:
   * never given by hand.
   */
  attempts?: readonly Attempt<v.InferOutput<NoInfer<I>>>[]
  /**
   * What follows the step, shown only once it is answered correctly:
   * for instance the next step of a conversation.
   * A function receives the data and the student's answer, to pass them on.
   *
   * @example
   * <Root expr={ctx.data.expr}>
   *   {(rootCtx) => <FactorFromRoot root={rootCtx.inputs.root} />}
   * </Root>
   */
  children?:
    | JSX.Element
    | ((props: {
        data: Infer<NoInfer<D>, 'output'>
        inputs: v.InferOutput<NoInfer<I>>
      }) => JSX.Element)
  /**
   * Called with the saved steps of the exercise whenever they change.
   */
  onChange?: (exercise: Record<number, StoredStep | null | undefined>) => void
  /**
   * Options of the exercise, such as `allowResubmissions` or `readOnly`, or a function of the data giving them.
   * Those of `ExerciseOptions` around it apply too.
   *
   * @example
   * options={{ allowResubmissions: true, showFeedback: new Date('2026-12-15') }}
   */
  options?: Options | ((data: Infer<D, 'output'>) => MaybeAsync<Options>)
}

type StepProps<S extends StepSchema, B = Nothing, A = Nothing> = StepBaseProps<
  ShapeSchema<NoInfer<S>['data']>,
  RawObjectSchema<NoInfer<S>['inputs']>,
  B,
  A
> & { schema: S }

function useExerciseContext() {
  const preview = useContext(PreviewContext)
  if (preview) return () => preview.context
  return createMemo(async () => {
    const user = await getUser()
    return user ? remote : local
  }, {})
}

/**
 * An exercise written in place, without a step made by `createStep`.
 * Prefer `createStep`: a step is reusable, can be placed in other steps' feedback, and its data is typed.
 * `id` names the exercise on its page, to save its answers.
 */
export function Step<S extends StepSchema, B = Nothing, A = Nothing>(
  props: StepProps<S, B, A> & { id?: string; solution?: Solution<S> },
) {
  // The body's effects are owned here, outside the step's own boundaries:
  // without this one, an error they read, such as a missing id, would replace the whole page.
  // Steps render in the browser only: what they compute, CAS expressions included, can't be sent from the server.
  // In a page, each waits until it nears the screen, so that a long page shows before all its exercises have rendered.
  const inherited = useContext(StepContext)
  const anchor = () => (!inherited && props.id ? exerciseAnchor(props.id) : undefined)
  return (
    <ClientOnly fallback={<ExercisePlaceholder />} whenNear id={anchor()}>
      <Errored fallback={(err) => <ErrorFallback error={err()} />}>
        {/*
          What the body reads outside the step's own boundaries, such as whether to show its tools, waits here, not the page.
          A step within another, or within a sequence, waits in the boundary they have around it:
          with one of its own, the step that follows another in a feedback never showed (Solid 2.0.5).
        */}
        <Show when={!inherited} fallback={<StepBody {...props} />}>
          <Loading fallback={<ExercisePlaceholder id={anchor()} />}>
            <StepBody {...props} />
          </Loading>
        </Show>
      </Errored>
    </ClientOnly>
  )
}

function StepBody<S extends StepSchema, B, A>(
  props: StepProps<S, B, A> & { id?: string; solution?: Solution<S> },
) {
  /**
   * Retrieve data from the source of truth (localStorage or database),
   * merge it with the props, and validate.
   *
   * We need to be careful here,
   * as some props are static and not serializable,
   * therefore the source of truth should be layered on top of the supplied props.
   */
  type Data = InferShape<NoInfer<S>['data']>
  const exerciseData = createMemo((): MaybeAsync<Data> => {
    const data = props.data
    // The data's own type could be a function too, for all the compiler knows.
    return typeof data === 'function' ? (data as () => MaybeAsync<Data>)() : data
  })

  /**
   * Context information. Aims to answer the following questions:
   *
   * - How to fetch or save?
   * - Is this an exercise (starting step) or a subsequent step?
   */
  const inherited = useContext(StepContext)
  const slot = untrack(() => inherited?.().claim?.())
  const preview = useContext(PreviewContext)
  // A preview's steps save nothing, so they aren't exercises of the page.
  const recorder = preview ? null : useContext(PageRecorder)
  untrack(() => {
    if (!inherited && props.id) recorder?.sequence({ id: props.id, exercises: 1 })
  })
  const exerciseContext = useExerciseContext()
  const sequenceContext = createMemo(() => {
    const sequenceId = props.id ?? inherited?.().sequenceId
    // Answers are saved under the page and this id: steps without one would share, and overwrite, each other's.
    if (!sequenceId) {
      throw new Error(
        'An exercise needs an id, given to it or to the Sequence around it, to save its answers',
      )
    }
    return { url: useLocation().pathname, sequenceId }
  })
  const stepContext = createMemo(() => ({
    ...sequenceContext(),
    sequencePosition: slot ?? inherited?.().sequencePosition ?? 0,
    position: inherited?.().position ?? 0,
    generated: props.id === undefined && (inherited?.().generated ?? false),
  }))
  const optionsCtx = useContext(OptionsContext)
  const contextSkill = useContext(SkillContext)
  async function findSkill(data: InferShape<S['data'], 'output'>) {
    const skill = props.skill
    if (typeof skill === 'string') return skill
    let found: SkillId | undefined
    try {
      found = await skill?.(data)
    } catch (error) {
      // An answer is saved without its skill rather than not at all, for instance while SymAPI is down.
      console.error('Could not find the skill of a step', error)
    }
    return withinContext(found)
  }
  const withinContext = (found: SkillId | undefined) =>
    !contextSkill || (found && isWithin(found, contextSkill)) ? found : contextSkill
  untrack(() => {
    const sequenceId = inherited ? inherited().sequenceId : props.id
    if (!recorder?.step || !sequenceId || (inherited && slot === undefined)) return
    let skill: SkillId | undefined
    if (typeof props.skill === 'string') skill = props.skill
    else {
      // What the CAS finds is left out: the list of exercises can't depend on whether SymAPI is running.
      const found =
        props.skill && typeof props.data !== 'function'
          ? props.skill(v.parse(ShapeSchema(props.schema.data as S['data']), props.data))
          : undefined
      if (found instanceof Promise) found.catch(noop)
      skill = withinContext(found instanceof Promise ? undefined : found)
    }
    recorder.step({ sequenceId, position: slot ?? 0, skill })
  })
  untrack(() => {
    const solution = props.solution
    if (!solution || !recorder?.solution) return
    const { sequenceId, sequencePosition, position } = stepContext()
    const data = async () => {
      const data = props.data
      return typeof data === 'function' ? await (data as () => MaybeAsync<Data>)() : data
    }
    recorder.solution({
      sequenceId,
      sequencePosition,
      position,
      grade: async () => gradeAnswer(props, { data: await data(), state: solution }),
      saved: async () => ({ data: await data(), state: solution }),
    })
  })
  // Async only when the options are a function of the data: options are refreshed every second,
  // and each refresh would otherwise start, and abandon, a flight in every step.
  const rawOptions = createMemo(() => {
    const inherited = optionsCtx()
    const opts = props.options
    if (typeof opts !== 'function') return { ...inherited, ...opts }
    const data = exerciseData()
    return Promise.resolve(opts(data)).then((computed) => ({ ...inherited, ...computed }))
  })
  const options = createMemo(() => v.parse(Options, rawOptions()))
  onSettled(() => {
    const interval = setInterval(() => {
      void refresh(options)
    }, 1000)
    return () => clearInterval(interval)
  })

  const schema = () =>
    StoredStep(props.schema.data as S['data'], props.schema.inputs as S['inputs'])
  const all = createMemo(
    async () => {
      const seq = sequenceContext()
      if (preview) return preview.context.fetchSequence(seq)
      const remoteSequence = fetchRemoteSequence(seq)
      const localSequence = local.fetchSequence(seq)
      return (await remoteSequence) ?? { ...(await localSequence), ...readSequence(seq) }
    },
    { name: 'all' },
  )
  const fetched = createMemo(
    () => all()[stepContext().sequencePosition]?.[stepContext().position] ?? null,
  )
  const isGenerated = () =>
    typeof props.data === 'function' || (stepContext().generated && stepContext().position === 0)
  const parseStored = () =>
    v.parse(schema(), {
      state: {},
      ...(fetched() ?? {}),
      data: {
        ...exerciseData(),
        // Static data comes from the source code, which may have been edited since it was saved
        ...(isGenerated() ? fetched()?.data : {}),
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
    // Each refetch, after any step of the page is saved, parses new objects:
    // the same content keeps the previous ones, so that what `feedback` computes from them doesn't run again.
    equals: (a, b) => JSON.stringify(a) === JSON.stringify(b),
  })
  /**
   * Data written in the source, parsed without waiting for the saved answer, which only generated data comes from:
   * the prompt, and what it asks the CAS, then start while the answer is fetched.
   */
  const sourceData = createMemo<ReturnType<typeof stored>['data']>(
    () => v.parse(schema().entries.data, exerciseData()),
    { name: 'step-source-data', equals: (a, b) => JSON.stringify(a) === JSON.stringify(b) },
  )
  const data = () => (isGenerated() ? stored().data : sourceData())
  const saved = () => stored().state

  createEffect(
    () => [all(), stepContext().sequencePosition, props.onChange] as const,
    ([all, sequencePosition, onChange]) => {
      onChange?.(all[sequencePosition] ?? {})
    },
  )

  /**
   * Draft state, edited by the user prior to submission.
   *
   * This should use primitive values only (e.g. latex instead of `expr` objects),
   * as this will be consumed by input components
   */
  const [state, setState] = createStore<Partial<InferShape<S['inputs']>>>(
    () => ({
      // From the store, which only changes what changed: a new object at each refetch
      // would reset the draft, and lose what the student is typing.
      ...props.initialState?.(snapshot(step.data)),
      ...(JSON.parse(JSON.stringify(step.state)) as typeof step.state),
    }),
    {} as never,
  )
  const newAnswer = () => NewAnswerSchema(props.schema.inputs)
  const validation = createMemo(
    () => {
      // A copy, read before parsing: async checks run after an await, where the store isn't tracked.
      const draft: unknown = JSON.parse(JSON.stringify(state))
      return safeParseAnswer(newAnswer(), draft)
    },
    { name: 'step-validation' },
  )
  const isValid = () => validation().success

  const canSubmit = createMemo(
    () =>
      !options().readOnly && (!step.submitted || (!step.correct && options().allowResubmissions)),
  )
  const [status, setStatus] = createOptimistic<'ready' | 'grading' | 'submitting'>('ready')
  /** How many answers were graded and saved here, marked on the form for tests (`converse`). */
  const [graded, setGraded] = createSignal(0, { name: 'step-graded' })
  /**
   * Handle submissions
   *
   * - Merge the draft state with the saved state
   * - Grade the exercise
   * - Remove unserializable props
   * - Save and refresh state
   */
  const submit = throttle(
    action(async function* (newState: Partial<InferShape<S['inputs']>>) {
      if (!canSubmit()) return
      // Read before the first await, where the store can't be read, and from the store rather than `data()`:
      // a step saved as soon as it is seen may still be loading, which `data()` would wait for.
      const before = snapshot(step)
      const stepData = before.data
      const compute = props.compute
      const parsed = await safeParseAnswer(newAnswer(), newState)
      if (!parsed.success) {
        // The checks' messages already tell the student why, but not the author of a preview,
        // unless a check couldn't run, whose error is logged already.
        const unchecked = parsed.issues.every((issue) => issue.message === uncheckedMessage)
        if (preview && !unchecked) {
          console.error(
            'A preview answer is refused',
            newState,
            parsed.issues.map((issue) => issue.message),
          )
        }
        return
      }
      const state = parsed.output as typeof step.state
      const submitted = Object.keys(state).length > 0
      let correct: boolean | undefined = undefined
      if (submitted) {
        setStatus('grading')
        affects(step, 'submitted')
        const result = props.grade({
          data: stepData,
          inputs: state,
          computed: await computeAnswered(compute, stepData, state),
        })
        correct = (await settleVerdicts(result)).correct
        setStatus('submitting')
      }
      const skill = await findSkill(stepData)
      const payload = { ...before, state, submitted, correct, skill }
      const saved = JSON.parse(JSON.stringify(payload)) as typeof payload
      yield exerciseContext().saveStep(stepContext(), saved, options())
      if (submitted && props.kind) answerRecorder.current?.(kinds.get(props.kind), saved)
      revalidate([
        exerciseContext().fetchSequence.keyFor(sequenceContext()),
        exerciseContext().getProgress.keyFor(sequenceContext()),
        // An empty save, as on opening the step, changes no one's progress.
        ...(submitted ? [getMyProgress.key, getMyMastery.key] : []),
      ])
      setGraded((n) => n + 1)
    }),
    1000,
  )

  /**
   * Grade a saved answer, of any student, as this step now would, for a regrade.
   * The question is the saved one, except for an exercise written in the page,
   * whose data comes from the source, as when the student sees it, so that a fix to it applies.
   */
  const gradeSaved: GradeSaved = async (saved) => {
    const ctx = stepContext()
    const savedQuestion = typeof props.data === 'function' || ctx.generated || ctx.position > 0
    return gradeAnswer(props, {
      data: { ...exerciseData(), ...(savedQuestion ? (saved.data as object) : {}) },
      state: saved.state,
    })
  }

  /**
   * Save on load
   */
  const [form, setForm] = createSignal<HTMLFormElement | null>(null)
  // A step saves itself once seen, so that opening a page doesn't save all its questions at once;
  // a preview's steps save nothing, and play their turns as soon as their form is there.
  const visible = preview ? () => form() !== null : createIsVisible(form)
  /** Whether this step took a preview's answer that isn't graded yet, which an empty save would replace. */
  let answering = false
  // By its config: in development, hot reloading wraps the step a page imports in a proxy of its own.
  const isMine = (turn: PreviewAction | undefined) =>
    turn !== undefined &&
    turn.exercise.config === (kinds.get(props.kind ?? '') as Partial<Exercise> | undefined)?.config
  createEffect(
    () => [visible(), step.submitted, fetched(), isMine(preview?.next())] as const,
    ([isVisible, submitted, fetched, turnIsMine]) => {
      // A turn that is this step's is submitted by the next effect, rather than an empty answer before it.
      if (submitted) answering = false
      if (isVisible && fetched === null && !submitted && !turnIsMine && !answering) {
        // The submission reads the step and its options as they are now, once.
        untrack(() => submit({}))
      }
    },
  )
  /**
   * The permissions, apart from what decides whether they matter, and asked only once it does (lazy):
   * an async memo reading a memo that waits on the options' makes Solid's dev build take it for
   * a read after its await, and error.
   */
  const canDeleteOwn = createMemo(async () => hasPermissions(['exercise:deleteOwn']), {
    name: 'step-can-delete-own',
    lazy: true,
  })
  const canReadStats = createMemo(async () => hasPermissions(['exercise:read']), {
    name: 'step-can-read-stats',
    lazy: true,
  })
  const canReset = createMemo(
    () =>
      !canSubmit() &&
      !options().readOnly &&
      stepContext().position === 0 &&
      step.submitted &&
      options().allowResets &&
      canDeleteOwn(),
    { name: 'step-can-reset' },
  )
  const watchStats = createMemo(
    () => {
      const watch = exerciseContext().watchStats
      if (!watch || stepContext().position !== 0) return null
      return canReadStats() ? watch : null
    },
    { name: 'step-watch-stats' },
  )
  const [resetting, setResetting] = createOptimistic(false)
  /**
   * Handle resetting the whole exercise
   */
  const reset = action(async function* () {
    if (!canReset()) return
    setResetting(true)
    // Starting again starts from an empty answer, keeping the data, which a generated question was drawn from.
    setStep((s) => {
      s.state = {} as typeof s.state
      s.submitted = false
      s.correct = undefined
    })
    const { position, ...ctx } = stepContext()
    yield exerciseContext().reset(ctx, options())
    revalidate([
      exerciseContext().fetchSequence.keyFor(sequenceContext()),
      exerciseContext().getProgress.keyFor(sequenceContext()),
      getMyProgress.key,
      getMyMastery.key,
    ])
  })

  const StepBoundary = (props: {
    fallback?: JSX.Element
    children?: JSX.Element
    offset?: number
  }) => (
    <StepContext
      value={() => ({ ...stepContext(), position: stepContext().position + (props.offset ?? 0) })}
    >
      <OptionsContext
        value={() => ({
          ...rawOptions(),
          // Some options need to be overriden or can't be inherited
          depth: options().depth + (props.offset ?? 0),
          video: null,
          ...(options().allowResubmissions && step.correct === false
            ? { allowResubmissions: false, readOnly: true }
            : {}),
        })}
      >
        <FeedbackContext
          value={{
            get correct() {
              return options().showFeedback ? step.correct : undefined
            },
            mark: (field) => {
              if (!options().showFeedback || step.correct === undefined) return undefined
              return marks()?.[field] ?? step.correct
            },
          }}
        >
          <SkillContext value={null}>
            <Boundary fallback={props.fallback}>{props.children}</Boundary>
          </SkillContext>
        </FeedbackContext>
      </OptionsContext>
    </StepContext>
  )

  const fields = createMemo(() =>
    mapValues(props.schema.inputs as S['inputs'], (schema, name) => {
      const kind = fieldKind(schema)
      const Field = dynamic(() =>
        kind === 'expr'
          ? MathField
          : kind === 'quantity'
            ? QuantityField
            : kind === 'vector2' || kind === 'vector3'
              ? VectorField
              : 'input',
      )
      return (
        <Boundary>
          <Field
            dimension={kind === 'vector2' ? 2 : kind === 'vector3' ? 3 : undefined}
            class="rounded-md border border-slate-300 bg-white"
            name={name}
            value={savedForm(saved()[name])}
            onInput={(e: { currentTarget: { value: string } }) => {
              setState((s) => {
                s[name] = e.currentTarget.value as (typeof s)[typeof name]
              })
            }}
            readonly={!canSubmit()}
          />
        </Boundary>
      )
    }),
  )

  const promptState = {
    get saved() {
      return saved()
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
  } satisfies ComponentProps<typeof props.prompt>['state']

  const Self = (attrs: Partial<StepProps<S, B, A>> & { note?: string }) => {
    const attempts = () =>
      [
        ...(props.attempts ?? []),
        { inputs: saved(), correct: step.correct ?? false, note: attrs.note },
      ] as StepProps<S, B, A>['attempts']
    return (
      <ExerciseOptions depth={options().depth}>
        <Step {...props} data={data()} {...omit(attrs, 'note')} attempts={attempts()} />
      </ExerciseOptions>
    )
  }

  const Next = (attrs: { children: typeof props.children }) => (
    <Show
      when={typeof attrs.children === 'function' && attrs.children}
      fallback={<>{attrs.children}</>}
    >
      {(next) => {
        const NextComponent = dynamic(() => next())
        return <NextComponent data={data()} inputs={saved()} />
      }}
    </Show>
  )

  const Prompt = dynamic(() => props.prompt)
  const Feedback = dynamic(() => props.feedback)
  const Help = dynamic(() => props.help)
  const asked = createMemo(() => props.compute?.asked?.({ data: data() }) ?? ({} as B), {
    name: 'step-asked',
  })
  const answered = createMemo(
    () => {
      const found = asked()
      const compute = props.compute?.answered
      if (!compute || !stored().submitted) return found as Merge<B, A>
      return Promise.resolve(compute({ ...found, data: data(), inputs: saved() })).then((more) => ({
        ...found,
        ...more,
      }))
    },
    { name: 'step-answered' },
  )
  /**
   * The mark of each input of the saved answer, when `grade` gives one for each:
   * graded again from what is saved, so that it shows after a reload too,
   * and only when an `Attempt` asks for one.
   */
  const marks = createMemo(
    async (): Promise<Record<string, boolean> | undefined> => {
      const [stepData, state, found] = [data(), saved(), answered()]
      if (!stored().submitted || step.correct === undefined) return undefined
      return (await settleVerdicts(props.grade({ data: stepData, inputs: state, computed: found })))
        .marks
    },
    { name: 'step-marks', lazy: true },
  )
  const [helped, setHelped] = createSignal(false, { name: 'step-helped' })
  const askHelp = async () => {
    setHelped(true)
    const before = snapshot(step)
    const skill = await findSkill(before.data)
    await exerciseContext().recordHelp?.(stepContext(), { data: before.data, skill })
  }

  // A preview's turn that names this step: it takes it once it can take an answer, saved or not,
  // and one answer at a time, which it submits once the page shows what the answer names.
  createEffect(
    () => {
      const next = preview?.next()
      // After what the step computes once asked, such as choices that the turn may name.
      return visible() && asked() !== undefined && canSubmit() && isMine(next) ? next : undefined
    },
    (turn) => {
      if (!turn || (turn.word === 'answers' && answering) || !preview!.take(turn)) return
      untrack(() => {
        if (turn.word === 'asksHelp') {
          if (props.help) void askHelp()
          else console.error('A preview asks for help a step without any', props.kind)
        } else {
          answering = true
          // Once the page shows the choices it names, which may come after the step settles.
          void waitForTurnAnswer(turn.answer, props.schema.inputs, form()).then(
            ({ values, ticks, unknown }) => {
              if (unknown.length > 0) {
                const choices = Array.from(form()?.querySelectorAll('input[data-choice]') ?? [])
                return console.error(
                  'A preview answer names no choice',
                  unknown,
                  choices.map((choice) => choice.closest('label')?.textContent),
                )
              }
              for (const tick of ticks) if (!tick.checked) tick.click()
              // What a tick stores is the step's own: once its draft shows it,
              // which waits for the step's async checks, as SymAPI's under load.
              const ticked = ticks
                .map((tick) => tick.dataset.field ?? '')
                .filter((field) => !(field in values))
              const draft = state as Record<string, unknown>
              void until(() => ticked.every((field) => draft[field] !== undefined), {
                timeout: 10_000,
              }).then(
                () => submit({ ...snapshot(state), ...values }),
                () => console.error('A preview tick was never stored', ticked),
              )
            },
          )
        }
      })
    },
  )

  let anchor: HTMLDivElement | undefined
  useScrollWhenLinked(
    () => (inherited ? undefined : props.id),
    () => anchor,
  )

  return (
    <div
      ref={anchor}
      id={!inherited && props.id ? exerciseAnchor(props.id) : undefined}
      class={cn('not-prose my-4 scroll-mt-4', props.class)}
      data-step={props.kind}
    >
      {/* Hovering the step or its tools shows its tools (`toolClass`), not those of the steps in its feedback. */}
      <div class="group/step">
        <StepBoundary fallback="Chargement de l'exercice...">
          <Form
            class={[
              'mb-4 rounded-2xl p-5 ring-1 transition-shadow',
              // The step awaiting an answer stands out from those answered above it.
              canSubmit()
                ? 'bg-white shadow-md ring-sky-200'
                : 'bg-slate-50 shadow-sm ring-slate-200',
              {
                'ml-6': options().depth === 1,
                'ml-12': options().depth === 2,
                'ml-18': options().depth === 3,
              },
            ]}
            readOnly={!canSubmit()}
            data-graded={graded()}
            ref={setForm}
            onSubmit={(e) => {
              e.preventDefault()
              // A field may write its value and submit in one handler, as on Enter: the draft shows that write once flushed.
              flush()
              submit(state)
            }}
          >
            <div class="grow">
              <Prompt
                data={data()}
                computed={asked()}
                inputs={fields()}
                Attempt={Attempt}
                state={promptState}
              />
              {/* Its own boundary: checks that ask the CAS run as the student types, around the fields. */}
              <Loading>
                <Show when={canSubmit() && !resetting()}>
                  <For each={issueMessages(validation().issues)}>
                    {(message) => (
                      <p
                        class="mx-auto my-3 w-fit rounded-lg bg-amber-50 px-3 py-1.5 text-sm text-amber-900 ring-1 ring-amber-200"
                        data-check-message
                      >
                        {message}
                      </p>
                    )}
                  </For>
                </Show>
                <Show when={canSubmit() && !resetting() && isValid()}>
                  <div class="mt-4 flex justify-center">
                    <button
                      class="cursor-pointer rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
                      disabled={
                        status() !== 'ready' || (isAsync(newAnswer()) && isPending(validation))
                      }
                    >
                      <Switch fallback="Soumettre">
                        <Match when={status() === 'grading'}>Correction en cours...</Match>
                        <Match when={status() === 'submitting'}>Soumission en cours...</Match>
                      </Switch>
                    </button>
                  </div>
                </Show>
              </Loading>
              <Show when={canSubmit() && !resetting() && props.help && !helped()}>
                <div class="mt-3 flex justify-center">
                  <button
                    type="button"
                    class="cursor-pointer rounded-lg px-3 py-1 text-sm text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                    onClick={() => void askHelp()}
                  >
                    Aide
                  </button>
                </div>
              </Show>
              {/* Only on the step awaiting an answer, not on those answered above it. */}
              <Show when={canSubmit() && options().video}>
                {(src) => <StepVideo src={src()} />}
              </Show>
            </div>
          </Form>
        </StepBoundary>
        {/* Outside the form, whose fields can't hold another step's. */}
        {/* Its answers are kept in memory: `recordHelp` saved that the student asked for it. */}
        <Show when={helped() && canSubmit()}>
          <PreviewContext
            value={{
              context: createMemoryContext(),
              next: () => preview?.next(),
              take: (turn) => preview?.take(turn) ?? false,
            }}
          >
            <StepBoundary offset={1}>
              <Help data={data()} computed={asked()} />
            </StepBoundary>
          </PreviewContext>
        </Show>
        {/* Before the feedback, whose steps have tools of their own: under the step they act on. */}
        <div class="-mt-2 flex flex-wrap gap-1 px-2">
          <Show when={canReset()}>
            <button class={toolClass} onClick={reset}>
              Recommencer l'exercice
            </button>
          </Show>
          <Show when={!preview}>
            <GradingTools
              step={stepContext()}
              scope={{
                ...sequenceContext(),
                position: stepContext().position,
                // In a generated sequence, each student meets a question at a position of their own.
                sequencePosition: stepContext().generated ? null : stepContext().sequencePosition,
              }}
              submitted={step.submitted}
              showFeedback={options().showFeedback}
              grade={gradeSaved}
            />
          </Show>
          <Show when={watchStats()}>
            {(watch) => (
              <ExerciseStats
                watch={() => {
                  const { position, ...ctx } = stepContext()
                  return watch()(ctx)
                }}
              />
            )}
          </Show>
        </div>
      </div>
      <Show when={step.submitted && options().showFeedback}>
        <StepBoundary fallback="Chargement du feedback..." offset={1}>
          <Feedback
            data={data()}
            computed={answered()}
            inputs={saved()}
            correct={step.correct ?? false}
            attempts={props.attempts ?? []}
            Self={Self}
            next={<Next>{props.children}</Next>}
          />
          <ExerciseOptions depth={options().depth}>
            <Show when={step.correct}>
              <Next>{props.children}</Next>
            </Show>
          </ExerciseOptions>
        </StepBoundary>
      </Show>
    </div>
  )
}

/**
 * Creates a step: a question, its correction, and what follows each answer.
 * Steps are the building blocks of exercises:
 * placed in a page as a tag, its data given as attributes, and placed in other steps' `feedback` to guide a student.
 * Answers are saved with the step's data, its skill and what the student entered.
 *
 * - `schema.data` declares the data of the question, such as the polynomial to factor;
 * - `schema.inputs` declares what the student enters, such as `{ attempt: 'expr' }`;
 * - `prompt` shows the question, `grade` corrects it, and `feedback` says what follows each answer.
 *
 * The step becomes a component, whose attributes are its data, plus:
 * `id` to save the answers (required for an exercise of its own, not inside a `Sequence`),
 * `options`, `feedback` to replace the step's for one page, `children` for what follows a right answer, `class`,
 * and `skill` to fix the skill it practises on this page.
 * Declare steps at module level, never inside a component.
 *
 * @example
 * export const Derivative = createStep({
 *   skill: 'analysis/derivatives',
 *   schema: { data: { f: 'expr' }, inputs: { attempt: 'expr' } },
 *   prompt: (ctx) => (
 *     <>
 *       <p>Calculez la dérivée de {tex`f(x) = ${ctx.data.f}`}.</p>
 *       <Attempt>{tex`f'(x) =`} {ctx.inputs.attempt}</Attempt>
 *     </>
 *   ),
 *   grade: (ctx) => ctx.inputs.attempt.isEqual(ctx.data.f.diff()),
 * })
 *
 * // In a page:
 * <Derivative id="derivee-1" f="x^3 - 2x" />
 */
/** The steps made by `createStep`, by the `kind` they mark the page with. */
const kinds = new Map<string, unknown>()

/**
 * Hears each answer that a step made by `createStep` saves, when set:
 * the exercises' tests record them, to check that they still parse and grade the same (`saved.test.ts` in packages/exercises).
 */
export const answerRecorder: { current?: (step: unknown, saved: StoredStep) => void } = {}

/** What `compute` gives for an answer: what it computes once asked, then once answered, merged. */
async function computeAnswered<B, A>(
  compute:
    { asked?: (ctx: never) => MaybeAsync<B>; answered?: (ctx: never) => MaybeAsync<A> } | undefined,
  data: unknown,
  inputs: unknown,
): Promise<Merge<B, A>> {
  type Run<R> = (ctx: unknown) => MaybeAsync<R>
  const found = (await (compute?.asked as Run<B> | undefined)?.({ data })) ?? ({} as B)
  const more =
    (await (compute?.answered as Run<A> | undefined)?.({ ...found, data, inputs })) ?? ({} as A)
  return { ...found, ...more }
}

/**
 * Grades an answer to the given question as `grade` would now:
 * `null` when the question or the answer no longer parses with the step's schema.
 */
async function gradeAnswer<S extends StepSchema, B, A>(
  step: Pick<StepProps<S, B, A>, 'schema' | 'grade' | 'compute'>,
  saved: { data: unknown; state: unknown },
) {
  const data = v.safeParse(ShapeSchema(step.schema.data), saved.data)
  const state = await safeParseAnswer(NewAnswerSchema(step.schema.inputs), saved.state)
  if (!data.success || !state.success) return null
  const result = step.grade({
    data: data.output,
    inputs: state.output as Partial<InferShape<S['inputs']>>,
    computed: await computeAnswered(step.compute, data.output, state.output),
  } as Parameters<typeof step.grade>[0])
  return (await settleVerdicts(result)).correct
}

/**
 * The grade a student gets for these inputs to this question of a step made by `createStep`, for tests:
 * `null` when the page would refuse the answer, or the question doesn't parse.
 *
 * @example
 * expect(await grade(Root, { expr: 'x^2 - 4' }, { attempt: '2' })).toBe(true)
 */
export const grade = <S extends StepSchema, B, A>(
  step: { config: Pick<StepProps<S, B, A>, 'schema' | 'grade' | 'compute'> },
  data: InferShape<S['data']>,
  inputs: InferShape<S['inputs']>,
) => gradeAnswer(step.config, { data, state: inputs })

/**
 * A saved answer to a step made by `createStep`, read through its schema as the page reads it,
 * and graded again with its saved question, as a regrade grades it: whether it parses, and its grade now.
 */
export async function regradeSavedAnswer(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Any step's computed data.
  step: { config: Pick<StepProps<StepSchema, any, any>, 'schema' | 'grade' | 'compute'> },
  saved: StoredStep,
) {
  if (!savedAnswerParses(step, saved)) return { parses: false }
  return { parses: true, correct: await gradeAnswer(step.config, saved) }
}

/**
 * Whether a saved answer parses with its step's schema by itself,
 * without the props its page gives the step, which are left out of what is saved (`omitFromJSON`).
 */
export function savedAnswerParses(
  step: { config: Pick<StepProps<StepSchema>, 'schema'> },
  saved: StoredStep,
) {
  const { schema } = step.config
  return v.safeParse(StoredStep(schema.data, schema.inputs), saved).success
}

/** The step made by `createStep` that rendered an element, such as `Root`, for tests: `undefined` for another. */
export function findStep(element: Element): unknown {
  const kind = element.closest('[data-step]')?.getAttribute('data-step')
  return kind ? kinds.get(kind) : undefined
}

export function createStep<S extends StepSchema, B = Nothing, A = Nothing>(
  step: Omit<StepProps<S, B, A>, 'data'> & NoInfer<FreeOfStepProps<S>>,
) {
  const taken = stepProps.filter((name) => listDataNames(step.schema.data).includes(name))
  if (taken.length > 0) {
    throw new Error(
      `A step's data can't be named ${taken.join(', ')}: createStep takes these props`,
    )
  }
  const kind = `step-${kinds.size + 1}`
  // Once for the same data and answer: grading computes it, then the feedback once the answer is saved,
  // and `Self` asking the question again. The key is their JSON, an expression's as written.
  const compute =
    step.compute &&
    ({
      asked: step.compute.asked && query(step.compute.asked, `${kind}-asked`),
      answered: step.compute.answered && query(step.compute.answered, `${kind}-answered`),
    } as typeof step.compute)
  const StepComponent: Component<
    {
      /**
       * Names the exercise on its page, to save its answers: required for an exercise of its own,
       * not for one in a `Sequence` or in another step's feedback.
       * Saved with the answers: never change it once students have answered.
       */
      id?: string
      /** The skill the exercise practises here, instead of the one its step finds. */
      skill?: SkillId
      /**
       * A model answer, such as `{ code }` for `PythonCode`, that a test checks the step accepts:
       * it fails when the grading, or what the page computes for it, goes wrong.
       * The browser's build leaves it out.
       */
      solution?: Solution<S>
    } & Pick<StepProps<S, B, A>, 'class' | 'feedback' | 'children' | 'options' | 'onChange'> &
      (InferShape<S['data']> | { data: StepProps<S, B, A>['data'] })
  > = (props) => {
    const data = omit(props, ...stepProps) as InferShape<S['data']> | undefined
    return (
      <Step
        {...step}
        compute={compute}
        kind={kind}
        id={props.id}
        solution={props.solution}
        class={props.class ?? step.class}
        skill={props.skill ?? step.skill}
        feedback={props.feedback ?? step.feedback}
        children={props.children ?? step.children}
        // `in` can't tell the data apart from attributes that might be named data.
        data={('data' in props ? props.data : data) as StepProps<S, B, A>['data']}
        options={async (data) => {
          async function getOptions(opt: typeof props.options) {
            if (!opt) return {}
            return typeof opt === 'function' ? await opt(data) : opt
          }
          const { inherited, options } = await allKeyed({
            inherited: getOptions(step.options),
            options: getOptions(props.options),
          })
          return { ...inherited, ...options }
        }}
        onChange={props.onChange ?? step.onChange}
      />
    )
  }
  const component = Object.assign(StepComponent, { config: step })
  kinds.set(kind, component)
  return component
}

/**
 * A step made by `createStep`, to be used as a tag or in another step's feedback.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- Any computed data: with unknown, a step's feedback, which reads it, no longer fits. */
export type StepComponent<S extends StepSchema, B = any, A = any> = ReturnType<
  typeof createStep<S, B, A>
>
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * Creates a step from an existing one, with data of its own:
 * `transform` builds the existing step's data from the new data,
 * and its prompt, correction and remediation are reused as they are.
 * Use it to adapt an exercise to another context,
 * such as asking for the value of a function at a point with the `Simple` step.
 * `transform` must be pure: what is saved, the new data, must give the same question again.
 * A field it returns may be a promise, as what the CAS decides:
 * `answer: vector.areDependent(x, y).then((dependent) => (dependent ? 'yes' : 'no'))`;
 * the question then shows once it is settled.
 *
 * - `component`: the existing step;
 * - `schema`: the new data;
 * - `transform`: from the new data to the existing step's;
 * - `patch`: props of the existing step to replace, such as `feedback`.
 *
 * @example
 * export const Evaluation = createDerivedStep(Simple, { f: 'expr', a: 'expr' }, (data) => ({
 *   prompt: <p>Calculez {tex`f(${data.a})`} pour {tex`f(x) = ${data.f}`}.</p>,
 *   label: tex`f(${data.a}) =`,
 *   grade: (attempt) => data.f.subs({ x: data.a }).isEqual(attempt),
 * }))
 *
 * // In a page:
 * <Evaluation id="valeur" f="x^2 + 1" a="3" />
 */
export function createDerivedStep<R extends Shape, S extends StepSchema, B, A>(
  component: StepComponent<S, B, A>,
  schema: R,
  transform: (
    data: InferShape<NoInfer<R>, 'output'>,
  ) => Contextual<MaybeAsyncFields<InferShape<NoInfer<S>['data']>>>,
  patch: Partial<StepProps<{ data: R; inputs: S['inputs'] }, B, A>> = {},
) {
  const step = component.config
  type Data = InferShape<S['data'], 'output'>
  const parse = (fields: unknown): Data =>
    v.parse(ShapeSchema(step.schema.data as S['data']), fields)
  /** The base step's data: at once, unless a field is a promise. */
  function fullTransform(data: InferShape<NoInfer<R>, 'output'>): MaybeAsync<Data> {
    // Called before anything is awaited, so that its JSX belongs to the caller's scope.
    const fields = Object.entries(transform(data))
    if (!fields.some(([, value]) => isThenable(value))) return parse(Object.fromEntries(fields))
    return Promise.all(fields.map(async ([name, value]) => [name, await value] as const)).then(
      (settled) => parse(Object.fromEntries(settled)),
    )
  }
  /** The base step's data where nothing shows it, such as in `grade`: the JSX it holds, its prompt for instance, is disposed at once. */
  const computeData = (data: InferShape<NoInfer<R>, 'output'>) =>
    createRoot((dispose) => {
      try {
        return fullTransform(data)
      } finally {
        dispose()
      }
    })
  /** `use` applied to the base step's data, at once when it is. */
  const withData = <T,>(data: InferShape<NoInfer<R>, 'output'>, use: (data: Data) => T) => {
    const computed = computeData(data)
    return isThenable(computed) ? computed.then(use) : use(computed)
  }
  type Derived = { data: R; inputs: S['inputs'] }
  const config: Omit<StepProps<Derived, B, A>, 'data'> = {
    ...step,
    schema: { data: schema, inputs: step.schema.inputs },
    compute: step.compute && {
      asked:
        step.compute.asked &&
        ((ctx) => withData(ctx.data, (data) => step.compute!.asked!({ data }))),
      answered:
        step.compute.answered &&
        ((ctx) => withData(ctx.data, (data) => step.compute!.answered!({ ...ctx, data }))),
    },
    prompt: (props) => {
      const Prompt = dynamic(() => step.prompt)
      const data = createMemo(() => fullTransform(props.data), { name: 'derived-prompt-data' })
      return <Prompt {...props} data={data()} />
    },
    grade: (ctx) => withData(ctx.data, (data) => step.grade({ ...ctx, data })),
    skill: (data) => {
      const skill = step.skill
      return typeof skill === 'function' ? withData(data, skill) : skill
    },
    feedback: (props) => {
      const Self: ComponentProps<NonNullable<typeof step.feedback>>['Self'] = (attrs) => {
        const Component = dynamic(() => props.Self)
        return (
          <Component
            {...attrs}
            data={props.data}
            feedback={
              attrs.feedback
                ? (feedbackProps) => {
                    const Patched = dynamic(() => attrs.feedback)
                    const data = createMemo(() => fullTransform(feedbackProps.data), {
                      name: 'derived-self-feedback-data',
                    })
                    return <Patched {...feedbackProps} data={data()} Self={Self} />
                  }
                : undefined
            }
          />
        )
      }
      const Feedback = dynamic(() => step.feedback)
      const data = createMemo(() => fullTransform(props.data), { name: 'derived-feedback-data' })
      return <Feedback {...props} Self={Self} data={data()} />
    },
    ...patch,
  }
  // The derived data's names are checked when createStep runs: R is still generic here.
  return createStep<Derived, B, A>(config as typeof config & FreeOfStepProps<Derived>)
}
