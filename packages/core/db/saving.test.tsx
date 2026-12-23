import * as tables from '@learning/db/schema'
import { createTestDatabase } from '@learning/db/testing'
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import * as web from '@solidjs/web'
import { afterAll, beforeEach, describe, expect, mock, setDefaultTimeout, test } from 'bun:test'
import { Show } from 'solid-js'
import '../src/exercise/test.components'

const database = await createTestDatabase()
// A step saves at most once a second, and some tests answer several in a row.
setDefaultTimeout(20_000)

/** Who is logged in: the server functions act for them, and exercises save to the database. */
let user: { email: string; name: string } | null = null

await mock.module('@learning/db', () => ({ db: database.db, tables }))
await mock.module('@solidjs/web', () => ({
  ...web,
  getRequestEvent: () => ({ locals: { user }, request: { signal: undefined } }),
}))
await mock.module('@solidjs/web/server-functions', () => ({ live: <T,>(fn: T) => fn }))
await mock.module('virtual:solid-env/server', () => ({ env: { ADMINS: [] } }))
await mock.module('../src/auth', () => ({ getUser: async () => user }))

/** Whether steps are on screen: a visible step saves itself unanswered, as it does on a page. */
let visible = false
globalThis.IntersectionObserver = class {
  constructor(private callback: IntersectionObserverCallback) {}
  observe(target: Element) {
    if (visible)
      this.callback(
        [{ isIntersecting: true, target } as IntersectionObserverEntry],
        this as unknown as IntersectionObserver,
      )
  }
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return []
  }
} as unknown as typeof IntersectionObserver

const { createQuestionBank, defineQuestion } = await import('../src/exercise/bank')
const { createStep } = await import('../src/exercise/createStep')
const { Sequence } = await import('../src/exercise/sequence')
const { SkillContext } = await import('../src/exercise/context')
const { MyPageProgress } = await import('../src/exercise/progress')
const { registerPages } = await import('../src/pages')

