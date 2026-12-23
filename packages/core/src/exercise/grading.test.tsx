import { Boundary } from '@learning/components'
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { afterEach, describe, expect, test } from 'bun:test'
import { createMemo, flush } from 'solid-js'

const { countOpenReports, getUser, grading } = await import('./test.mocks')
const { Step } = await import('./step')
const { formatAnswer } = await import('./grading/shared')
const { default: remote } = await import('./context.remote')
const { default: local } = await import('./context.local')

// A signed-in student's answers go to the server: keep them where the local context reads them,
// and refresh what reads them there.
Object.assign(remote, {
  fetchSequence: Object.assign(async () => null, { keyFor: local.fetchSequence.keyFor }),
  getProgress: Object.assign(async () => null, { keyFor: local.getProgress.keyFor }),
  saveStep: async (
    ctx: { url: string; sequenceId: string; sequencePosition: number; position: number },
    step: unknown,
  ) => {
    const key = `${ctx.url}:${ctx.sequenceId}:${ctx.sequencePosition}`
    const steps = JSON.parse(localStorage.getItem(key) ?? '[]') as unknown[]
    steps[ctx.position] = step
    localStorage.setItem(key, JSON.stringify(steps))
  },
})

const schema = { data: { a: 'number', b: 'number' }, inputs: { answer: 'string' } } as const

/** "a + b = ?", graded as the fixed grading now does. */
function Sum(props: { generate?: () => { a: number; b: number } }) {
  return (
    <Step
      id="sum"
      schema={schema}
      {...(props.generate ? { generate: props.generate } : { data: { a: 2, b: 3 } })}
      grade={({ data, inputs }) => Number(inputs.answer) === data.a + data.b}
      prompt={(p) => (
        <p>
          {p.data.a} + {p.data.b} = ? <p.fields.answer />
        </p>
      )}
    />
  )
}

const answer = (value: string) => {
  const input = screen.getByRole<HTMLInputElement>('textbox')
  input.value = value
  fireEvent.input(input)
  flush()
  fireEvent.click(screen.getByRole('button', { name: 'Soumettre' }))
}

const row = (name: string, state: unknown, correct: boolean | null, data: unknown = {}) => ({
  userEmail: `${name.toLowerCase()}@student.ecam.be`,
  name,
  sequencePosition: 0,
  data,
  state,
  correct,
})

afterEach(() => {
  localStorage.clear()
  getUser.mockImplementation(async () => null)
  grading.canRegrade.mockImplementation(async () => false)
  grading.fetchAnswers.mockImplementation(async () => [])
  grading.getMyReport.mockImplementation(async () => null)
  grading.getStepReports.mockImplementation(async () => [])
  grading.rejectReport.mockImplementation(async () => {})
  countOpenReports.mockImplementation(async () => 0)
  for (const fn of [grading.reportGrading, grading.applyRegrade, grading.fetchAnswers])
    fn.mockClear()
})

describe('reporting a grading', () => {
  test('is offered to a signed-in student once the answer is submitted', async () => {
    getUser.mockImplementation(async () => ({ id: 'alice' }))
    render(() => <Sum />)
    await screen.findByRole('textbox')
    expect(screen.queryByRole('button', { name: 'Signaler une erreur de correction' })).toBeNull()
    answer('6')
    fireEvent.click(
      await screen.findByRole('button', { name: 'Signaler une erreur de correction' }),
    )
    const comment = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: /Pourquoi/ })
    comment.value = 'Deux plus trois font six.'
    fireEvent.input(comment)
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }))
    await waitFor(() => expect(grading.reportGrading).toHaveBeenCalled())
    expect(grading.reportGrading.mock.calls[0]).toEqual([
      expect.objectContaining({ url: '/', sequenceId: 'sum', sequencePosition: 0, position: 0 }),
      'Deux plus trois font six.',
    ])
  })

  test("shows the report's outcome, and lets the student report again once it is closed", async () => {
    getUser.mockImplementation(async () => ({ id: 'alice' }))
    grading.getMyReport.mockImplementation(async () => ({
      status: 'rejected',
      reply: 'Le signe est faux.',
      correct: false,
      regradedTo: null,
    }))
    render(() => <Sum />)
    await screen.findByRole('textbox')
    answer('6')
    expect(await screen.findByText(/Signalement refusé.*Le signe est faux/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Signaler une erreur de correction' })).toBeTruthy()
  })

  test('is not offered to a visitor who is not signed in', async () => {
    render(() => <Sum />)
    await screen.findByRole('textbox')
    answer('6')
    await screen.findByRole('button', { name: "Recommencer l'exercice" }).catch(() => null)
    expect(screen.queryByRole('button', { name: 'Signaler une erreur de correction' })).toBeNull()
  })
})

