import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { createMemo, Loading, useContext } from 'solid-js'
import * as v from 'valibot'

const { hasPermissions, getUser } = await import('./test.mocks')
const { Step } = await import('./step')
const { Exam } = await import('./exam')
const { Options: OptionsSchema, OptionsContext } = await import('./options')

const hour = 3_600_000
const past = new Date(Date.now() - 2 * hour)
const future = new Date(Date.now() + hour)

const Question = (props: { id: string }) => (
  <Step
    id={props.id}
    schema={{ data: {}, inputs: { answer: 'string' } }}
    data={{}}
    grade={({ inputs }) => inputs.answer === '5'}
    prompt={(p) => (
      <div>
        <p.fields.answer />
      </div>
    )}
  />
)

function Options() {
  const options = createMemo(() => v.parse(OptionsSchema, useContext(OptionsContext)()))
  return (
    <p data-testid="options">
      feedback: {String(options().showFeedback)}, readOnly: {String(options().readOnly)}
    </p>
  )
}

const asStudent = () => hasPermissions.mockImplementation(async () => false)

describe('Exam', () => {
  beforeEach(() => {
    localStorage.clear()
    hasPermissions.mockImplementation(async () => true)
    getUser.mockImplementation(async () => ({ id: 'user' }))
  })
  // The mocks are shared with the other test files of the run, which expect a guest who may answer.
  afterEach(() => {
    hasPermissions.mockImplementation(async () => true)
    getUser.mockImplementation(async () => null)
  })

  test('hides the test from students until it starts', async () => {
    asStudent()
    render(() => (
      <Exam start={future} end={new Date(future.getTime() + hour)}>
        <Question id="exam-before" />
      </Exam>
    ))
    await screen.findByText(/Ce test sera disponible à partir du/)
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  test('leaves the page around it on screen while it finds who is asking', async () => {
    asStudent()
    const user = Promise.withResolvers<{ id: string }>()
    getUser.mockImplementation(() => user.promise)
    render(() => (
      <Loading fallback="Chargement de la page">
        <h1>Interrogation</h1>
        <Exam start={past} end={future}>
          <Question id="exam-waits" />
        </Exam>
      </Loading>
    ))
    expect(await screen.findByText('Chargement du test...')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Interrogation' })).toBeInTheDocument()
    user.resolve({ id: 'user' })
    expect(await screen.findByRole('textbox')).toBeInTheDocument()
  })

  test('asks signed-out students to sign in', async () => {
    asStudent()
    getUser.mockImplementation(async () => null)
    render(() => (
      <Exam start={past} end={future}>
        <Question id="exam-signed-out" />
      </Exam>
    ))
    expect(await screen.findByText('Connectez-vous pour passer ce test.')).toBeInTheDocument()
  })

  test('lets students answer during the test, without the correction', async () => {
    asStudent()
    render(() => (
      <Exam start={past} end={future}>
        <Question id="exam-during" />
        <Options />
      </Exam>
    ))
    expect(await screen.findByRole('textbox')).not.toHaveAttribute('readonly')
    expect(screen.getByRole('button', { name: 'Soumettre' })).toBeInTheDocument()
    expect(screen.getByTestId('options')).toHaveTextContent('feedback: false, readOnly: false')
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })

  test('closes the test once it ends', async () => {
    asStudent()
    render(() => (
      <Exam start={new Date(0)} end={past}>
        <Question id="exam-after" />
      </Exam>
    ))
    expect(await screen.findByRole('textbox')).toHaveAttribute('readonly')
    expect(screen.queryByRole('button', { name: 'Soumettre' })).not.toBeInTheDocument()
  })

  test('shows teachers the test before it starts, and the correction on demand', async () => {
    render(() => (
      <Exam start={future} end={new Date(future.getTime() + hour)}>
        <Question id="exam-teacher" />
        <Options />
      </Exam>
    ))
    expect(await screen.findByRole('textbox')).not.toHaveAttribute('readonly')
    expect(screen.getByTestId('options')).toHaveTextContent('feedback: false, readOnly: false')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Montrer la correction' }))
    await waitFor(() =>
      expect(screen.getByTestId('options')).toHaveTextContent('feedback: true, readOnly: false'),
    )
  })
})
