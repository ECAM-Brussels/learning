import { describe, expect, test } from 'bun:test'

await import('./test.mocks')
const { conversation, listFeedbackTests, listModuleFeedbackTests } = await import('../../testing')
const { answers, asks, asksHelp, ends, shows } = await import('./turns')
const { createStep } = await import('./createStep')
const { feedback, fragment, help } = await import('./feedback')
const { converse } = await import('./conversation')
const { MultipleChoice } = await import('./MultipleChoice')

describe('The examples of a step', () => {
  const named = { 7: 'Tu as additionné.' } as Record<string, string>
  const Times = createStep({
    name: 'Times',
    schema: { data: { a: 'number', b: 'number' }, inputs: { attempt: 'string' } },
    prompt: (ctx) => <p>{ctx.fields.attempt}</p>,
    grade: (ctx) => Number(ctx.inputs.attempt) === ctx.data.a * ctx.data.b,
    findMistake: (_, { attempt }) => named[attempt],
    wrongAnswers: ({ a, b }) => [
      {
        mistake: 'Tu as additionné.',
        answer: { attempt: String(a + b) },
        named: () => Promise.resolve(named[String(a + b)]),
      },
    ],
    examples: {
      accept: [{ a: 3, b: 4, attempt: '12' }],
      refuse: [{ a: 3, b: 4, attempt: '1' }],
      mistakes: [{ example: { a: 3, b: 4, attempt: '7' }, names: () => ['Tu as additionné.'] }],
    },
  })
  const listTests = (examples: NonNullable<(typeof Times.config)['examples']>) =>
    listModuleFeedbackTests({ Times: createStep({ ...Times.config, examples }) })

  test('each become a test, and so do the wrong answers it knows of their data', () => {
    expect(listModuleFeedbackTests({ Times }).map(([title]) => title)).toEqual([
      'Times accepts a: 3, b: 4, attempt: 12',
      'Times refuses a: 3, b: 4, attempt: 1',
      'Times names the mistake of a: 3, b: 4, attempt: 7',
      'Times names the wrong answers it knows for a: 3, b: 4',
    ])
  })
  for (const [title, run] of listModuleFeedbackTests({ Times })) test(title, run)

  const example = { a: 3, b: 4 }
  test.each([
    ['a wrong answer said right', { accept: [{ ...example, attempt: '1' }] }],
    ['a right answer said wrong', { refuse: [{ ...example, attempt: '12' }] }],
    [
      'a mistake the coach does not name',
      { mistakes: [{ example: { ...example, attempt: '1' }, names: () => ['Tu as additionné.'] }] },
    ],
    ['a wrong answer it knows but does not name', { accept: [{ a: 2, b: 3, attempt: '6' }] }],
  ])('fail for %s', async (_, examples) => {
    const ran = await Promise.allSettled(listTests(examples).map(([, run]) => run()))
    expect(ran.filter(({ status }) => status === 'rejected')).toHaveLength(1)
  })
})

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
    steps: (f) =>
      f.cases([
        {
          name: 'stuck',
          when: ({ previous, mistake }) => previous.mistake && mistake !== undefined,
          steps: (b) => b.use(eachTerm).goBack(),
          examples: [{ a: 2, b: 3, answer: '6', previous: 'product' }],
        },
        {
          name: 'product',
          when: ({ a, b, answer }) => Number(answer) === a * b,
          description: "J'ai multiplié",
          tip: 'Le signe + demande une somme.',
          steps: (b) => b.say(() => 'As-tu bien additionné\u202f?').mistake(),
          examples: [{ a: 2, b: 3, answer: '6' }],
        },
        {
          name: 'difference',
          when: ({ a, b, answer }) => Number(answer) === a - b,
          description: "J'ai soustrait",
          steps: (b) => b.say(() => 'Le signe + demande une somme.').mistake(),
          examples: [{ a: 2, b: 3, answer: '-1' }],
        },
        {
          name: 'each-term',
          steps: (b) => b.use(eachTerm).goBack(),
          examples: [{ a: 2, b: 3, answer: '7' }],
        },
      ]),
  }),
})

/** Each term copied, then the sum asked. */
const eachTerm = fragment<{ a: number; b: number }>((g) =>
  g
    .say(() => 'Recopie chaque terme.')
    .each(
      'term',
      ({ a, b }) => [a, b],
      (each) => each.ask(Copy, ({ term }) => ({ n: term })),
    )
    .say(() => 'Additionne-les maintenant.'),
)

