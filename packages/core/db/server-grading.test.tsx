import * as tables from '@learning/db/schema'
import { createTestDatabase } from '@learning/db/testing'
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import * as web from '@solidjs/web'
import { afterAll, beforeEach, describe, expect, mock, setDefaultTimeout, test } from 'bun:test'
import * as v from 'valibot'
import '../src/exercise/test.components'

const database = await createTestDatabase()
setDefaultTimeout(20_000)

/** Who is logged in: the server functions act for them. */
let user: { email: string; name: string } | null = null

await mock.module('@learning/db', () => ({ db: database.db, tables }))
await mock.module('@solidjs/web', () => ({
  ...web,
  getRequestEvent: () => ({ locals: { user }, request: { signal: undefined } }),
}))
await mock.module('@solidjs/web/server-functions', () => ({ live: <T,>(fn: T) => fn }))
await mock.module('virtual:solid-env/server', () => ({ env: { ADMINS: [] } }))
await mock.module('../src/auth', () => ({ getUser: async () => user }))
const { createStep } = await import('../src/exercise/createStep')
const { server$ } = await import('../src/exercise/hidden')
const { gradeRequest, serveQuestion } = await import('../src/exercise/gradeRequest')
const { default: remote } = await import('../src/exercise/context.remote')
const { registerPages } = await import('../src/pages')
const { registerPageSources } = await import('../src/pageSources')

registerPageSources(
  {
    'cours/_layout.tsx': async () => '<Meta href={paths.C} title="Cours" teachers="prof@ecam.be">',
    'cours/capitales.mdx': async () => '# Capitales\n',
  },
  (file) => `/${file.replace(/\.mdx$/, '')}`,
)

/** A question whose answer a page may keep on the server. */
const Secret = createStep({
  name: 'test/Secret',
  schema: { data: { question: 'string', answer: 'string' }, inputs: { attempt: 'string' } },
  prompt: (ctx) => (
    <>
      <p>{ctx.data.question}</p>
      {ctx.fields.attempt}
    </>
  ),
  grade: (ctx) => ctx.inputs.attempt === ctx.data.answer,
  hidden: { fields: ['answer'], grade: (ctx) => ctx.inputs.attempt === ctx.hidden.answer },
})

/** What the build writes for `<Secret id="capitale" question="…" answer={server$('Bruxelles')} />`. */
const BuiltSecret = () => (
  <Secret
    id="capitale"
    question="Quelle est la capitale de la Belgique ?"
    answer={server$.redacted('')}
    grader={(request) =>
      gradeRequest(Secret, request, { answer: 'Bruxelles' }, { sequenceId: 'capitale' })
    }
  />
)

const student = { email: 'alice@student.ecam.be', name: 'Alice' }
const place = { url: '/', sequenceId: 'capitale', sequencePosition: 0, position: 0 }
const request = (attempt: string) => ({
  place,
  data: { question: 'Quelle est la capitale de la Belgique ?', answer: '' },
  inputs: { attempt },
  stepName: 'test/Secret',
  options: { allowResubmissions: false, softDelete: false },
})

const rows = () => database.db.select().from(tables.steps)

async function answer(value: string) {
  const input = await screen.findByRole<HTMLInputElement>('textbox')
  input.value = value
  fireEvent.input(input)
  const button = screen.getAllByRole<HTMLButtonElement>('button', { name: 'Soumettre' }).at(-1)!
  await waitFor(() => expect(button).toBeEnabled())
  fireEvent.click(button)
}

beforeEach(async () => {
  await database.clear()
  await database.addUser(student.email, student.name)
  user = student
  localStorage.clear()
  registerPages({})
})

afterAll(() => database.close())

