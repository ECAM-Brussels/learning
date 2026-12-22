import { render, screen, waitFor } from '@solidjs/testing-library'
import { describe, expect, test } from 'bun:test'
import * as v from 'valibot'

await import('./test.mocks')

if (!('IntersectionObserver' in globalThis))
  Object.assign(globalThis, {
    IntersectionObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return []
      }
    },
  })

const { createQuestionBank, defineQuestion } = await import('./bank')
const { createStep } = await import('./createStep')
const { createRandom } = await import('../random')
const { server$ } = await import('./hidden')

const Sum = createStep({
  schema: { data: { a: 'number', b: 'number' }, inputs: { answer: 'string' } } as const,
  grade: ({ data, inputs }) => Number(inputs.answer) === data.a + data.b,
  prompt: (p) => (
    <p data-testid="sum">
      {p.data.a} + {p.data.b} = ?{p.fields.answer}
    </p>
  ),
})

const Product = createStep({
  schema: { data: { x: 'number', y: 'number' }, inputs: { answer: 'string' } } as const,
  grade: ({ data, inputs }) => Number(inputs.answer) === data.x * data.y,
  prompt: (p) => (
    <p data-testid="product">
      {p.data.x} × {p.data.y} = ?{p.fields.answer}
    </p>
  ),
})

const small = defineQuestion('small', {
  skill: 'algebra/factoring/common-factor',
  step: Sum,
  generate: (random) => ({ n: random.int(1, 10) }),
  render: ({ n }) => ({ a: n, b: 1 }),
})

const big = defineQuestion('big', {
  skill: 'algebra/factoring/perfect-square',
  step: Sum,
  generate: (random) => ({ n: random.int(100, 1000) }),
  render: ({ n }) => ({ a: n, b: n }),
})

const product = defineQuestion('product', {
  skill: 'algebra/expanding',
  step: Product,
  generate: (random) => ({ n: random.int(2, 10) }),
  render: ({ n }) => ({ x: n, y: 3 }),
})

const bank = createQuestionBank(small, big, product)

describe('createRandom', () => {
  test('the same seed gives the same sequence', () => {
    const draw = (seed: string) => {
      const random = createRandom(seed)
      return Array.from({ length: 5 }, () => random.int(0, 1000))
    }
    expect(draw('a')).toEqual(draw('a'))
    expect(draw('a')).not.toEqual(draw('b'))
  })

  test('different integer seeds give different sequences', () => {
    const first = (seed: number) => createRandom(seed).int(0, 2 ** 30)
    expect(new Set([0, 1, 2, 3, 4].map(first)).size).toBe(5)
  })

  test('int excludes its upper bound', () => {
    const random = createRandom(1)
    const values = new Set(Array.from({ length: 1000 }, () => random.int(2, 5)))
    expect([...values].sort()).toEqual([2, 3, 4])
  })

  test('shuffle returns a permutation', () => {
    const shuffled = createRandom('x').shuffle([1, 2, 3, 4, 5])
    expect(shuffled.toSorted()).toEqual([1, 2, 3, 4, 5])
  })
})

