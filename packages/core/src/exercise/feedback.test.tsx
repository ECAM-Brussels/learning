import { describe } from 'bun:test'

await import('./test.mocks')
const { testConversation, testFeedback } = await import('../../testing')
const { answers, asks, ends, shows } = await import('./turns')
const { createStep } = await import('./createStep')
const { feedback } = await import('./feedback')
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
    correctExamples: [{ a: 2, b: 3, answer: '5.0' }],
    mistakes: [
      {
        name: 'product',
        when: ({ a, b, answer }) => Number(answer) === a * b,
        hint: 'As-tu bien additionné\u202f?',
        choice: "J'ai multiplié",
        tip: 'Le signe + demande une somme.',
        examples: [{ a: 2, b: 3, answer: '6' }],
      },
      {
        name: 'difference',
        when: ({ a, b, answer }) => Number(answer) === a - b,
        choice: "J'ai soustrait",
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

testFeedback(Sum)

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

testFeedback(Product)

describe('a feedback written as its cases', () => {
  testConversation(
    'a correction to read, then what follows, without the question again',
    () => (
      <Product a={2} b={3}>
        <Copy n={4} />
      </Product>
    ),
    [answers(Product, '5'), shows("C'était 6."), answers(Copy, '4'), ends()],
  )

  testConversation('each term, then the question again', () => <Sum a={2} b={3} />, [
    answers(Sum, '7'),
    shows('Recopie chaque terme.'),
    answers(Copy, '2'),
    answers(Copy, '3'),
    shows('Additionne-les maintenant.'),
    answers(Sum, '5'),
    ends(),
  ])

  testConversation(
    'a hint, the same mistake again, the scaffold, then the final question',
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
  )
})
