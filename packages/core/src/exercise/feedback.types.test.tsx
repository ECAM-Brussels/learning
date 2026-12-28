import { describe, expect, expectTypeOf, test } from 'bun:test'
import type { Expression } from '../expr'
import { tex } from '../tex'
import { createStep } from './createStep'
import { feedback, fragment } from './feedback'
import { schemas } from './schemas'

const Inner = createStep({
  schema: { data: { expr: schemas.expr }, inputs: { factor: 'expr' } },
  prompt: () => null,
  grade: () => true,
})

/** A step whose answer comes with a value that may be missing. */
const Valued = createStep({
  schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
  compute: (v) =>
    v.answered('half', ({ attempt }) =>
      attempt.unknowns().length === 0 ? attempt.divide(2) : null,
    ),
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
            steps: (g) =>
              g
                .when('reducible')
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
            steps: (g) =>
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
    expect(() => {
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
    }).not.toThrow()
  })

  test('refuses a case that reads a value the feedback does not compute', () => {
    expect(() => {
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
    }).not.toThrow()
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
            steps: (g) => g.when('attempt'),
            examples: [],
          },
          {
            name: 'late',
            // @ts-expect-error -- `on` starts the chain.
            steps: (g) => g.say(() => null).when('reducible'),
            examples: [],
          },
          {
            name: 'both',
            steps: (g) =>
              g
                .when('reducible')
                .when('degree', ({ reducible }) => {
                  expectTypeOf(reducible).toEqualTypeOf<Expression<'output'>>()
                  return reducible.hasSymbol() ? 2 : null
                })
                .say(({ degree }) => {
                  expectTypeOf(degree).toEqualTypeOf<number>()
                  return null
                }),
            examples: [],
          },
        ],
      }),
    })
  })

  test('refuses a guide on a value the feedback does not compute', () => {
    expect(() => {
      createStep({
        schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
        prompt: () => null,
        grade: () => true,
        feedback: feedback({
          guides: [
            {
              name: 'no-value',
              // @ts-expect-error -- The feedback computes no `missing`.
              steps: (g) => g.when('missing'),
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
              steps: (g) => g.when('missing'),
              examples: [],
            },
          ],
        }),
      })
    }).not.toThrow()
  })
  test('reads a mistake on the data, the values asked and the inputs, which the right answer has too', () => {
    createStep({
      schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
      compute: (v) =>
        v
          .asked('derivative', ({ expr }) => expr.diff('x'))
          .answered('equal', ({ expr, attempt }) => attempt.isEqual(expr)),
      prompt: () => null,
      grade: (ctx) => ctx.computed.equal,
      feedback: feedback({
        answer: ({ derivative }) => ({ attempt: derivative }),
        mistakes: [
          {
            name: 'derivative',
            when: ({ attempt, derivative }) => attempt.isEqual(derivative),
            description: "J'ai dérivé",
            tip: ({ equal }) => {
              expectTypeOf(equal).toEqualTypeOf<boolean>()
              return null
            },
            examples: [{ expr: 'x^2', attempt: '2x' }],
          },
          {
            name: 'reads-the-grade',
            // Computed from the answer: the right answer, on which the mistake is also tried, has its own.
            when: ({ equal }) => {
              expectTypeOf(equal).toEqualTypeOf<boolean>()
              return !equal
            },
            tell: 'Non.',
            examples: [],
          },
          // @ts-expect-error -- A told mistake isn't offered by the final question.
          {
            name: 'told-and-offered',
            when: () => true,
            tell: 'Non.',
            description: 'Je ne sais pas',
            examples: [],
          },
        ],
      }),
    })
  })

  test('refuses mistakes without the right answer, which they must not give', () => {
    expect(() => {
      createStep({
        schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
        prompt: () => null,
        grade: () => true,
        // @ts-expect-error -- `answer` is missing.
        feedback: feedback({
          mistakes: [
            { name: 'any', when: () => true, description: 'Je ne sais pas', examples: [] },
          ],
        }),
      })
    }).not.toThrow()
  })

  test('shares a chain with any step whose scope holds what it reads, and no other', () => {
    expect(() => {
      const onExpr = fragment<{ expr: Expression<'output'> }>((g) =>
        g
          .show(({ expr }) => tex`${expr}`)
          .choose([
            { name: 'one', when: ({ expr }) => expr.hasSymbol(), steps: (b) => b.say(() => null) },
            { name: 'other', steps: (b) => b },
          ]),
      )
      const onCount = fragment<{ count: number }>((g) => g.say(({ count }) => count))
      createStep({
        schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
        prompt: () => null,
        grade: () => true,
        feedback: feedback({
          guides: [
            { name: 'shared', steps: (g) => g.use(onExpr), examples: [] },
            // @ts-expect-error -- The step has no `count`.
            { name: 'foreign', steps: (g) => g.use(onCount), examples: [] },
          ],
        }),
      })
    }).not.toThrow()
  })

  test('runs a chain for each item, which it reads by name, for that item only', () => {
    createStep({
      schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
      prompt: () => null,
      grade: () => true,
      feedback: feedback({
        guides: [
          {
            name: 'each',
            steps: (g) =>
              g
                .each(
                  'term',
                  ({ expr }) => expr.terms(),
                  (b) =>
                    b
                      .say(({ term }) => {
                        expectTypeOf(term).toEqualTypeOf<Expression<'output'>>()
                        return null
                      })
                      .ask(Inner, ({ term }) => ({ expr: term }), 'inner'),
                )
                // @ts-expect-error -- `inner` was named for one item only.
                .say(({ inner }) => inner),
            examples: [],
          },
          {
            name: 'taken',
            steps: (g) =>
              g.each(
                // @ts-expect-error -- `expr` is a data field already.
                'expr',
                () => [1],
                (b) => b,
              ),
            examples: [],
          },
        ],
      }),
    })
  })

  test('names a value read from a step asked, when it holds, narrowed', () => {
    createStep({
      schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
      prompt: () => null,
      grade: () => true,
      feedback: feedback({
        guides: [
          {
            name: 'found',
            steps: (g) =>
              g
                .ask(Valued, ({ expr }) => ({ expr }), 'valued')
                .choose([
                  {
                    name: 'half',
                    steps: (b) =>
                      b
                        .when('half', ({ valued }) => valued.half)
                        .say(({ half, valued }) => {
                          expectTypeOf(half).toEqualTypeOf<Expression<'output'>>()
                          expectTypeOf(valued.attempt).toEqualTypeOf<Expression<'output'>>()
                          return null
                        }),
                  },
                  {
                    name: 'taken',
                    // @ts-expect-error -- `expr` is a data field already.
                    steps: (b) => b.when('expr', ({ valued }) => valued.half),
                  },
                  {
                    name: 'promise',
                    // @ts-expect-error -- a value that waits can't decide a branch.
                    steps: (b) => b.when('later', async () => 1),
                  },
                ]),
            examples: [],
          },
        ],
      }),
    })
  })

  test('moves on only at the end of a chain', () => {
    expect(() => {
      createStep({
        schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
        prompt: () => null,
        grade: () => true,
        feedback: feedback({
          guides: [
            {
              name: 'then-more',
              // @ts-expect-error -- nothing follows `moveOn`.
              steps: (g) => g.moveOn().say(() => null),
              examples: [],
            },
            {
              name: 'in-each',
              steps: (g) =>
                g.each(
                  'term',
                  ({ expr }) => [expr],
                  // @ts-expect-error -- moving on would leave the other items unasked.
                  (b) => b.moveOn(),
                ),
              examples: [],
            },
            { name: 'shown', steps: (g) => g.say(() => null).moveOn(), examples: [] },
          ],
        }),
      })
    }).not.toThrow()
  })

  /* eslint-enable @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call */
})
