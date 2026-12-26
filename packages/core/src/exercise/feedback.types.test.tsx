import { describe, expectTypeOf, test } from 'bun:test'
import type { Expression } from '../expr'
import { createStep } from './createStep'
import { feedback } from './feedback'
import { schemas } from './schemas'

const Inner = createStep({
  schema: { data: { expr: schemas.expr }, inputs: { factor: 'expr' } },
  prompt: () => null,
  grade: () => true,
})

describe('feedback', () => {
  test('types its cases from the step it is placed in', () => {
    createStep({
      schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
      compute: (v) => v.answered('equal', ({ expr, attempt }) => attempt.isEqual(expr)),
      prompt: () => null,
      grade: (ctx) => ctx.computed.equal,
      feedback: feedback({
        compute: (v) => v.answered('reducible', ({ attempt, equal }) => (equal ? attempt : null)),
        explain: [
          {
            name: 'not-equal',
            when: ({ equal }) => !equal,
            say: ({ expr, attempt }) => {
              expectTypeOf(expr).toEqualTypeOf<Expression<'output'>>()
              expectTypeOf(attempt).toEqualTypeOf<Expression<'output'>>()
              return null
            },
            examples: [{ expr: 'x^2 - 1', attempt: '(x - 1)^2' }],
          },
        ],
        guides: [
          {
            name: 'reducible',
            then: (g) =>
              g
                .on('reducible')
                .say(({ reducible }) => {
                  expectTypeOf(reducible).toEqualTypeOf<Expression<'output'>>()
                  return null
                })
                .ask(Inner, ({ reducible }) => ({ expr: reducible }), 'inner')
                .say(({ inner }) => {
                  expectTypeOf(inner.factor).toEqualTypeOf<Expression<'output'>>()
                  return null
                })
                .again(({ inner }) => ({ expr: inner.factor })),
            examples: [{ expr: 'x^3 - x', attempt: 'x(x^2 - 1)' }],
          },
          {
            name: 'anything',
            then: (g) =>
              g.say(({ reducible }) => {
                expectTypeOf(reducible).toEqualTypeOf<Expression<'output'> | null>()
                return null
              }),
            examples: [],
          },
        ],
      }),
    })
  })

  /* eslint-disable @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call -- What these tests expect TypeScript to refuse has no type. */
  test('refuses what its step has not', () => {
    createStep({
      schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
      compute: (v) => v.answered('equal', ({ expr, attempt }) => attempt.isEqual(expr)),
      prompt: () => null,
      grade: (ctx) => ctx.computed.equal,
      feedback: feedback({
        compute: (v) =>
          v
            // @ts-expect-error -- The step has a value `equal` already.
            .answered('equal', () => true),
        explain: [
          {
            name: 'unknown',
            // @ts-expect-error -- The step has no `other`.
            when: ({ other }) => other,
            say: () => null,
            // @ts-expect-error -- The step's data has no `variable`.
            examples: [{ expr: 'x', variable: 'x' }],
          },
        ],
      }),
    })
  })

  test('refuses a case that reads a value the feedback does not compute', () => {
    createStep({
      schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
      prompt: () => null,
      grade: () => true,
      feedback: feedback({
        explain: [
          {
            name: 'unknown',
            // @ts-expect-error -- The feedback computes no `other`.
            when: ({ other }) => other,
            say: () => null,
            examples: [],
          },
        ],
      }),
    })
  })

  test('refuses a guide on a value that always holds, or that it reads after the start', () => {
    createStep({
      schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
      prompt: () => null,
      grade: () => true,
      feedback: feedback({
        compute: (v) =>
          v.answered('reducible', ({ attempt }) => (attempt.hasSymbol() ? attempt : null)),
        guides: [
          {
            name: 'always',
            // @ts-expect-error -- `attempt` always holds.
            then: (g) => g.on('attempt'),
            examples: [],
          },
          {
            name: 'late',
            // @ts-expect-error -- `on` starts the chain.
            then: (g) => g.say(() => null).on('reducible'),
            examples: [],
          },
        ],
      }),
    })
  })

  test('refuses a guide on a value the feedback does not compute', () => {
    createStep({
      schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
      prompt: () => null,
      grade: () => true,
      feedback: feedback({
        guides: [
          {
            name: 'no-value',
            // @ts-expect-error -- The feedback computes no `missing`.
            then: (g) => g.on('missing'),
            examples: [],
          },
        ],
      }),
    })
    createStep({
      schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
      prompt: () => null,
      grade: () => true,
      feedback: feedback({
        compute: (v) => v.answered('reducible', ({ attempt }) => attempt),
        guides: [
          {
            name: 'no-value',
            // @ts-expect-error -- The feedback computes `reducible` only.
            then: (g) => g.on('missing'),
            examples: [],
          },
        ],
      }),
    })
  })
  /* eslint-enable @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call */
})