describe('createQuestionBank', () => {
  test('generate is reproducible from a seed', () => {
    expect(bank.generate({}, 42)).toEqual(bank.generate({}, 42))
  })

  test('generate only draws from the requested skill, its subgraph included, or questions', () => {
    const drawn = (filter: Parameters<typeof bank.generate>[0]) =>
      [...new Set(Array.from({ length: 50 }, (_, seed) => bank.generate(filter, seed).kind))].sort()
    expect(drawn({})).toEqual(['big', 'product', 'small'])
    expect(drawn({ skill: 'algebra/factoring' })).toEqual(['big', 'small'])
    expect(drawn({ skill: 'algebra/factoring/perfect-square' })).toEqual(['big'])
    expect(drawn({ questions: ['small', 'product'] })).toEqual(['product', 'small'])
    expect(drawn({ questions: ['small', 'product'], skill: 'algebra/factoring' })).toEqual([
      'small',
    ])
  })

  test('listSkills lists the skills its questions can practise', () => {
    expect(bank.listSkills()).toEqual([
      'algebra/expanding',
      'algebra/factoring/common-factor',
      'algebra/factoring/perfect-square',
    ])
    expect(bank.listSkills({ skill: 'algebra/factoring/perfect-square' })).toEqual([
      'algebra/factoring/perfect-square',
    ])
    expect(bank.listSkills({ questions: ['product'] })).toEqual(['algebra/expanding'])
  })

  test('a skill no question practises is reported', () => {
    expect(() => bank.generate({ skill: 'algebra/polynomial-roots' })).toThrow(
      'No question of this bank matches {"skill":"algebra/polynomial-roots"}',
    )
  })

  test('skills and questions are typed', () => {
    // @ts-expect-error: the graph has no such skill
    expect(() => bank.generate({ skill: 'algebra/typo' })).toThrow()
    // @ts-expect-error: the bank has no such question
    expect(() => bank.generate({ questions: ['typo'] })).toThrow()
  })

  test('render turns parameters into the data of the step', () => {
    expect(bank.render({ kind: 'big', params: { n: 7 } })).toEqual({ a: 7, b: 7 })
  })

  test('Practice renders questions of the requested skill', async () => {
    render(() => <bank.Practice id="practice-easy" skill="algebra/factoring/common-factor" />)
    await waitFor(() => expect(screen.getByTestId('sum')).toHaveTextContent(/^\d \+ 1 = \?/))
  })

  test('a question can be answered with its own step', async () => {
    render(() => <bank.Practice id="practice-product" questions={['product']} />)
    await waitFor(() => expect(screen.getByTestId('product')).toHaveTextContent(/^\d+ × 3 = \?/))
  })

  test('Practice restores a saved question with its own step', async () => {
    localStorage.setItem(
      '/:practice-saved-step:0',
      JSON.stringify([
        { data: { kind: 'product', params: { n: 4 } }, state: {}, submitted: false },
      ]),
    )
    render(() => <bank.Practice id="practice-saved-step" skill="algebra/factoring/common-factor" />)
    await waitFor(() => expect(screen.getByTestId('product')).toHaveTextContent('4 × 3 = ?'))
  })

  test('Practice restores a saved question instead of generating a new one', async () => {
    localStorage.setItem(
      '/:practice-saved:0',
      JSON.stringify([
        {
          data: { kind: 'big', params: { n: 500 } },
          state: { answer: '1000' },
          submitted: true,
          correct: true,
        },
      ]),
    )
    render(() => <bank.Practice id="practice-saved" skill="algebra/factoring/common-factor" />)
    await waitFor(() => expect(screen.getAllByTestId('sum')[0]).toHaveTextContent('500 + 500 = ?'))
  })
})

describe('defineQuestion', () => {
  const either = defineQuestion('either', {
    step: Sum,
    generate: (random) => ({ square: random.int(0, 2), n: random.int(1, 10) }),
    skill: (data) =>
      data.square ? 'algebra/factoring/perfect-square' : 'algebra/factoring/common-factor',
    render: ({ n }) => ({ a: n, b: n }),
  })

  test('the skill may depend on the parameters, and restricts what is drawn', () => {
    const questions = createQuestionBank(either)
    for (let seed = 0; seed < 50; seed++) {
      const square = questions.generate({ skill: 'algebra/factoring/perfect-square' }, seed)
      expect(square.params.square).toBe(1)
      expect(questions.skill(square)).toBe('algebra/factoring/perfect-square')
      const common = questions.generate({ skill: 'algebra/factoring/common-factor' }, seed)
      expect(common.params.square).toBe(0)
    }
    expect(() => questions.generate({ skill: 'algebra/expanding' })).toThrow('No question')
    expect(questions.listSkills()).toEqual([
      'algebra/factoring/common-factor',
      'algebra/factoring/perfect-square',
    ])
  })

  test('every question must name its step and its skill', () => {
    // @ts-expect-error: the step is missing
    defineQuestion('missing', {
      skill: 'algebra/expanding',
      generate: () => ({}),
      render: () => ({ a: 1, b: 1 }),
    })
    // @ts-expect-error: the skill is missing
    defineQuestion('missing', {
      step: Sum,
      generate: () => ({}),
      render: () => ({ a: 1, b: 1 }),
    })
  })

  test('an id given to two questions is rejected', () => {
    expect(() => createQuestionBank(small, product, small)).toThrow(
      'The question id "small" is defined twice',
    )
  })
})

describe('a question drawn on the server', () => {
  // Data that is one of several forms, as a multiple choice's, through a pipe around a union.
  const Shown = createStep({
    schema: {
      data: v.pipe(
        v.union([
          v.object({ text: v.string(), answer: v.string() }),
          v.object({ text: v.string(), answer: v.array(v.string()) }),
        ]),
      ),
      inputs: { attempt: 'string' },
    },
    hidden: { fields: ['answer'], grade: () => true },
    grade: () => true,
    prompt: (ctx) => <p data-testid="drawn">{ctx.data.text}</p>,
  })
  // What the build makes of `render: server$(…)`: the server sends the question without its answer.
  const drawn = defineQuestion('drawn', {
    skill: 'algebra/expanding',
    step: Shown,
    generate: (random) => ({ n: random.int(2, 10) }),
    render: server$.remote(async (request) => ({
      text: `Question ${String(request.params.n)}`,
      answer: '',
    })),
  })
  const remoteBank = createQuestionBank(drawn)

  test('shows the question the server sends, whatever the form of its data', async () => {
    render(() => <remoteBank.Practice id="practice-drawn" />)
    await waitFor(() => expect(screen.getByTestId('drawn')).toHaveTextContent(/^Question \d+$/))
  })
})