describe('regrading', () => {
  const regrade = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Recorriger' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Corriger à nouveau (aperçu)' }))
  }

  test("is offered only to the course's teachers", async () => {
    render(() => <Sum />)
    await screen.findByRole('textbox')
    expect(screen.queryByRole('button', { name: 'Recorriger' })).toBeNull()
  })

  test('grades every answer with the current grading, and saves the changes the teacher keeps', async () => {
    grading.canRegrade.mockImplementation(async () => true)
    grading.fetchAnswers.mockImplementation(async () => [
      row('Alice', { answer: '5' }, false),
      row('Bob', { answer: '4' }, false),
      row('Carol', { answer: '4' }, true),
      // Saved by another step: its answer isn't this step's.
      row('Dan', { answer: 4 }, false),
    ])
    render(() => <Sum />)
    await regrade()
    expect(await screen.findByText(/4 réponse\(s\).*1 inchangée\(s\), 2 à changer/)).toBeTruthy()
    expect(screen.getByText(/1 à une autre question, ignorée/)).toBeTruthy()
    expect(grading.fetchAnswers.mock.calls[0]).toEqual([
      { url: '/', sequenceId: 'sum', position: 0, sequencePosition: 0 },
    ])

    fireEvent.click(screen.getByRole('checkbox', { name: 'Changer la note de Carol' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Enregistrer 1 changement(s)' }))
    await waitFor(() => expect(grading.applyRegrade).toHaveBeenCalled())
    const [scope, changes, graded] = grading.applyRegrade.mock.calls[0]!
    expect(scope).toEqual({ url: '/', sequenceId: 'sum', position: 0, sequencePosition: 0 })
    expect(changes).toEqual([
      { userEmail: 'alice@student.ecam.be', sequencePosition: 0, from: false, to: true },
    ])
    expect(graded).toEqual([
      { userEmail: 'alice@student.ecam.be', sequencePosition: 0, correct: true },
      { userEmail: 'bob@student.ecam.be', sequencePosition: 0, correct: false },
      { userEmail: 'carol@student.ecam.be', sequencePosition: 0, correct: true },
    ])
  })

  test("lists the step's reports, and tests the current grading on one", async () => {
    grading.canRegrade.mockImplementation(async () => true)
    grading.getStepReports.mockImplementation(async () => [
      {
        id: 'r1',
        name: 'Alice',
        studentId: 'alice',
        sequencePosition: 0,
        data: {},
        state: { answer: '5' },
        correct: false,
        comment: 'Deux plus trois font cinq.',
        status: 'open',
        reply: null,
        created: new Date(),
      },
    ])
    render(() => <Sum />)
    fireEvent.click(await screen.findByRole('button', { name: 'Recorriger (1 signalement)' }))
    expect(await screen.findByText('answer = 5')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Tester la correction actuelle' }))
    expect(await screen.findByText('La correction actuelle la juge correcte.')).toBeTruthy()
    const reply = screen.getByPlaceholderText<HTMLInputElement>('Pourquoi la correction est juste')
    reply.value = 'Non.'
    fireEvent.click(screen.getByRole('button', { name: 'Refuser le signalement' }))
    await waitFor(() => expect(grading.rejectReport).toHaveBeenCalledWith('r1', 'Non.'))
  })

  test('brings down the count of open reports in the menu once the teacher refuses one', async () => {
    let open = 1
    countOpenReports.mockImplementation(async () => open)
    grading.rejectReport.mockImplementation(async () => {
      open = 0
    })
    grading.canRegrade.mockImplementation(async () => true)
    grading.getStepReports.mockImplementation(async () => [
      {
        id: 'r1',
        name: 'Alice',
        studentId: 'alice',
        sequencePosition: 0,
        data: {},
        state: { answer: '5' },
        correct: false,
        comment: 'Deux plus trois font cinq.',
        status: 'open',
        reply: null,
        created: new Date(),
      },
    ])
    const Menu = () => {
      const count = createMemo(() => grading.countOpenReports(), { name: 'test-open-reports' })
      return (
        <Boundary>
          <p>{count()} signalement(s)</p>
        </Boundary>
      )
    }
    render(() => (
      <>
        <Menu />
        <Sum />
      </>
    ))
    expect(await screen.findByText('1 signalement(s)')).toBeTruthy()
    fireEvent.click(await screen.findByRole('button', { name: 'Recorriger (1 signalement)' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Refuser le signalement' }))
    expect(await screen.findByText('0 signalement(s)')).toBeTruthy()
  })

  test('shows reported code with its lines and indentation', () => {
    const code = 'def f(x):\n    return x + 1\n'
    expect(formatAnswer({ code, note: 'ok' })).toBe(`code =\n${code}\nnote = ok`)
    expect(formatAnswer({ a: '1', b: '2' })).toBe('a = 1, b = 2')
  })

  test("grades an exercise written in the page against its current data, a generated one against the student's", async () => {
    grading.canRegrade.mockImplementation(async () => true)
    grading.fetchAnswers.mockImplementation(async () => [
      row('Alice', { answer: '2' }, false, { a: 1, b: 1 }),
    ])
    const { unmount } = render(() => <Sum />)
    await regrade()
    expect(await screen.findByText(/1 inchangée\(s\), 0 à changer/)).toBeTruthy()
    unmount()

    render(() => <Sum generate={() => ({ a: 7, b: 7 })} />)
    await regrade()
    expect(await screen.findByText(/0 inchangée\(s\), 1 à changer/)).toBeTruthy()
  })
})
