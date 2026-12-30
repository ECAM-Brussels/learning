/**
 * The data and inputs of a step as `data`, `field`, `variableOf`, `unsaved` and `choice` write them,
 * which `.step` files compile to: what a page may give, what it is filled in and refused with, and the types a step reads.
 * `bun run typecheck` checks the types; the test runs them.
 */
import type { JSX } from '@solidjs/web'
import { describe, expect, expectTypeOf, test } from 'bun:test'
import * as v from 'valibot'
import type { Expression } from '../expr'

await import('./test.mocks')
const { choice, data, field, findChoiceLabels, unsaved, variableOf } = await import('./fields')
const { createStep } = await import('./createStep')
const { grade } = await import('./grade')
const { listDataNames } = await import('./stepProps')

const parse = (schema: v.GenericSchema, value: unknown) => v.safeParse(schema, value)
const messages = (result: v.SafeParseResult<v.GenericSchema>) =>
  result.issues?.map((issue) => issue.message)

describe('data', () => {
  const Axis = data({
    A: 'vector',
    B: 'vector',
    figure: field('boolean', { optional: true }),
    legs: field('boolean', { default: false }),
    triangle: field('boolean', { default: false }),
  })
    .default('figure', ({ legs }) => legs)
    .require(({ legs, triangle }) => !legs || triangle, 'The legs are labelled on a triangle')

  test('a field the page leaves out takes its default, which may read the others', () => {
    const read = parse(Axis, { A: ['0', '0'], B: ['1', '0'], legs: true, triangle: true })
    expect(read.success).toBe(true)
    expect(read.output).toMatchObject({ legs: true, triangle: true, figure: true })
    expect(parse(Axis, { A: ['0', '0'], B: ['1', '0'] }).output).toMatchObject({ figure: false })
  })

  test('data that a requirement refuses is refused with its message', () => {
    const read = parse(Axis, { A: ['0', '0'], B: ['1', '0'], legs: true })
    expect(messages(read)).toEqual(['The legs are labelled on a triangle'])
  })

  test('data of the wrong type is refused', () => {
    expect(parse(Axis, { A: ['0', '0'] }).success).toBe(false)
  })

  test('its fields are its names, which no step takes as a prop', () => {
    expect(listDataNames(Axis)).toEqual(['A', 'B', 'figure', 'legs', 'triangle'])
  })

  test('a step reads the data as filled in, its defaults no longer optional', () => {
    type Read = v.InferOutput<typeof Axis>
    expectTypeOf<Read['figure']>().toEqualTypeOf<boolean>()
    expectTypeOf<Read['legs']>().toEqualTypeOf<boolean>()
    expectTypeOf<Read['A']>().not.toBeAny()
    // @ts-expect-error -- not a field of the data.
    Axis.default('nope', () => true)
    // @ts-expect-error -- a figure is a boolean.
    Axis.default('figure', () => 1)
  })

  test('another data spreads its fields', () => {
    const Labelled = data({ ...Axis.fields, label: 'string' })
    expect(listDataNames(Labelled)).toContain('label')
    expect(parse(Labelled, { A: ['0', '0'], B: ['1', '0'], label: 'AB' }).success).toBe(true)
  })

  test('extended data keeps the defaults and checks of the data it extends', () => {
    const Labelled = Axis.extend({ label: 'string' })
    expect(parse(Labelled, { A: ['0', '0'], B: ['1', '0'], label: 'AB' }).output).toMatchObject({
      figure: false,
      label: 'AB',
    })
    const refused = parse(Labelled, { A: ['0', '0'], B: ['1', '0'], legs: true, label: 'AB' })
    expect(messages(refused)).toEqual(['The legs are labelled on a triangle'])
    expectTypeOf<v.InferOutput<typeof Labelled>['figure']>().toEqualTypeOf<boolean>()
    expectTypeOf<v.InferOutput<typeof Labelled>['label']>().toEqualTypeOf<string>()
  })

  test('completed data is what complete returns, or refused with the message it returns', () => {
    const Sides = data({ a: 'number', b: 'number' }).complete(({ a, b }) =>
      a > 0 && b > 0 ? { a, b, hypotenuse: Math.hypot(a, b) } : 'A side is positive',
    )
    expect(parse(Sides, { a: 3, b: 4 }).output).toEqual({ a: 3, b: 4, hypotenuse: 5 })
    expect(messages(parse(Sides, { a: -3, b: 4 }))).toEqual(['A side is positive'])
    expectTypeOf<v.InferOutput<typeof Sides>>().toEqualTypeOf<{
      a: number
      b: number
      hypotenuse: number
    }>()
  })
})