for (const [title, run] of listFeedbackTests(Sum)) test(title, run)

/** Four times a number, whose help shares the steps of a sum, given its own values under their names there. */
const Quadruple = createStep({
  schema: { data: { n: 'number', a: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <p>
      4 × {ctx.data.n} = {ctx.fields.answer}
    </p>
  ),
  grade: (ctx) => Number(ctx.inputs.answer) === 4 * ctx.data.n,
  feedback: feedback({
    examples: [{ n: 3, a: 9, answer: '7' }],
    steps: (f) =>
      f
        .use(eachTerm, ({ n }) => ({ a: n, b: 3 * n }))
        .useWith(
          ({ n }) => ({ a: 3 * n }),
          (own) => own.say(({ a }) => `Le triple vaut ${a}.`),
        )
        .say(({ a }) => `La donnée a vaut toujours ${a}.`)
        .goBack(),
  }),
})
for (const [title, run] of listFeedbackTests(Quadruple)) test(title, run)

const Product = createStep({
  schema: { data: { a: 'number', b: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <p>
      {ctx.data.a} × {ctx.data.b} = {ctx.fields.answer}
    </p>
  ),
  grade: (ctx) => Number(ctx.inputs.answer) === ctx.data.a * ctx.data.b,
  feedback: feedback({
    examples: [{ a: 2, b: 3, answer: '5' }],
    steps: (f) => f.say(({ a, b }) => `C'était ${a * b}.`).moveOn(),
  }),
})

for (const [title, run] of listFeedbackTests(Product)) test(title, run)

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
    steps: (f) =>
      f.cases([
        {
          name: 'not-doubled',
          when: ({ n, value }) => value === n,
          description: "J'ai recopié le nombre",
          steps: (b) => b.say(() => 'As-tu bien doublé\u202f?').mistake(),
          examples: [{ n: 3, attempt: '3' }],
        },
        {
          name: 'add',
          steps: (b) => b.say(() => 'Ajoute le nombre à lui-même.').goBack(),
          examples: [{ n: 3, attempt: '7' }],
        },
      ]),
  }),
})

for (const [title, run] of listFeedbackTests(Twice)) test(title, run)

// A mistake that gives the right answer for these data is none: twice 0 is 0, so `0` comes from no mistake.
const Zero = createStep({
  schema: { data: { n: 'number' }, inputs: { attempt: 'string' } },
  prompt: (ctx) => (
    <p>
      Le double de {ctx.data.n} est {ctx.fields.attempt}
    </p>
  ),
  grade: (ctx) => Number(ctx.inputs.attempt) === 2 * ctx.data.n,
  feedback: feedback({
    answer: ({ n }) => ({ attempt: String(2 * n) }),
    steps: (f) =>
      f.cases([
        {
          name: 'not-doubled',
          when: ({ n, attempt }) => Number(attempt) === n || Number(attempt) === 0,
          description: "J'ai recopié le nombre",
          steps: (b) => b.mistake(),
        },
        {
          name: 'add',
          steps: (b) => b.say(() => 'Ajoute le nombre à lui-même.').goBack(),
          examples: [{ n: 0, attempt: '1' }],
        },
      ]),
  }),
})

for (const [title, run] of listFeedbackTests(Zero)) test(title, run)

