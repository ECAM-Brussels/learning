import { describe, expect, test } from 'bun:test'

await import('./test.mocks')
const { conversation, listFeedbackTests } = await import('../../testing')
const { answers, asks, ends, shows } = await import('./turns')
const { createStep } = await import('./createStep')
const { feedback } = await import('./feedback')
const { converse } = await import('./conversation')
const { MultipleChoice } = await import('./MultipleChoice')

const Copy = createStep({
  schema: { data: { n: 'number' }, inputs: { copy: 'string' } },
  prompt: (ctx) => (
    <p>
      Recopie {ctx.data.n} {ctx.fields.copy}
    </p>
  ),
  grade: (ctx) => Number(ctx.inputs.copy) === ctx.data.n,
})

const Sum = createStep({
  schema: { data: { a: 'number', b: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <p>
      {ctx.data.a} + {ctx.data.b} = {ctx.fields.answer}
    </p>
  ),
  grade: (ctx) => Number(ctx.inputs.answer) === ctx.data.a + ctx.data.b,
  feedback: feedback({
    answer: ({ a, b }) => ({ answer: String(a + b) }),
    accept: [{ a: 2, b: 3, answer: '5.0' }],
    mistakes: [
      {
        name: 'product',
        when: ({ a, b, answer }) => Number(answer) === a * b,
        hint: 'As-tu bien additionné\u202f?',
        description: "J'ai multiplié",
        tip: 'Le signe + demande une somme.',
        examples: [{ a: 2, b: 3, answer: '6' }],
      },
      {
        name: 'difference',
        when: ({ a, b, answer }) => Number(answer) === a - b,
        description: "J'ai soustrait",
        examples: [{ a: 2, b: 3, answer: '-1' }],
      },
    ],
    guides: [
      {
        name: 'each-term',
        steps: (g) =>
          g
            .say(() => 'Recopie chaque terme.')
            .each(
              'term',
              ({ a, b }) => [a, b],
              (each) => each.ask(Copy, ({ term }) => ({ n: term })),
            )
            .say(() => 'Additionne-les maintenant.'),
        examples: [{ a: 2, b: 3, answer: '7' }],
      },
    ],
  }),
})

for (const [title, run] of listFeedbackTests(Sum)) test(title, run)

const Product = createStep({
  schema: { data: { a: 'number', b: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <p>
      {ctx.data.a} × {ctx.data.b} = {ctx.fields.answer}
    </p>
  ),
  grade: (ctx) => Number(ctx.inputs.answer) === ctx.data.a * ctx.data.b,
  feedback: feedback({
    guides: [
      {
        name: 'shown',
        steps: (g) => g.say(({ a, b }) => `C'était ${a * b}.`).moveOn(),
        examples: [{ a: 2, b: 3, answer: '5' }],
      },
    ],
  }),
})

for (const [title, run] of listFeedbackTests(Product)) test(title, run)

const Difference = createStep({
  schema: { data: { a: 'number', b: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <p>
      {ctx.data.a} − {ctx.data.b} = {ctx.fields.answer}
    </p>
  ),
  grade: (ctx) => Number(ctx.inputs.answer) === ctx.data.a - ctx.data.b,
  feedback: feedback({
    answer: ({ a, b }) => ({ answer: String(a - b) }),
    mistakes: [
      {
        name: 'sum',
        when: ({ a, b, answer }) => Number(answer) === a + b,
        description: "J'ai additionné",
        examples: [{ a: 3, b: 2, answer: '5' }],
      },
    ],
    scaffold: (g) => g.say(() => 'Le signe − demande une différence.'),
    guides: [
      {
        name: 'read-again',
        steps: (g) => g.say(() => 'Relis la question.'),
        examples: [{ a: 3, b: 2, answer: '7' }],
      },
    ],
  }),
})

for (const [title, run] of listFeedbackTests(Difference)) test(title, run)

// A mistake that reads what the step computes from the answer: tried on the right answer, it reads the right answer's.
// With the student's value instead, `3` for the double of 3, it would seem to give the right answer too, and be left out.
const Twice = createStep({
  schema: { data: { n: 'number' }, inputs: { attempt: 'string' } },
  compute: (v) => v.answered('value', ({ attempt }) => Number(attempt)),
  prompt: (ctx) => (
    <p>
      Le double de {ctx.data.n} est {ctx.fields.attempt}
    </p>
  ),
  grade: (ctx) => ctx.computed.value === 2 * ctx.data.n,
  feedback: feedback({
    answer: ({ n }) => ({ attempt: String(2 * n) }),
    mistakes: [
      {
        name: 'not-doubled',
        when: ({ n, value }) => value === n,
        hint: 'As-tu bien doublé\u202f?',
        description: "J'ai recopié le nombre",
        examples: [{ n: 3, attempt: '3' }],
      },
    ],
    guides: [
      {
        name: 'add',
        steps: (g) => g.say(() => 'Ajoute le nombre à lui-même.'),
        examples: [{ n: 3, attempt: '7' }],
      },
    ],
  }),
})

for (const [title, run] of listFeedbackTests(Twice)) test(title, run)

const Double = createStep({
  schema: { data: { a: 'number', b: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <p>
      2 × {ctx.data.a} = {ctx.fields.answer}
    </p>
  ),
  grade: (ctx) => Number(ctx.inputs.answer) === 2 * ctx.data.a,
  feedback: feedback({
    guides: [
      {
        name: 'both',
        steps: (g) =>
          g
            .choose([
              {
                steps: (b) =>
                  b
                    .when('half', ({ a }) => (a % 2 === 0 ? a / 2 : null))
                    .when('third', ({ a }) => (a % 3 === 0 ? a / 3 : null))
                    .say(({ half, third }) => `${half} et ${third}.`),
              },
              { steps: (b) => b.say(() => 'Ajoute-le à lui-même.') },
            ])
            .say(() => 'Recommence.'),
        examples: [{ a: 4, b: 0, answer: '9' }],
      },
    ],
  }),
})

for (const [title, run] of listFeedbackTests(Double)) test(title, run)

const Half = createStep({
  schema: { data: { n: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <p>
      La moitié de {ctx.data.n} est {ctx.fields.answer}
    </p>
  ),
  grade: (ctx) => Number(ctx.inputs.answer) * 2 === ctx.data.n,
  feedback: feedback({
    explain: [
      {
        name: 'divide',
        say: () => 'La moitié se calcule en divisant par 2.',
        examples: [{ n: 4, answer: '3' }],
      },
    ],
    correct: {
      when: ({ n }) => n % 4 === 0,
      say: ({ n }) => `Et sa moitié est encore paire\u00a0: ${n / 2}.`,
    },
  }),
})

for (const [title, run] of listFeedbackTests(Half)) test(title, run)

describe('a feedback written as its cases', () => {
  test(
    'an explanation without when after any wrong answer, then a word after the right one',
    conversation(
      () => <Half n={8} />,
      [
        answers(Half, '3'),
        shows('La moitié se calcule en divisant par 2.'),
        answers(Half, '4'),
        shows('Et sa moitié est encore paire\u00a0: 4.'),
        ends(),
      ],
    ),
  )

  test("says nothing after a right answer when correct's when doesn't hold", async () => {
    const student = converse(() => <Half id="half-of-six" n={6} />)
    await student.answer('3')
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(document.body.textContent).not.toContain('encore paire')
  })

  test(
    'a branch whose second value is missing: the next branch, then what follows',
    conversation(
      () => <Double a={4} b={0} />,
      [
        answers(Double, '9'),
        shows('Ajoute-le à lui-même.'),
        shows('Recommence.'),
        answers(Double, '8'),
        ends(),
      ],
    ),
  )

  test(
    'a correction to read, then what follows, without the question again',
    conversation(
      () => (
        <Product a={2} b={3}>
          <Copy n={4} />
        </Product>
      ),
      [answers(Product, '5'), shows("C'était 6."), answers(Copy, '4'), ends()],
    ),
  )

  test(
    'each term, then the question again',
    conversation(
      () => <Sum a={2} b={3} />,
      [
        answers(Sum, '7'),
        shows('Recopie chaque terme.'),
        answers(Copy, '2'),
        answers(Copy, '3'),
        shows('Additionne-les maintenant.'),
        answers(Sum, '5'),
        ends(),
      ],
    ),
  )

  test(
    'a hint, the same mistake again, the scaffold, then the final question',
    conversation(
      () => <Sum a={2} b={3} />,
      [
        answers(Sum, '6'),
        shows('As-tu bien additionné\u202f?'),
        answers(Sum, '6'),
        answers(Copy, '2'),
        answers(Copy, '3'),
        answers(Sum, '5'),
        asks(MultipleChoice, "D'où venait ta première réponse"),
        answers(MultipleChoice, "J'ai multiplié"),
        shows('Le signe + demande une somme.'),
        ends(),
      ],
    ),
  )

  test(
    "a mistake without steps of its own: the feedback's scaffold, not the first guide",
    conversation(
      () => <Difference a={3} b={2} />,
      [
        answers(Difference, '5'),
        shows('Le signe − demande une différence.'),
        answers(Difference, '1'),
        asks(MultipleChoice, "D'où venait ta première réponse"),
        answers(MultipleChoice, "J'ai additionné"),
        ends(),
      ],
    ),
  )

  test(
    'an answer no mistake gives: the first guide',
    conversation(
      () => <Difference a={3} b={2} />,
      [answers(Difference, '7'), shows('Relis la question.'), answers(Difference, '1'), ends()],
    ),
  )
})
