import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { describe, expect, test } from 'bun:test'
import { createSignal, flush } from 'solid-js'
import { CheckPoint, LearningSequence, Steps } from './LearningSequence'

const shown = (...texts: string[]) =>
  texts.filter((text) => {
    const element = screen.queryByText(text)
    return element !== null && element.closest('[hidden]') === null
  })
const continueButton = () => screen.getByRole('button', { name: 'Continuer à lire ↓' })

describe('LearningSequence', () => {
  test('reveals its parts one checkpoint at a time, keeping earlier ones', async () => {
    render(() => (
      <LearningSequence>
        <section>
          <p>A</p>
          <CheckPoint />
        </section>
        <section>
          <p>B</p>
          <CheckPoint />
        </section>
        <section>
          <p>C</p>
        </section>
      </LearningSequence>
    ))
    await waitFor(() => expect(shown('A', 'B', 'C')).toEqual(['A']))
    fireEvent.click(continueButton())
    await waitFor(() => expect(shown('A', 'B', 'C')).toEqual(['A', 'B']))
    expect(screen.getAllByRole('button')[0]).toBeDisabled()
    fireEvent.click(screen.getAllByRole('button')[1]!)
    await waitFor(() => expect(shown('A', 'B', 'C')).toEqual(['A', 'B', 'C']))
  })

  test('a checkpoint already passed moves on by itself', async () => {
    render(() => (
      <LearningSequence>
        <section>
          <p>A</p>
          <CheckPoint passed />
        </section>
        <section>
          <p>B</p>
        </section>
      </LearningSequence>
    ))
    await waitFor(() => expect(shown('A', 'B')).toEqual(['A', 'B']))
  })

  test('a checkpoint moves on once its condition resolves to true', async () => {
    let resolve!: (passed: boolean) => void
    const passed = new Promise<boolean>((r) => (resolve = r))
    render(() => (
      <LearningSequence>
        <section>
          <p>A</p>
          <CheckPoint passed={() => passed} />
        </section>
        <section>
          <p>B</p>
        </section>
      </LearningSequence>
    ))
    await new Promise((r) => setTimeout(r, 10))
    expect(shown('A', 'B')).toEqual(['A'])
    resolve(true)
    await waitFor(() => expect(shown('A', 'B')).toEqual(['A', 'B']))
  })

  test('a checkpoint whose condition is false stays put', async () => {
    render(() => (
      <LearningSequence>
        <section>
          <p>A</p>
          <CheckPoint passed={() => false} />
        </section>
        <section>
          <p>B</p>
        </section>
      </LearningSequence>
    ))
    await new Promise((r) => setTimeout(r, 10))
    expect(shown('A', 'B')).toEqual(['A'])
  })

  test('a checkpoint can render its own way to move on', async () => {
    render(() => (
      <LearningSequence>
        <section>
          <p>A</p>
          <CheckPoint>{(advance) => <button onClick={advance}>J'ai compris</button>}</CheckPoint>
        </section>
        <section>
          <p>B</p>
        </section>
      </LearningSequence>
    ))
    await waitFor(() => expect(shown('A', 'B')).toEqual(['A']))
    expect(screen.queryByRole('button', { name: 'Continuer à lire ↓' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: "J'ai compris" }))
    await waitFor(() => expect(shown('A', 'B')).toEqual(['A', 'B']))
  })

  test('a checkpoint shows its content once passed', async () => {
    render(() => (
      <LearningSequence>
        <section>
          <p>A</p>
          <CheckPoint>
            <p>Bravo</p>
          </CheckPoint>
        </section>
        <section>
          <p>B</p>
        </section>
      </LearningSequence>
    ))
    await waitFor(() => expect(shown('A', 'Bravo', 'B')).toEqual(['A']))
    fireEvent.click(continueButton())
    await waitFor(() => expect(shown('A', 'Bravo', 'B')).toEqual(['A', 'Bravo', 'B']))
  })

  test('a checkpoint passed by its condition shows its content', async () => {
    render(() => (
      <LearningSequence>
        <section>
          <p>A</p>
          <CheckPoint passed={() => Promise.resolve(true)}>
            <p>Bravo</p>
          </CheckPoint>
        </section>
        <section>
          <p>B</p>
        </section>
      </LearningSequence>
    ))
    await waitFor(() => expect(shown('A', 'Bravo', 'B')).toEqual(['A', 'Bravo', 'B']))
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('Steps', () => {
  const counter = () => screen.getByText(/^Étape \d/).textContent
  const next = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Suivant →' })
  const previous = () => screen.getByRole<HTMLButtonElement>('button', { name: '← Précédent' })
  const numbered = (n: number) => screen.getByRole('button', { name: `Étape ${n}` })

  test('shows one step at a time, with where the reader is', () => {
    render(() => (
      <Steps>
        <p>Un</p>
        <p>Deux</p>
        <p>Trois</p>
      </Steps>
    ))
    expect(shown('Un', 'Deux', 'Trois')).toEqual(['Un'])
    expect(counter()).toBe('Étape 1 sur 3')
    expect(numbered(1).getAttribute('aria-current')).toBe('step')
    expect(previous().disabled).toBe(true)
  })

  test('moves with its buttons and stops at both ends', () => {
    render(() => (
      <Steps>
        <p>Un</p>
        <p>Deux</p>
        <p>Trois</p>
      </Steps>
    ))
    fireEvent.click(next())
    flush()
    expect(shown('Un', 'Deux', 'Trois')).toEqual(['Deux'])
    fireEvent.click(next())
    flush()
    expect(shown('Un', 'Deux', 'Trois')).toEqual(['Trois'])
    expect(counter()).toBe('Étape 3 sur 3')
    expect(next().disabled).toBe(true)
    fireEvent.click(previous())
    flush()
    expect(shown('Un', 'Deux', 'Trois')).toEqual(['Deux'])
  })

  test('jumps to a step by its number', () => {
    render(() => (
      <Steps>
        <p>Un</p>
        <p>Deux</p>
        <p>Trois</p>
      </Steps>
    ))
    fireEvent.click(numbered(3))
    flush()
    expect(shown('Un', 'Deux', 'Trois')).toEqual(['Trois'])
    expect(numbered(3).getAttribute('aria-current')).toBe('step')
  })

  test('follows steps that are added', () => {
    const [extra, setExtra] = createSignal(false)
    render(() => (
      <Steps>
        <p>Un</p>
        {extra() ? <p>Deux</p> : []}
      </Steps>
    ))
    expect(counter()).toBe('Étape 1 sur 1')
    setExtra(true)
    flush()
    expect(counter()).toBe('Étape 1 sur 2')
  })
})
