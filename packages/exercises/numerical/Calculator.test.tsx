import { grade } from '@learning/core/testing'
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { describe, expect, setDefaultTimeout, test } from 'bun:test'
import { Calculator, getRep } from './Calculator'

// Pyodide takes seconds to load on the first run.
setDefaultTimeout(120_000)

describe('Calculator', () => {
  test('a student who has Python compute 4³ is right, whether the result is shown or printed', async () => {
    const question = { prompt: '4^3', answer: 4 ** 3 }
    expect(await grade(Calculator, question, { code: '4 ** 3' })).toBe(true)
    expect(await grade(Calculator, question, { code: 'print(4 ** 3)' })).toBe(true)
    expect(await grade(Calculator, question, { code: '4 * 3' })).toBe(false)
  })

  test('a student who types the exact value of 0.1 · 0.1 is wrong: the exercise asks for the float Python computes', async () => {
    const question = { prompt: '0.1 \\cdot 0.1', answer: 0.1 * 0.1, inexact: ['0.1'] }
    expect(await grade(Calculator, question, { code: '0.1 * 0.1' })).toBe(true)
    expect(await grade(Calculator, question, { code: '0.01' })).toBe(false)
  })

  test('a student who computes a power of a complex number with j is right', async () => {
    const question = { prompt: '(3 + 2i)^5', answer: '(-597+122j)' }
    expect(await grade(Calculator, question, { code: '(3 + 2j) ** 5' })).toBe(true)
    expect(await grade(Calculator, question, { code: '(3 + 2) ** 5' })).toBe(false)
  })

  test('a student whose code fails is wrong', async () => {
    expect(await grade(Calculator, { prompt: '4^3', answer: 64 }, { code: '4 **' })).toBe(false)
  })
})

describe('getRep, the number a float really holds, shown after an inexact calculation', () => {
  test.each([
    ['0.1', '0.1000000000000000055511151231257827021181583404541015625'],
    ['0.5', '0.5'],
    ['3', '3'],
    ['-2.5', '-2.5'],
    ['1e-7', '9.99999999999999954748111825886258685613938723690807819366455078125E-8'],
    ['0', '0'],
  ])('%p is %p, as Python’s Decimal writes it', (number, rep) => {
    expect(getRep(number)).toBe(rep)
  })
})

type Question = { prompt: string; answer: number; inexact?: string[]; rounded?: boolean }

/**
 * What a student reads once Python computed the expected float, after typing `exact` as what the result should have been.
 * The Python code is taken as submitted and graded: the follow-up question is what is tested.
 */
async function answerFollowUp(id: string, question: Question, exact: string) {
  localStorage.setItem(
    `/:${id}:0`,
    JSON.stringify([{ state: { code: 'x' }, submitted: true, correct: true }]),
  )
  const { container, unmount } = render(() => <Calculator id={id} {...question} />)
  await waitFor(() => expect(container.textContent).toContain('Quel aurait dû être le résultat'))
  const field = container.querySelector<HTMLInputElement>('input[name="attempt"]')!
  field.value = exact
  fireEvent.input(field)
  const submit = screen.getAllByRole('button', { name: 'Soumettre' }).at(-1)!
  // Enabled once the answer, now complete, is validated.
  await waitFor(() => expect(submit).toBeEnabled())
  fireEvent.click(submit)
  await waitFor(() => expect(container.textContent).toContain('Pourquoi la réponse de Python'), {
    timeout: 10_000,
  })
  const text = container.textContent
  unmount()
  return text
}

describe('What a student reads after a calculation Python gets slightly wrong', () => {
  test('the number Python really used for a decimal it cannot store, in the singular for one', async () => {
    const text = await answerFollowUp(
      'calculator-inexact',
      { prompt: '0.1 \\cdot 0.1', answer: 0.1 * 0.1, inexact: ['0.1'] },
      '0.01',
    )
    expect(text).toContain('certains des nombres du code ont été remplacés par des approximations')
    expect(text).toContain('0.1000000000000000055511151231257827021181583404541015625')
    expect(text).toContain('Cette approximation se propage')
  })

  test('in the plural for several, and the exact value when the student gets it wrong', async () => {
    const text = await answerFollowUp(
      'calculator-several',
      { prompt: '0.1 + 0.2', answer: 0.1 + 0.2, inexact: ['0.1', '0.2'] },
      '0.4',
    )
    expect(text).toContain('On vérifie que')
    expect(text).toContain('Ces approximations se propagent')
  })

  test('that Python keeps about 15 significant figures, for a result it rounds', async () => {
    const text = await answerFollowUp(
      'calculator-rounded',
      { prompt: '\\frac{1}{3} \\cdot 3', answer: (1 / 3) * 3, rounded: true },
      '1',
    )
    expect(text).toContain('15 chiffres significatifs')
    expect(text).not.toContain('On vérifie que')
  })
})
