/**
 * What TypeScript tells a teacher who writes a step: the types `createStep` infers, and the mistakes it refuses.
 * `bun run typecheck` checks this file; the test only runs it, so that each `createStep` stays valid at runtime too.
 */
import type { JSX } from '@solidjs/web'
import { describe, expect, expectTypeOf, test } from 'bun:test'
import * as v from 'valibot'
import type { Expression, Vector } from '../expr'

await import('./test.mocks')
const { createStep } = await import('./createStep')
const { createDerivedStep } = await import('./createDerivedStep')
const { grade } = await import('./grade')
const { schemas } = await import('./schemas')
const { withVariable } = await import('./shape')
const { Step } = await import('./step')

/** Type-checks an element without rendering it. */
const accepts = (element: () => JSX.Element) => element

const Sum = createStep({
  schema: { data: { a: 'number', b: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => {
    expectTypeOf(ctx.data).toEqualTypeOf<{ a: number; b: number }>()
    expectTypeOf(ctx.fields).toEqualTypeOf<{ answer: () => JSX.Element }>()
    expectTypeOf(ctx.draft.current).toEqualTypeOf<{ answer?: string }>()
    ctx.draft.set('answer', 'x')
    ctx.draft.set('answer', (previous) => `${previous ?? ''}x`)
    // @ts-expect-error -- not an input of the step.
    ctx.draft.set('answr', 'x')
    // @ts-expect-error -- an answer is entered as text.
    ctx.draft.set('answer', 1)
    return <ctx.fields.answer />
  },
  grade: (ctx) => {
    expectTypeOf(ctx.data).toEqualTypeOf<{ a: number; b: number }>()
    expectTypeOf(ctx.inputs).toEqualTypeOf<{ answer: string }>()
    return Number(ctx.inputs.answer) === ctx.data.a + ctx.data.b
  },
  feedback: (ctx) => {
    expectTypeOf(ctx.correct).toEqualTypeOf<boolean>()
    expectTypeOf(ctx.attempts[0]!.inputs).toEqualTypeOf<{ answer: string }>()
    return <ctx.Self data={{ a: 1, b: 2 }} note="again" />
  },
})

describe('createStep', () => {
  test('reads the words of its schema into what they mean', () => {
    createStep({
      schema: {
        data: { f: 'expr', u: 'vector', prompt: v.optional(schemas.jsx) },
        inputs: { attempt: 'polynomial', y: 'vector2' },
      },
      prompt: (ctx) => {
        expectTypeOf(ctx.data.f).toEqualTypeOf<Expression<'output'>>()
        expectTypeOf(ctx.data.u).toExtend<Vector>()
        expectTypeOf(ctx.data.prompt).toEqualTypeOf<string | (() => JSX.Element) | undefined>()
        return null
      },
      grade: (ctx) => {
        expectTypeOf(ctx.inputs.attempt).toEqualTypeOf<Expression<'output'>>()
        expectTypeOf(ctx.inputs.y).toExtend<Vector>()
        return ctx.inputs.attempt.isEqual(ctx.data.f)
      },
    })
  })

  test('takes a vector as its components, or written whole', () => {
    const Opposite = createStep({
      schema: { data: { x: 'vector' }, inputs: { y: 'vector2' } },
      prompt: (ctx) => <ctx.fields.y />,
      grade: (ctx) => ctx.inputs.y.isEqual(ctx.data.x.scale(-1)),
    })
    accepts(() => <Opposite id="opposite" x={['1', '-2']} />)
    accepts(() => <Opposite id="opposite" x="(1, -2)" />)
    // @ts-expect-error -- a vector, not a number.
    accepts(() => <Opposite id="opposite" x={1} />)
  })

  test('takes its data as attributes, or as a whole, or drawn by generate', () => {
    accepts(() => <Sum id="sum" a={1} b={2} />)
    accepts(() => <Sum id="sum" data={{ a: 1, b: 2 }} />)
    accepts(() => <Sum id="sum" generate={() => ({ a: 1, b: 2 })} />)
    accepts(() => <Sum id="sum" generate={async () => ({ a: 1, b: 2 })} />)
    // @ts-expect-error -- data drawn by `generate` can't be written too.
    accepts(() => <Sum id="sum" data={{ a: 1, b: 2 }} generate={() => ({ a: 1, b: 2 })} />)
    // @ts-expect-error -- data is written, or drawn by `generate`, not given as a function.
    accepts(() => <Sum id="sum" data={() => ({ a: 1, b: 2 })} />)
    // @ts-expect-error -- `a` is a number.
    accepts(() => <Sum id="sum" a="1" b={2} />)
    // @ts-expect-error -- `b` is missing.
    accepts(() => <Sum id="sum" a={1} />)
    accepts(() => <Sum id="sum" a={1} b={2} solution={{ answer: '3' }} />)
    // @ts-expect-error -- a solution is given as the inputs take it.
    accepts(() => <Sum id="sum" a={1} b={2} solution={{ answer: 3 }} />)
  })

  test('refuses data that takes the name of one of its props', () => {
    expect(() =>
      // @ts-expect-error -- `id` is a prop of every step.
      createStep({
        schema: { data: { id: 'string' }, inputs: { answer: 'string' } },
        prompt: () => null,
        grade: () => true,
      }),
    ).toThrow("A step's data can't be named id")
  })

  test('types what it computes: what it finds once answered over what it finds once asked', () => {
    createStep({
      schema: { data: { a: 'number' }, inputs: { answer: 'string' } },
      compute: {
        asked: ({ data }) => ({ double: data.a * 2, note: 'asked' }),
        answered: ({ inputs, double }) => ({ note: inputs.answer.length === double }),
      },
      prompt: (ctx) => {
        expectTypeOf(ctx.computed).toEqualTypeOf<{ double: number; note: string }>()
        return null
      },
      grade: (ctx) => {
        expectTypeOf(ctx.computed.double).toEqualTypeOf<number>()
        expectTypeOf(ctx.computed.note).toEqualTypeOf<boolean>()
        return ctx.computed.note
      },
      feedback: (ctx) => {
        expectTypeOf(ctx.computed.note).toEqualTypeOf<boolean>()
        return null
      },
    })
  })

  test('gives an optional input to grade as possibly missing', () => {
    createStep({
      schema: { data: {}, inputs: { x2: v.optional(schemas.vector2), y: 'string' } },
      prompt: () => null,
      grade: (ctx) => {
        expectTypeOf(ctx.inputs.x2).toExtend<Vector | undefined>()
        expectTypeOf<undefined>().toExtend<typeof ctx.inputs.x2>()
        expectTypeOf(ctx.inputs.y).toEqualTypeOf<string>()
        return true
      },
    })
  })

  test('narrows a union of data on each member', () => {
    createStep({
      schema: {
        data: [{ a: 'number' }, { label: 'string' }],
        inputs: { answer: 'string' },
      },
      prompt: (ctx) => {
        expectTypeOf(ctx.data).toEqualTypeOf<{ a: number } | { label: string }>()
        return null
      },
      grade: () => true,
    })
  })

  test('fills in the variable that withVariable finds', () => {
    createStep({
      schema: { data: withVariable({ f: 'expr' }, 'f'), inputs: { attempt: 'expr' } },
      prompt: (ctx) => {
        expectTypeOf(ctx.data.variable).toEqualTypeOf<string>()
        return null
      },
      grade: () => true,
    })
  })

  test('grades in tests with the data and inputs a page gives', async () => {
    expectTypeOf(grade(Sum, { a: 1, b: 2 }, { answer: '3' })).resolves.toEqualTypeOf<
      boolean | null
    >()
    // @ts-expect-error -- `b` is missing.
    void grade(Sum, { a: 1 }, { answer: '3' })
    await grade(Sum, { a: 1, b: 2 }, { answer: '3' })
  })
})

describe('createDerivedStep', () => {
  test("takes its own data, and builds the base step's from it", () => {
    const Double = createDerivedStep(Sum, {
      schema: { n: 'number' },
      data: ({ n }) => {
        expectTypeOf(n).toEqualTypeOf<number>()
        return { a: n, b: Promise.resolve(n) }
      },
    })
    accepts(() => <Double id="double" n={2} />)
    // @ts-expect-error -- the base step's data isn't the derived step's.
    accepts(() => <Double id="double" a={2} b={2} />)
    // @ts-expect-error -- `b` is missing from the base step's data.
    createDerivedStep(Sum, { schema: { n: 'number' }, data: ({ n }) => ({ a: n }) })
  })

  test('gives a patch the derived data', () => {
    createDerivedStep(Sum, {
      schema: { n: 'number' },
      data: ({ n }) => ({ a: n, b: n }),
      feedback: (ctx) => {
        expectTypeOf(ctx.data).toEqualTypeOf<{ n: number }>()
        return null
      },
    })
  })
})

describe('Step', () => {
  test('takes neither the kind nor the earlier answers, which only the platform gives', () => {
    const schema = { data: { a: 'number' }, inputs: { answer: 'string' } } as const
    const grade = () => true
    const prompt = () => null
    accepts(() => <Step schema={schema} data={{ a: 1 }} grade={grade} prompt={prompt} />)
    // @ts-expect-error -- `createStep` sets the kind.
    accepts(() => <Step schema={schema} data={{ a: 1 }} grade={grade} prompt={prompt} kind="sum" />)
    accepts(() => (
      // @ts-expect-error -- `Self` passes on the earlier answers.
      <Step schema={schema} data={{ a: 1 }} grade={grade} prompt={prompt} attempts={[]} />
    ))
  })
})
