import type { Compute, MaybeAsync, Nothing, StepTypes } from './stepProps'

/** An object type with its intersections merged, as an editor shows it. */
type Simplify<T> = { [K in keyof T]: T[K] } & {}

/** Refuses a value's name that its scope already holds, naming it, so that a name always means one thing. */
type Fresh<N extends string, Scope> = N extends keyof Scope
  ? { error: `Rename the value ${N}: a data field, an input or an earlier value is named so` }
  : unknown

/**
 * The values a step computes (`compute`), one at a time, each named and typed by what it returns:
 * `asked` from the question's data, once per question, which the prompt, `help` and `skill` can read,
 * then `answered`, which also reads the student's answer, computed again after each answer.
 * Each function receives one flat scope: the data's fields, then the inputs for `answered`,
 * and the values declared before it, so that a value reads only what it can be computed from.
 * Values that don't read each other are computed at once.
 *
 * @example
 * compute: (v) => v
 *   .asked('technique', ({ expr }) => expr.technique())
 *   .answered('equal', ({ expr, attempt }) => attempt.isEqual(expr))
 *   .answered('factored', ({ attempt }) => attempt.isFactored())
 */
export type Values<Data, Inputs, Asked = Nothing, Answered = Nothing> = {
  asked<N extends string, V>(
    name: N & Fresh<N, Data & Inputs & Asked & Answered>,
    compute: (scope: Simplify<Data & Asked>) => MaybeAsync<V>,
  ): Values<Data, Inputs, Simplify<Asked & Record<N, V>>, Answered>
  answered<N extends string, V>(
    name: N & Fresh<N, Data & Inputs & Asked & Answered>,
    compute: (scope: Simplify<Data & Inputs & Asked & Answered>) => MaybeAsync<V>,
  ): Values<Data, Inputs, Asked, Simplify<Answered & Record<N, V>>>
}

/** The names a step's data and inputs share, which a flat scope can't hold both of. */
export type Shared<Data, Inputs> = Extract<Data extends unknown ? keyof Data : never, keyof Inputs>

/**
 * What `compute` receives: the start of the chain,
 * or, when a data field and an input share a name, the error that says to rename one.
 */
export type ValuesStart<T extends StepTypes> = [Shared<T['data'], T['inputs']>] extends [never]
  ? Values<T['data'], T['inputs']>
  : {
      error: `Rename the data field or the input ${Shared<T['data'], T['inputs']> & string}: values read them side by side`
    }

/** A step's `compute`: the chain of its values, from its start. */
export type ComputeValues<T extends StepTypes, B, A> = (
  values: ValuesStart<T>,
) => Values<T['data'], T['inputs'], B, A>

type Moment = 'asked' | 'answered'
export type Entry = { name: string; moment: Moment; compute: (scope: object) => unknown }

/** Thrown by a scope whose value isn't computed yet: its function runs again once it is. */
class Pending extends Error {
  constructor(readonly value: string) {
    super(`${value} is still computing`)
  }
}

/**
 * Computes `entries` from `base`, each as soon as the earlier values it reads are:
 * a function that reads one still computing throws `Pending`, waits for it, then runs again,
 * so that values that don't read each other are computed at once.
 * A value can read only those declared before it, as its type says.
 */
export async function computeEntries(entries: readonly Entry[], base: object) {
  const results = new Map<string, Promise<unknown>>()
  const settled = new Map<string, unknown>()
  const run = async (entry: Entry, index: number) => {
    const earlier = new Set(entries.slice(0, index).map((e) => e.name))
    const later = new Set(entries.slice(index).map((e) => e.name))
    const scope = new Proxy(base, {
      get(target, key, receiver) {
        if (typeof key === 'string' && earlier.has(key)) {
          if (settled.has(key)) return settled.get(key)
          throw new Pending(key)
        }
        if (typeof key === 'string' && later.has(key)) {
          throw new Error(`The value ${entry.name} reads ${key}, declared after it`)
        }
        return Reflect.get(target, key, receiver) as unknown
      },
    })
    for (;;) {
      try {
        const value = await entry.compute(scope)
        settled.set(entry.name, value)
        return value
      } catch (error) {
        if (!(error instanceof Pending)) throw error
        // Rejects with the error of the value it reads, which this one can't be computed without.
        await results.get(error.value)
      }
    }
  }
  entries.forEach((entry, index) => results.set(entry.name, run(entry, index)))
  const values = await Promise.all(
    entries.map(async (entry) => [entry.name, await results.get(entry.name)] as const),
  )
  return Object.fromEntries(values)
}

/** The chain as it runs: its entries, in order, or what a derived step computes from its base step's. */
export class ValueChain {
  constructor(
    readonly entries: readonly Entry[],
    readonly compiled?: Compute<StepTypes, unknown, unknown>,
  ) {}
  asked(name: string, compute: Entry['compute']) {
    return new ValueChain([...this.entries, { name, moment: 'asked', compute }])
  }
  answered(name: string, compute: Entry['compute']) {
    return new ValueChain([...this.entries, { name, moment: 'answered', compute }])
  }
}

const compiled = new WeakMap<object, Compute<StepTypes, unknown, unknown>>()

/**
 * What a step's `compute` computes, as `{ asked, answered }`:
 * `asked` from the data, `answered` from the data, the inputs and what `asked` found.
 * Each is left out when no value of its moment is declared. Compiled once for each `compute`.
 */
export function compileValues<T extends StepTypes, B, A>(
  compute: ComputeValues<T, B, A>,
): Compute<T, B, A> {
  const known = compiled.get(compute)
  if (known) return known as Compute<T, B, A>
  const chain = (compute as unknown as (v: ValueChain) => ValueChain)(new ValueChain([]))
  const result = chain.compiled ?? compileEntries(chain.entries)
  compiled.set(compute, result)
  return result as Compute<T, B, A>
}

function compileEntries(entries: readonly Entry[]): Compute<StepTypes, unknown, unknown> {
  const asked = entries.filter((entry) => entry.moment === 'asked')
  const answered = entries.filter((entry) => entry.moment === 'answered')
  return {
    asked: asked.length ? ({ data }) => computeEntries(asked, { ...(data as object) }) : undefined,
    answered: answered.length
      ? ({ data, inputs, ...found }) =>
          computeEntries(answered, { ...(data as object), ...inputs, ...found })
      : undefined,
  }
}

/**
 * The `compute` of a step derived from another, whose data it computes from its own (`withBase`):
 * the base step's values, computed from that data.
 */
export function deriveValues<T extends StepTypes, Base extends StepTypes, B, A>(
  compute: ComputeValues<Base, B, A>,
  withBase: <R>(data: T['data'], use: (data: Base['data']) => R) => R | PromiseLike<R>,
): ComputeValues<T, B, A> {
  const base = compileValues(compute)
  const derived: Compute<T, B, A> = {
    asked:
      base.asked && ((ctx) => Promise.resolve(withBase(ctx.data, (data) => base.asked!({ data })))),
    answered:
      base.answered &&
      ((ctx) => Promise.resolve(withBase(ctx.data, (data) => base.answered!({ ...ctx, data })))),
  }
  const chain = new ValueChain([], derived as Compute<StepTypes, unknown, unknown>)
  return (() => chain) as unknown as ComputeValues<T, B, A>
}