const Hint = createStep({
  schema: { data: { n: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <>
      <p data-testid="hint">{ctx.data.n} + 0 = ?</p>
      <ctx.fields.answer />
    </>
  ),
  grade: (ctx) => Number(ctx.inputs.answer) === ctx.data.n,
})

/** "a + b = ?", which asks "a + 0 = ?" after a wrong answer, then the question again. */
const Sum = createStep({
  schema: { data: { a: 'number', b: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <>
      <p data-testid="question">
        {ctx.data.a} + {ctx.data.b} = ?
      </p>
      <ctx.fields.answer />
    </>
  ),
  grade: (ctx) => Number(ctx.inputs.answer) === ctx.data.a + ctx.data.b,
  feedback: (ctx) => (
    <Show when={!ctx.correct}>
      <Hint n={ctx.data.a}>
        <ctx.Self />
      </Hint>
    </Show>
  ),
})

/** Sum, with a help the student may ask for: "a + b = ?" with a hint. */
const HelpedSum = createStep({
  ...Sum.config,
  help: (ctx) => <p data-testid="help">Commence par {ctx.data.a}.</p>,
})

const student = { email: 'alice@student.ecam.be', name: 'Alice' }
const other = { email: 'bob@student.ecam.be', name: 'Bob' }

const rows = () =>
  database.db
    .select()
    .from(tables.steps)
    .orderBy(tables.steps.userEmail, tables.steps.sequencePosition, tables.steps.position)

/** Answers the `index`-th field on the page, and submits it. */
async function answer(value: string, index = 0) {
  const input = (await screen.findAllByRole('textbox'))[index] as HTMLInputElement
  input.value = value
  fireEvent.input(input)
  const buttons = screen.getAllByRole<HTMLButtonElement>('button', { name: 'Soumettre' })
  const button = buttons[buttons.length - 1]!
  // Enabled once the answer, now complete, is validated.
  await waitFor(() => expect(button).toBeEnabled())
  fireEvent.click(button)
}

const eventually = (assertion: () => unknown) => waitFor(assertion, { timeout: 5000 })

beforeEach(async () => {
  await database.clear()
  await database.addUser(student.email, student.name)
  await database.addUser(other.email, other.name)
  user = student
  visible = false
  localStorage.clear()
})

afterAll(() => database.close())

describe('exercises answered by a logged-in student', () => {
  test('save the answer to the database, and show it again on the next visit', async () => {
    const { unmount } = render(() => <Sum id="sum" a={2} b={3} />)
    await answer('5')
    await eventually(async () =>
      expect(await rows()).toMatchObject([
        {
          userEmail: student.email,
          url: '/',
          sequenceId: 'sum',
          sequencePosition: 0,
          position: 0,
          data: { a: 2, b: 3 },
          state: { answer: '5' },
          submitted: true,
          correct: true,
        },
      ]),
    )
    expect(localStorage.length).toBe(0)
    unmount()

    render(() => <Sum id="sum" a={2} b={3} />)
    await eventually(() => expect(screen.getByRole('textbox')).toHaveValue('5'))
    expect(screen.getByRole('textbox')).toHaveAttribute('readonly')
    expect(screen.queryByRole('button', { name: 'Soumettre' })).not.toBeInTheDocument()
  })

  test('save an exercise unanswered as soon as it is shown', async () => {
    visible = true
    render(() => <Sum id="opened" a={2} b={3} />)
    await eventually(async () =>
      expect(await rows()).toMatchObject([
        { sequenceId: 'opened', data: { a: 2, b: 3 }, state: {}, submitted: false, correct: null },
      ]),
    )
  })

  test('save each step of the remediation at its position, and restore the conversation', async () => {
    const { unmount } = render(() => <Sum id="remediation" a={2} b={3} />)
    await answer('4')
    expect(await screen.findByTestId('hint')).toHaveTextContent('2 + 0 = ?')
    await answer('2', 1)
    await eventually(() => expect(screen.getAllByTestId('question')).toHaveLength(2))
    await eventually(async () =>
      expect(await rows()).toMatchObject([
        { position: 0, state: { answer: '4' }, correct: false },
        { position: 1, data: { n: 2 }, state: { answer: '2' }, correct: true },
      ]),
    )
    await answer('5', 2)
    await eventually(async () =>
      expect((await rows())[2]).toMatchObject({
        position: 2,
        state: { answer: '5' },
        correct: true,
      }),
    )
    unmount()

    render(() => <Sum id="remediation" a={2} b={3} />)
    await eventually(() =>
      expect(
        screen.getAllByRole('textbox').map((input) => (input as HTMLInputElement).value),
      ).toEqual(['4', '2', '5']),
    )
  })

  test('save each exercise of a sequence at its position in the sequence', async () => {
    render(() => (
      <Sequence id="series">
        <Sum a={1} b={1} />
        <Sum a={2} b={2} />
      </Sequence>
    ))
    await eventually(() => expect(screen.getAllByTestId('question')).toHaveLength(2))
    await answer('4', 1)
    await eventually(async () =>
      expect(await rows()).toMatchObject([
        { sequenceId: 'series', sequencePosition: 1, data: { a: 2, b: 2 }, correct: true },
      ]),
    )
  })

  test('start again in the database when the exercise is reset', async () => {
    render(() => <Sum id="reset" a={2} b={3} />)
    await answer('4')
    await screen.findByTestId('hint')
    await answer('2', 1)
    await eventually(async () => expect(await rows()).toHaveLength(2))
    fireEvent.click(await screen.findByRole('button', { name: "Recommencer l'exercice" }))
    await eventually(async () =>
      expect(await rows()).toMatchObject([
        { position: 0, data: { a: 2, b: 3 }, state: {}, submitted: false, correct: null },
      ]),
    )
    await eventually(() =>
      expect(screen.getAllByRole('button', { name: 'Soumettre' })).toHaveLength(1),
    )
    expect(screen.queryByTestId('hint')).not.toBeInTheDocument()
    expect(screen.getByRole('textbox')).toHaveValue('')
  })

  test("don't show another student's answers", async () => {
    const { unmount } = render(() => <Sum id="private" a={2} b={3} />)
    await answer('5')
    await eventually(async () => expect(await rows()).toHaveLength(1))
    unmount()

    user = other
    render(() => <Sum id="private" a={2} b={3} />)
    await eventually(() =>
      expect(screen.getByRole('button', { name: 'Soumettre' })).toBeInTheDocument(),
    )
    expect(screen.getByRole('textbox')).toHaveValue('')
  })
})

/** "a × b = ?", classified as a common factor when a is 2, as factoring otherwise. */
const Product = createStep({
  schema: { data: { a: 'number', b: 'number' }, inputs: { answer: 'string' } },
  skill: async (data) => (data.a === 2 ? 'algebra/factoring/common-factor' : 'algebra/factoring'),
  prompt: (ctx) => (
    <>
      <p>
        {ctx.data.a} × {ctx.data.b} = ?
      </p>
      <ctx.fields.answer />
    </>
  ),
  grade: (ctx) => Number(ctx.inputs.answer) === ctx.data.a * ctx.data.b,
})

const skills = async () => (await rows()).map((row) => row.skill)

describe('an exercise that a page replaced with another', () => {
  /** Sum, named, as the exercise the page now has where it had another. */
  const NamedSum = createStep({ ...Sum.config, name: 'tests/sum' })

  test("keeps the former exercise's answer apart, and saves the new one with its name and version", async () => {
    await database.db.insert(tables.steps).values({
      userEmail: student.email,
      url: '/',
      sequenceId: 'replaced',
      stepName: 'tests/product',
      data: { a: 2, b: 3 },
      state: { answer: '6' },
      submitted: true,
      correct: true,
    })
    render(() => <NamedSum id="replaced" a={2} b={3} />)
    expect(await screen.findByRole('textbox')).toHaveValue('')
    await answer('5')
    await eventually(async () =>
      expect(await rows()).toMatchObject([
        { stepName: 'tests/product', state: { answer: '6' }, deleted: true },
        {
          stepName: 'tests/sum',
          version: 1,
          state: { answer: '5' },
          correct: true,
          deleted: false,
        },
      ]),
    )
  })

  test('reads an answer saved before steps had names as its own', async () => {
    await database.db.insert(tables.steps).values({
      userEmail: student.email,
      url: '/',
      sequenceId: 'unnamed',
      data: { a: 2, b: 3 },
      state: { answer: '5' },
      submitted: true,
      correct: true,
    })
    render(() => <NamedSum id="unnamed" a={2} b={3} />)
    await eventually(() => expect(screen.getByRole('textbox')).toHaveValue('5'))
  })
})

describe('the help of a step', () => {
  test('shows, and is saved as a wrong attempt kept deleted, which the answer after it leaves', async () => {
    render(() => <HelpedSum id="helped" a={2} b={3} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Aide' }))
    expect(await screen.findByTestId('help')).toHaveTextContent('Commence par 2.')
    expect(screen.queryByRole('button', { name: 'Aide' })).not.toBeInTheDocument()
    await eventually(async () =>
      expect(await rows()).toMatchObject([
        { sequenceId: 'helped', position: 0, state: { help: true }, correct: false, deleted: true },
      ]),
    )
    await answer('5')
    await eventually(async () =>
      expect(
        (await rows())
          .map(({ state, correct, deleted }) => ({ state, correct, deleted }))
          .toSorted((a, b) => Number(b.deleted) - Number(a.deleted)),
      ).toEqual([
        { state: { help: true }, correct: false, deleted: true },
        { state: { answer: '5' }, correct: true, deleted: false },
      ]),
    )
    expect(screen.queryByTestId('help')).not.toBeInTheDocument()
  })
})

describe('the skill saved with an answer', () => {
  test("is the step's own when it is fixed", async () => {
    const Expanded = createStep({ ...Sum.config, skill: 'algebra/expanding', feedback: undefined })
    render(() => <Expanded id="fixed" a={2} b={3} />)
    await answer('5')
    await eventually(async () => expect(await skills()).toEqual(['algebra/expanding']))
  })

  test("is found from the data by the step's function", async () => {
    render(() => <Product id="found" a={2} b={3} />)
    await answer('6')
    await eventually(async () =>
      expect(await skills()).toEqual(['algebra/factoring/common-factor']),
    )
  })

  test('is the one given to the exercise, over what the step finds', async () => {
    render(() => <Product id="given" skill="algebra/expanding" a={2} b={3} />)
    await answer('6')
    await eventually(async () => expect(await skills()).toEqual(['algebra/expanding']))
  })

  test("is the context's, unless the step finds one within it", async () => {
    for (const [id, a, skill] of [
      ['within', 2, 'algebra/factoring/common-factor'],
      ['outside', 3, 'algebra/factoring'],
    ] as const) {
      const { unmount } = render(() => (
        <SkillContext value="algebra/factoring">
          <Product id={id} a={a} b={3} />
        </SkillContext>
      ))
      await answer(String(a * 3))
      await eventually(async () => expect(await rows()).toMatchObject([{ sequenceId: id, skill }]))
      unmount()
      await database.db.delete(tables.steps)
    }
  })

  test("is not inherited by the steps of an exercise's feedback", async () => {
    render(() => (
      <SkillContext value="algebra/expanding">
        <Sum id="remediation" a={2} b={3} />
      </SkillContext>
    ))
    visible = true
    await answer('4')
    await eventually(async () => expect(await skills()).toEqual(['algebra/expanding', null]))
  })

  test('is left out when the graph does not know it, or when finding it fails', async () => {
    const Unknown = createStep({ ...Product.config, skill: 'algebra/unknown' as never })
    const Failing = createStep({
      ...Product.config,
      skill: () => Promise.reject(new Error('SymAPI is down')),
    })
    const error = mock(() => {})
    const consoleError = console.error
    console.error = error
    try {
      for (const Exercise of [Unknown, Failing]) {
        const { unmount } = render(() => <Exercise id="left-out" a={2} b={3} />)
        await answer('6')
        await eventually(async () => expect(await skills()).toEqual([null]))
        unmount()
        await database.db.delete(tables.steps)
      }
      expect(error).toHaveBeenCalled()
    } finally {
      console.error = consoleError
    }
  })
})

describe('a question of a bank', () => {
  const bank = createQuestionBank(
    defineQuestion('test/factoring', {
      skill: 'algebra/factoring',
      step: Product,
      generate: () => ({ a: 2 }),
      render: ({ a }) => ({ a, b: 3 }),
    }),
    defineQuestion('test/expanding', {
      skill: 'algebra/expanding',
      step: Product,
      generate: () => ({ a: 2 }),
      render: ({ a }) => ({ a, b: 3 }),
    }),
    defineQuestion('test/sum', {
      step: Sum,
      generate: () => ({ a: 2 }),
      skill: ({ a }) => (a === 2 ? 'algebra/expanding' : 'algebra/factoring'),
      render: ({ a }) => ({ a, b: 3 }),
    }),
  )

  test("is saved as its id and parameters, with its skill or a more precise one of its step's", async () => {
    for (const [kind, skill] of [
      ['test/factoring', 'algebra/factoring/common-factor'],
      ['test/expanding', 'algebra/expanding'],
    ] as const) {
      const Question = bank.steps[kind]
      const { unmount } = render(() => (
        <Sequence id="bank">
          <Question data={{ kind, params: { a: 2 } }} />
        </Sequence>
      ))
      await answer('6')
      await eventually(async () =>
        expect(await rows()).toMatchObject([{ skill, data: { kind, params: { a: 2 } } }]),
      )
      unmount()
      await database.db.delete(tables.steps)
    }
  })

  test('keeps its skill when its feedback asks it again', async () => {
    const Question = bank.steps['test/sum']
    render(() => (
      <Sequence id="bank-retry">
        <Question data={{ kind: 'test/sum', params: { a: 2 } }} />
      </Sequence>
    ))
    await answer('4')
    await eventually(() => expect(screen.getAllByRole('textbox')).toHaveLength(2))
    await answer('2', 1)
    await eventually(() => expect(screen.getAllByRole('textbox')).toHaveLength(3))
    await answer('5', 2)
    await eventually(async () =>
      expect(await skills()).toEqual(['algebra/expanding', null, 'algebra/expanding']),
    )
  })
})

describe("a student's progress", () => {
  test('counts an exercise as done as soon as the student answers it, without reloading the page', async () => {
    registerPages({ '/C/sums': { title: 'Sommes', sequences: [{ id: 'sum', exercises: 1 }] } })
    history.pushState(null, '', '/C/sums')
    try {
      render(() => (
        <>
          <MyPageProgress url="/C/sums" />
          <Sum id="sum" a={2} b={3} />
        </>
      ))
      expect(await screen.findByText('0/1')).toBeTruthy()
      await answer('5')
      expect(await screen.findByText('1/1', {}, { timeout: 5000 })).toBeTruthy()
    } finally {
      history.pushState(null, '', '/')
    }
  })
})