describe('an answer the page keeps on the server', () => {
  test("a student's answer is saved with the grade the server finds", async () => {
    render(() => <BuiltSecret />)
    await answer('Bruxelles')
    await waitFor(async () =>
      expect(await rows()).toMatchObject([
        { sequenceId: 'capitale', state: { attempt: 'Bruxelles' }, submitted: true, correct: true },
      ]),
    )
    // Nothing in what the browser saved tells the answer.
    expect((await rows())[0]!.data).toEqual({
      question: 'Quelle est la capitale de la Belgique ?',
      answer: '',
    })
  })

  test("a guest's answer is graded by the server, and kept in their browser only", async () => {
    user = null
    render(() => <BuiltSecret />)
    await answer('Anvers')
    await waitFor(() => {
      const saved: unknown = JSON.parse(localStorage.getItem('/:capitale:0') ?? '[]')
      expect(saved).toMatchObject([{ state: { attempt: 'Anvers' }, correct: false }])
    })
    expect(await rows()).toEqual([])
  })

  test('without the build, as in the tests, the step grades with the value in place', async () => {
    render(() => <Secret id="capitale" question="Capitale ?" answer={server$('Bruxelles')} />)
    await answer('Bruxelles')
    await waitFor(async () => expect(await rows()).toMatchObject([{ correct: true }]))
  })

  test('its grader grades no other exercise, which a student could answer with it', async () => {
    const other = { ...request('Bruxelles'), place: { ...place, sequenceId: 'autre' } }
    await expect(
      gradeRequest(Secret, other, { answer: 'Bruxelles' }, { sequenceId: 'capitale' }),
    ).rejects.toThrow('capitale')
    expect(await rows()).toEqual([])
  })

  test("an answer that doesn't have the form the step asks for is refused", async () => {
    const malformed = { ...request('x'), inputs: { attempt: 42 } }
    await expect(gradeRequest(Secret, malformed, { answer: 'Bruxelles' })).rejects.toThrow('form')
  })

  test("a teacher's regrade is graded and saves nothing; a student can't regrade", async () => {
    await database.addUser('prof@ecam.be', 'Prof')
    const regrade = {
      ...request('Bruxelles'),
      place: { ...place, url: '/cours/capitales' },
      regrade: true,
    }
    await expect(gradeRequest(Secret, regrade, { answer: 'Bruxelles' })).rejects.toThrow('teachers')
    user = { email: 'prof@ecam.be', name: 'Prof' }
    expect(await gradeRequest(Secret, regrade, { answer: 'Bruxelles' })).toEqual({ correct: true })
    expect(await rows()).toEqual([])
  })

  test("the browser can't save its own grade for an exercise the server grades", async () => {
    registerPages({
      '/': { title: 'Page', sequences: [{ id: 'capitale', exercises: 1, gradedOnServer: [0] }] },
    })
    const step = { data: { question: 'Q', answer: '' }, state: { attempt: 'x' } }
    const options = { allowResubmissions: false, softDelete: false }
    await expect(
      remote.saveStep(place, { ...step, submitted: true, correct: true }, options),
    ).rejects.toThrow('Only the server')
    // Opening the exercise still saves it, unanswered.
    await remote.saveStep(place, { ...step, state: {}, submitted: false }, options)
    expect(await rows()).toMatchObject([{ submitted: false, correct: null }])
  })
})

describe('a question drawn on the server', () => {
  const render = () => ({
    question: 'Quelle est la capitale de la Belgique ?',
    choices: { bruxelles: 'Bruxelles', anvers: 'Anvers' },
    answer: 'bruxelles',
  })
  const Choice = createStep({
    schema: {
      data: { question: 'string', choices: v.record(v.string(), v.string()), answer: 'string' },
      inputs: { attempt: 'string' },
    },
    prompt: (ctx) => <p>{ctx.data.question}</p>,
    grade: (ctx) => ctx.inputs.attempt === ctx.data.answer,
    hidden: {
      fields: ['answer'],
      keysOf: 'choices',
      grade: (ctx) => ctx.inputs.attempt === ctx.hidden.answer,
    },
  })

  test('reaches the browser without its answer, and with choices named after what they show', async () => {
    const drawn = (await serveQuestion(Choice, 'q', render, { kind: 'render', params: {} })) as {
      choices: Record<string, string>
      answer: string
    }
    expect(drawn.answer).toBe('')
    expect(Object.values(drawn.choices).sort()).toEqual(['Anvers', 'Bruxelles'])
    expect(Object.keys(drawn.choices).join()).not.toMatch(/bruxelles|anvers/)
  })

  test('is graded against the choice the browser showed under its new name', async () => {
    user = null
    const drawn = (await serveQuestion(Choice, 'q', render, { kind: 'render', params: {} })) as {
      choices: Record<string, string>
    }
    const right = Object.entries(drawn.choices).find(([, text]) => text === 'Bruxelles')![0]
    const grade = (attempt: string) =>
      serveQuestion(Choice, 'q', render, {
        ...request(attempt),
        data: { kind: 'q', params: {} },
        kind: 'grade',
        params: {},
      })
    expect(await grade(right)).toEqual({ correct: true })
    expect(await grade('bruxelles')).toEqual({ correct: false })
  })
})