const Double = createStep({
  schema: { data: { a: 'number', b: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <p>
      2 × {ctx.data.a} = {ctx.fields.answer}
    </p>
  ),
  grade: (ctx) => Number(ctx.inputs.answer) === 2 * ctx.data.a,
  feedback: feedback({
    examples: [{ a: 4, b: 0, answer: '9' }],
    steps: (f) =>
      f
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
        .say(() => 'Recommence.')
        .goBack(),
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
    steps: (f) =>
      f.cases([
        {
          name: 'wrong-again',
          when: ({ previous }) => previous.is('wrong'),
          steps: (b) => b.say(({ n }) => `Divise ${n} par 2.`).goBack(),
          examples: [{ n: 4, answer: '3', previous: 'wrong' }],
        },
        {
          name: 'wrong',
          steps: (b) => b.say(() => 'La moitié se calcule en divisant par 2.').goBack(),
          examples: [{ n: 4, answer: '3' }],
        },
      ]),
    correct: {
      when: ({ n }) => n % 4 === 0,
      steps: (f) =>
        f
          .say(({ n }) => `Et sa moitié est encore paire\u00a0: ${n / 2}.`)
          .show(({ n }) => <p data-solution>{`${n} = 2 × ${n / 2}`}</p>),
    },
  }),
})

for (const [title, run] of listFeedbackTests(Half)) test(title, run)

const Triple = createStep({
  schema: { data: { n: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <p>
      Le triple de {ctx.data.n} est {ctx.fields.answer}
    </p>
  ),
  grade: (ctx) => Number(ctx.inputs.answer) === 3 * ctx.data.n,
  feedback: feedback({
    examples: [{ n: 4, answer: '7' }],
    steps: (f) =>
      f
        .say(() => 'Commençons par le triple de 1.')
        .askSelf(() => ({ n: 1 }))
        .goBack(),
  }),
})

/** Six times a number, whose help goes down into its triple, which has a help of its own. */
const Sextuple = createStep({
  schema: { data: { n: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <p>
      6 × {ctx.data.n} = {ctx.fields.answer}
    </p>
  ),
  grade: (ctx) => Number(ctx.inputs.answer) === 6 * ctx.data.n,
  feedback: feedback({
    examples: [{ n: 4, answer: '7' }],
    steps: (f) =>
      f
        .ask(Triple, ({ n }) => ({ n }), 'triple')
        .choose([
          {
            when: ({ triple }) => triple.neededHelp,
            steps: (b) => b.say(({ triple }) => `Garde ce triple, ${triple.answer}.`),
          },
          { steps: (b) => b.say(() => 'Il reste à doubler.') },
        ])
        .goBack(),
  }),
})

describe('a feedback written as its branches', () => {
  test(
    'the same branch twice in a row: the one that reads previous, then a word after the right answer',
    conversation(
      () => <Half n={8} />,
      [
        answers(Half, '3'),
        shows('La moitié se calcule en divisant par 2.'),
        answers(Half, '3'),
        shows('Divise 8 par 2.'),
        answers(Half, '4'),
        shows('Et sa moitié est encore paire\u00a0: 4.'),
        ends(),
      ],
    ),
  )

  test("shows the solution of a right answer below the coach's bubble, not in it", async () => {
    const student = converse(() => <Half id="half-of-twelve" n={12} />)
    await student.answer('6')
    await new Promise((resolve) => setTimeout(resolve, 200))
    const solution = document.querySelector('[data-solution]')
    expect(solution?.textContent).toBe('12 = 2 × 6')
    expect(solution?.closest('.bg-slate-100') === null).toBe(true)
    expect(document.body.textContent.indexOf('encore paire')).toBeLessThan(
      document.body.textContent.indexOf('12 = 2 × 6'),
    )
  })

  test("says nothing after a right answer when correct's when doesn't hold", async () => {
    const student = converse(() => <Half id="half-of-six" n={6} />)
    await student.answer('3')
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(document.body.textContent).not.toContain('encore paire')
  })

  test(
    'a branch whose second value is missing: the next branch, then what follows it',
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
    'the question about other data first, then the question again',
    conversation(
      () => <Triple n={4} />,
      [
        answers(Triple, '7'),
        shows('Commençons par le triple de 1.'),
        answers(Triple, '3'),
        answers(Triple, '12'),
        ends(),
      ],
    ),
  )

  test(
    'an exercise asked and answered at once, then asked again: help is needed only when a wrong answer came first',
    conversation(
      () => <Sextuple n={4} />,
      [
        answers(Sextuple, '7'),
        answers(Triple, '12'),
        shows('Il reste à doubler.'),
        answers(Sextuple, '8'),
        answers(Triple, '7'),
        answers(Triple, '3'),
        answers(Triple, '12'),
        shows('Garde ce triple, 12.'),
        answers(Sextuple, '24'),
        ends(),
      ],
    ),
  )

  test(
    'the steps shared with another exercise, about its own values, which what follows still reads',
    conversation(
      () => <Quadruple n={3} a={5} />,
      [
        answers(Quadruple, '7'),
        shows('Recopie chaque terme.'),
        answers(Copy, '3'),
        answers(Copy, '9'),
        shows('Le triple vaut 9.'),
        shows('La donnée a vaut toujours 5.'),
        answers(Quadruple, '12'),
        ends(),
      ],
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
    'a hint, the same mistake again, the steps for a student stuck, then the final question once',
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
    'a hint, then the right answer: which mistake the answer came from',
    conversation(
      () => <Sum a={2} b={3} />,
      [
        answers(Sum, '-1'),
        shows('Le signe + demande une somme.'),
        answers(Sum, '5'),
        asks(MultipleChoice, "D'où venait ta première réponse"),
        answers(MultipleChoice, "J'ai soustrait"),
        ends(),
      ],
    ),
  )
})

/** A sum that brings the next question itself, `next` in a `.step` file. */
const SumThenCopy = createStep({
  schema: { data: { a: 'number', b: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <p>
      {ctx.data.a} + {ctx.data.b} = {ctx.fields.answer}
    </p>
  ),
  grade: (ctx) => Number(ctx.inputs.answer) === ctx.data.a + ctx.data.b,
  feedback: feedback({
    answer: ({ a, b }) => ({ answer: String(a + b) }),
    steps: (f) =>
      f.cases([
        {
          name: 'difference',
          when: ({ a, b, answer }) => Number(answer) === a - b,
          description: "J'ai soustrait",
          steps: (b) => b.say(() => 'Le signe + demande une somme.').mistake(),
          examples: [{ a: 2, b: 3, answer: '-1' }],
        },
        {
          name: 'other',
          steps: (b) => b.say(() => 'Recompte.').goBack(),
          examples: [{ a: 2, b: 3, answer: '7' }],
        },
      ]),
  }),
  children: () => <Copy n={9} />,
})

/** An exercise whose feedback asks `SumThenCopy`, and says itself what comes next. */
const AsksSum = createStep({
  schema: { data: {}, inputs: { answer: 'string' } },
  prompt: (ctx) => <p>Combien font 2 + 3, puis le double ? {ctx.fields.answer}</p>,
  grade: (ctx) => ctx.inputs.answer === '10',
  feedback: feedback({
    examples: [{ answer: '5' }],
    steps: (f) =>
      f
        .ask(SumThenCopy, () => ({ a: 2, b: 3 }))
        .say(() => 'Double-la.')
        .goBack(),
  }),
})

// `<A><B /></A>`: whatever happens in A, its student reaches B once A is right or its feedback moves on.
describe('the exercise that follows another', () => {
  const sumThenCopy = () => (
    <Sum a={2} b={3}>
      <Copy n={4} />
    </Sum>
  )
  const origin = "D'où venait ta première réponse"

  test(
    'comes right after a right answer',
    conversation(sumThenCopy, [answers(Sum, '5'), answers(Copy, '4'), ends()]),
  )

  test(
    'comes after a mistake, once the answer is right and the mistake recognised',
    conversation(sumThenCopy, [
      answers(Sum, '-1'),
      shows('Le signe + demande une somme.'),
      answers(Sum, '5'),
      asks(MultipleChoice, origin),
      answers(MultipleChoice, "J'ai soustrait"),
      answers(Copy, '4'),
      ends(),
    ]),
  )

  test(
    'comes after a mistake, even when the student names another one',
    conversation(sumThenCopy, [
      answers(Sum, '-1'),
      answers(Sum, '5'),
      answers(MultipleChoice, "J'ai multiplié"),
      shows("Non, c'était plutôt"),
      answers(Copy, '4'),
      ends(),
    ]),
  )

  test(
    'comes once after two different mistakes in a row',
    conversation(sumThenCopy, [
      answers(Sum, '-1'),
      answers(Sum, '6'),
      answers(Copy, '2'),
      answers(Copy, '3'),
      answers(Sum, '5'),
      answers(MultipleChoice, "J'ai soustrait"),
      answers(Copy, '4'),
      ends(),
    ]),
  )

  test(
    'comes after an answer whose feedback goes back to the question',
    conversation(
      () => (
        <Triple n={4}>
          <Copy n={4} />
        </Triple>
      ),
      [
        answers(Triple, '7'),
        answers(Triple, '3'),
        answers(Triple, '12'),
        answers(Copy, '4'),
        ends(),
      ],
    ),
  )

  test(
    'has mistakes of its own to recognise, after those of the first, then what follows it',
    conversation(
      () => (
        <Sum a={2} b={3}>
          <Sum a={4} b={5}>
            <Copy n={4} />
          </Sum>
        </Sum>
      ),
      [
        answers(Sum, '-1'),
        answers(Sum, '5'),
        answers(MultipleChoice, "J'ai soustrait"),
        answers(Sum, '20'),
        shows('As-tu bien additionné\u202f?'),
        answers(Sum, '9'),
        asks(MultipleChoice, origin),
        answers(MultipleChoice, "J'ai multiplié"),
        answers(Copy, '4'),
        ends(),
      ],
    ),
  )

  test(
    'has mistakes of its own to recognise, after a correction of the first that is only read',
    conversation(
      () => (
        <Product a={2} b={3}>
          <Sum a={4} b={5} />
        </Product>
      ),
      [
        answers(Product, '5'),
        answers(Sum, '20'),
        answers(Sum, '9'),
        asks(MultipleChoice, origin),
        answers(MultipleChoice, "J'ai multiplié"),
        ends(),
      ],
    ),
  )

  test(
    'comes after a mistake made once the question is asked again, which the student recognises too',
    conversation(sumThenCopy, [
      answers(Sum, '7'),
      answers(Copy, '2'),
      answers(Copy, '3'),
      answers(Sum, '6'),
      answers(Sum, '5'),
      asks(MultipleChoice, origin),
      answers(MultipleChoice, "J'ai multiplié"),
      answers(Copy, '4'),
      ends(),
    ]),
  )

  test(
    'comes after a mistake when the exercise itself gives it, rather than the page',
    conversation(
      () => <SumThenCopy a={2} b={3} />,
      [
        answers(SumThenCopy, '-1'),
        answers(SumThenCopy, '5'),
        answers(MultipleChoice, "J'ai soustrait"),
        answers(Copy, '9'),
        ends(),
      ],
    ),
  )

  test(
    'stays out when another exercise asks the first, and says itself what comes next',
    conversation(
      () => <AsksSum />,
      [
        answers(AsksSum, '5'),
        answers(SumThenCopy, '-1'),
        answers(SumThenCopy, '5'),
        shows('Double-la.'),
        answers(AsksSum, '10'),
        ends(),
      ],
    ),
  )
})

/** A sum whose help, before any answer, recalls the sign, and has a large term copied first. */
const HelpedSum = createStep({
  name: 'HelpedSum',
  schema: { data: { a: 'number', b: 'number' }, inputs: { answer: 'string' } },
  compute: (v) => v.asked('largest', ({ a, b }) => Math.max(a, b)),
  prompt: (ctx) => (
    <p>
      Calcule {ctx.data.a} + {ctx.data.b} {ctx.fields.answer}
    </p>
  ),
  help: help((h) =>
    h
      .say(() => 'Le signe + demande une somme.')
      .choose([
        {
          when: ({ largest }) => largest > 10,
          steps: (b) => b.ask(Copy, ({ largest }) => ({ n: largest })),
        },
      ])
      .say(() => 'Additionne maintenant.'),
  ),
  grade: (ctx) => Number(ctx.inputs.answer) === ctx.data.a + ctx.data.b,
  feedback: feedback({
    accept: [
      { a: 2, b: 3, answer: '5' },
      { a: 2, b: 30, answer: '32' },
    ],
    steps: (f) => f.say(() => 'Recompte.').goBack(),
  }),
})

describe('a help written as its steps', () => {
  test(
    'shows what the coach says, and leaves the question to answer',
    conversation(
      () => <HelpedSum a={2} b={3} />,
      [
        asksHelp(HelpedSum),
        shows('Le signe + demande une somme.'),
        shows('Additionne maintenant.'),
        asks(HelpedSum),
        answers(HelpedSum, '5'),
        ends(),
      ],
    ),
  )

  test(
    'asks a step that the data call for, then goes on',
    conversation(
      () => <HelpedSum a={2} b={30} />,
      [
        asksHelp(HelpedSum),
        asks(Copy, 'Recopie 30'),
        answers(Copy, '30'),
        shows('Additionne maintenant.'),
        answers(HelpedSum, '32'),
        ends(),
      ],
    ),
  )

  const tests = listModuleFeedbackTests({ HelpedSum })
  test('is opened by the tests for each data of the examples', () => {
    const titles = tests.map(([title]) => title)
    expect(titles).toContain('HelpedSum: its help for a: 2, b: 3')
    expect(titles).toContain('HelpedSum: its help for a: 2, b: 30')
  })
  for (const [title, run] of tests) test(title, run)

  test('fails its tests when it shows nothing', async () => {
    const Silent = createStep({
      ...HelpedSum.config,
      name: 'Silent',
      help: help((h) =>
        h.choose([{ when: ({ a }) => a > 100, steps: (b) => b.say(() => 'Grand') }]),
      ),
    })
    const [, run] = listModuleFeedbackTests({ Silent }).find(([title]) => title.includes('help'))!
    await expect(run()).rejects.toThrow('Its help shows nothing')
  })
})