describe('variableOf', () => {
  test('the variable is the one given, or the only unknown of the expression', () => {
    const Derivative = data({ f: 'expr', variable: variableOf('f') })
    expect(parse(Derivative, { f: '\\sin(3t)' }).output).toMatchObject({ variable: 't' })
    expect(parse(Derivative, { f: 'at+b', variable: 't' }).output).toMatchObject({
      variable: 't',
    })
    expect(parse(Derivative, { f: '3' }).output).toMatchObject({ variable: 'x' })
    expectTypeOf<v.InferOutput<typeof Derivative>['variable']>().toEqualTypeOf<string>()
  })

  test('an expression of several unknowns needs its variable, unless it may stay unknown', () => {
    const strict = data({ f: 'expr', variable: variableOf('f') })
    expect(parse(strict, { f: 'at+b' }).success).toBe(false)
    const loose = data({ f: 'expr', variable: variableOf('f', { optional: true }) })
    const read = parse(loose, { f: 'at+b' })
    expect(read.success).toBe(true)
    expect(read.output).toMatchObject({ variable: undefined })
    expectTypeOf<v.InferOutput<typeof loose>['variable']>().toEqualTypeOf<string | undefined>()
  })
})

describe('unsaved', () => {
  test('an unsaved field is given to the step but left out of what is saved', () => {
    const Graph = data({ n: 'number', calculate: unsaved(v.function()) })
    const read = parse(Graph, { n: 1, calculate: () => 2 })
    expect(read.success).toBe(true)
    expect(JSON.parse(JSON.stringify(read.output))).toEqual({ n: 1 })
  })
})

describe('field', () => {
  test('an input that a requirement refuses shows its message, whatever the kind', async () => {
    const equation = field('expr').require((e) => e.isEquation(), 'Écris une égalité.')
    expect(messages(parse(equation, 'x+1'))).toEqual(['Écris une égalité.'])
    expect(parse(equation, 'x=1').success).toBe(true)
    const short = field('string').requireAsync((s) => Promise.resolve(s.length < 3), 'Trop long.')
    expect((await v.safeParseAsync(short, 'abcd')).issues?.map((i) => i.message)).toEqual([
      'Trop long.',
    ])
  })

  test('a requirement reads the value as the step does', () => {
    field('expr').require((e) => {
      expectTypeOf(e).toEqualTypeOf<Expression<'output'>>()
      return true
    }, '')
    field('number').require((n) => {
      expectTypeOf(n).toEqualTypeOf<number>()
      return true
    }, '')
  })
})

describe('choice', () => {
  const Technique = choice({
    table: 'La table et la linéarité',
    'cyclic-parts': 'Des parties qui reviennent',
  })

  test('the key of the option picked is saved, any other refused', () => {
    expect(parse(Technique, 'cyclic-parts').success).toBe(true)
    expect(parse(Technique, 'parts').success).toBe(false)
    expectTypeOf<v.InferOutput<typeof Technique>>().toEqualTypeOf<'table' | 'cyclic-parts'>()
  })

  test('the step finds the options it shows', () => {
    expect(findChoiceLabels(Technique)).toEqual({
      table: 'La table et la linéarité',
      'cyclic-parts': 'Des parties qui reviennent',
    })
    expect(findChoiceLabels(Technique.require(() => true, ''))).toBeDefined()
  })
})

test('a step takes data and inputs made by data and field', () => {
  const Square = createStep({
    schema: {
      data: data({ n: 'number', shown: field('boolean', { default: true }) }),
      inputs: { attempt: field('number').require((n) => n >= 0, 'Un carré est positif.') },
    },
    prompt: (ctx) => {
      expectTypeOf(ctx.data).toEqualTypeOf<{ n: number; shown: boolean }>()
      return ctx.fields.attempt
    },
    grade: (ctx) => {
      expectTypeOf(ctx.inputs.attempt).toEqualTypeOf<number>()
      return ctx.inputs.attempt === ctx.data.n ** 2
    },
  })
  const element: () => JSX.Element = () => <Square n={3} />
  expect(element).toBeFunction()
})

test('a chemical formula or reaction by default is written as text, checked as it is written', () => {
  const Rust = data({
    product: field('formula', { default: 'Fe2O3' }),
    unbalanced: field('reaction', { default: 'Fe + O2 -> Fe2O3' }),
  })
  const read = v.parse(Rust, {})
  expect(read.product.isEqual('Fe2O3')).toBe(true)
  expect(read.unbalanced.balance().toString()).toBe('4Fe + 3O2 -> 2Fe2O3')
  // @ts-expect-error -- no element is written Xy.
  field('formula', { default: 'Xy2' })
  // @ts-expect-error -- a reaction has an arrow.
  field('reaction', { default: 'Fe + O2' })
})

test('an answer that the CAS cannot tell right is wrong, alone, in a list or by input', async () => {
  const schema = { data: {}, inputs: { attempt: 'string' } } as const
  const undecided = () => Promise.resolve<boolean | undefined>(undefined)
  const Alone = createStep({ schema, prompt: () => null, grade: undecided })
  const Listed = createStep({ schema, prompt: () => null, grade: () => [true, undecided()] })
  const Marked = createStep({ schema, prompt: () => null, grade: () => ({ attempt: undecided() }) })
  expect(await grade(Alone, {}, { attempt: 'a' })).toBe(false)
  expect(await grade(Listed, {}, { attempt: 'a' })).toBe(false)
  expect(await grade(Marked, {}, { attempt: 'a' })).toBe(false)
})
