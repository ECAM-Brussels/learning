import { describe, expect, expectTypeOf, test } from 'bun:test'
import type { Expression } from '../expr'

// `createStep` reaches the server's functions, which the mocks replace: imported after them,
// so that this file passes whichever file Bun runs first.
await import('./test.mocks')
const { tex } = await import('../expr/tex')
const { createStep } = await import('./createStep')
const { feedback, fragment } = await import('./feedback')
const { schemas } = await import('./schemas')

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
  test('types its branches from the step it is placed in', () => {
    createStep({
      schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
      compute: (v) => v.answered('equal', ({ expr, attempt }) => attempt.isEqual(expr)),
      prompt: () => null,
      grade: (ctx) => ctx.computed.equal,
      feedback: feedback({
        compute: (v) => v.answered('reducible', ({ attempt, equal }) => (equal ? attempt : null)),
        steps: (f) =>
          f
            .choose([
              {
                when: ({ equal }) => !equal,
                steps: (b) =>
                  b.say(({ expr, attempt }) => {
                    expectTypeOf(expr).toEqualTypeOf<Expression<'output'>>()
                    expectTypeOf(attempt).toEqualTypeOf<Expression<'output'>>()
                    return null
                  }),
              },
            ])
            .cases([
              {
                name: 'reducible',
                steps: (b) =>
                  b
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
                    .askSelf(({ inner }) => ({ expr: inner.factor }))
                    .goBack(),
                examples: [{ expr: 'x^3 - x', attempt: 'x(x^2 - 1)' }],
              },
              {
                name: 'anything',
                steps: (b) =>
                  b
                    .say(({ reducible, previous, mistake }) => {
                      expectTypeOf(reducible).toEqualTypeOf<Expression<'output'> | null>()
                      expectTypeOf(previous.is).toEqualTypeOf<(name: string) => boolean>()
                      expectTypeOf(mistake?.name).toEqualTypeOf<string | undefined>()
                      return null
                    })
                    .goBack(),
                examples: [{ expr: 'x^2', attempt: 'x', previous: 'reducible' }],
              },
            ]),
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
          steps: (f) =>
            f.cases([
              {
                name: 'unknown',
                // @ts-expect-error -- The step has no `other`.
                when: ({ other }) => other,
                steps: (b) => b.goBack(),
                // @ts-expect-error -- The step's data has no `variable`.
                examples: [{ expr: 'x', variable: 'x' }],
              },
              { steps: (b) => b.goBack() },
            ]),
        }),
      })
    }).not.toThrow()
  })

  test('refuses a branch on a value that always holds, or that it reads after the start', () => {
    createStep({
      schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
      prompt: () => null,
      grade: () => true,
      feedback: feedback({
        compute: (v) =>
          v.answered('reducible', ({ attempt }) => (attempt.hasSymbol() ? attempt : null)),
        steps: (f) =>
          f.cases([
            {
              name: 'always',
              // @ts-expect-error -- `attempt` always holds.
              steps: (b) => b.when('attempt').goBack(),
            },
            {
              name: 'late',
              steps: (b) =>
                b
                  .say(() => null)
                  // @ts-expect-error -- `when` starts the chain.
                  .when('reducible')
                  // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access -- the refused `when` leaves no type to read.
                  .goBack(),
            },
            {
              name: 'missing',
              // @ts-expect-error -- The feedback computes no `missing`.
              steps: (b) => b.when('missing').goBack(),
            },
            {
              name: 'both',
              steps: (b) =>
                b
                  .when('reducible')
                  .when('degree', ({ reducible }) => {
                    expectTypeOf(reducible).toEqualTypeOf<Expression<'output'>>()
                    return reducible.hasSymbol() ? 2 : null
                  })
                  .say(({ degree }) => {
                    expectTypeOf(degree).toEqualTypeOf<number>()
                    return null
                  })
                  .goBack(),
            },
            { steps: (b) => b.goBack() },
          ]),
      }),
    })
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
        steps: (f) =>
          f.cases([
            {
              name: 'derivative',
              when: ({ attempt, derivative }) => attempt.isEqual(derivative),
              description: "J'ai dérivé",
              tip: ({ equal }) => {
                expectTypeOf(equal).toEqualTypeOf<boolean>()
                return null
              },
              steps: (b) => b.mistake(),
              examples: [{ expr: 'x^2', attempt: '2x' }],
            },
            { steps: (b) => b.goBack() },
          ]),
      }),
    })
  })

  test('refuses a mistake without description, and a description on another branch', () => {
    expect(() => {
      createStep({
        schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
        prompt: () => null,
        grade: () => true,
        feedback: feedback({
          answer: ({ expr }) => ({ attempt: expr }),
          steps: (f) =>
            // @ts-expect-error -- A mistake says what the student did, which the final question offers.
            f.cases([
              { name: 'undescribed', when: () => true, steps: (b) => b.mistake() },
              { steps: (b) => b.goBack() },
            ]),
        }),
      })
      createStep({
        schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
        prompt: () => null,
        grade: () => true,
        feedback: feedback({
          steps: (f) =>
            // @ts-expect-error -- A description is a mistake's, whose chain closes with `mistake`.
            f.cases([
              { name: 'described', when: () => true, description: 'Non', steps: (b) => b.goBack() },
              { steps: (b) => b.goBack() },
            ]),
        }),
      })
    }).not.toThrow()
  })

  test('refuses mistakes without the right answer, which they must not give', () => {
    expect(() => {
      createStep({
        schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
        prompt: () => null,
        grade: () => true,
        // @ts-expect-error -- The final question offers mistakes, which need the right answer.
        feedback: feedback({
          question: () => null,
          steps: (f) => f.goBack(),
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
          steps: (f) =>
            f
              .use(onExpr)
              // @ts-expect-error -- The step has no `count`.
              .use(onCount)
              .use(onCount, () => ({ count: 2 }))
              // @ts-expect-error -- `count` is a number.
              .use(onCount, () => ({ count: 'two' }))
              .useWith(
                ({ expr }) => ({ part: expr }),
                (g) =>
                  g
                    .say(({ part }) => part.latex())
                    // @ts-expect-error -- It reads what it is given only.
                    .say(({ expr }) => expr),
              )
              .goBack(),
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
        steps: (f) =>
          f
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
            .each(
              // @ts-expect-error -- `expr` is a data field already.
              'expr',
              () => [1],
              (b) => b,
            )
            // @ts-expect-error -- `inner` was named for one item only.
            .say(({ inner }) => inner)
            .goBack(),
      }),
    })
  })

  test('names a value read from a step asked, when it holds, narrowed', () => {
    createStep({
      schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
      prompt: () => null,
      grade: () => true,
      feedback: feedback({
        steps: (f) =>
          f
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
            ])
            .goBack(),
      }),
    })
  })

  test('closes every path, once, and never in an item of a list', () => {
    expect(() => {
      createStep({
        schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
        prompt: () => null,
        grade: () => true,
        feedback: feedback({
          // @ts-expect-error -- The chain says nothing of where the student goes next.
          steps: (f) => f.say(() => null),
        }),
      })
      createStep({
        schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
        prompt: () => null,
        grade: () => true,
        feedback: feedback({
          steps: (f) =>
            f
              .each(
                'term',
                ({ expr }) => [expr],
                // @ts-expect-error -- closing would leave the other items unasked.
                (b) => b.moveOn(),
              )
              .moveOn()
              // @ts-expect-error -- nothing follows a closing command.
              .say(() => null),
        }),
      })
      createStep({
        schema: { data: { expr: schemas.expr }, inputs: { attempt: 'expr' } },
        prompt: () => null,
        grade: () => true,
        feedback: feedback({
          steps: (f) =>
            // @ts-expect-error -- The last of the cases holds whatever the answer: it has no condition.
            f.cases([
              { name: 'shown', when: () => true, steps: (b) => b.moveOn() },
              { name: 'last', when: () => true, steps: (b) => b.goBack() },
            ]),
        }),
      })
    }).not.toThrow()
  })

  /* eslint-enable @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call */
})
