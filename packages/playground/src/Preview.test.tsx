import { localAnswers } from '@learning/core'
import { render, screen, waitFor } from '@solidjs/testing-library'
import { beforeEach, describe, expect, mock, test } from 'bun:test'
import { parseOnServer } from './parse.testing'
import type { Issue } from './tree'

await mock.module('./parse.remote', () => ({
  parsePage: async (source: string) => parseOnServer(source),
}))
const { PagePreview, readPage } = await import('./Preview')

// Exercises render once near the screen: here, at once.
globalThis.IntersectionObserver = class {
  constructor(private callback: IntersectionObserverCallback) {}
  observe(target: Element) {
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

const storage = { context: localAnswers, url: '/playground/test' }

function show(source: string) {
  let issues: () => Issue[] = () => []
  const view = render(() => {
    const page = readPage(() => source)
    issues = page.issues
    return <PagePreview page={page} storage={storage} />
  })
  return {
    ...view,
    issues: () => issues(),
    messages: () =>
      issues()
        .map((issue) => issue.message)
        .join('\n'),
  }
}

beforeEach(() => localStorage.clear())

describe('A page of the playground', () => {
  test('shows its Markdown, its formulas and its boxes as a course page does', async () => {
    show('# Titre\n\nDu *texte* et $x^2$.\n\n:::definition[Carré]\nUn produit.\n:::')
    expect(await screen.findByRole('heading', { name: 'Titre' })).toBeInTheDocument()
    expect(screen.getByText('texte').tagName).toBe('EM')
    expect(document.querySelector('.katex')).not.toBeNull()
    expect(screen.getByText('Un produit.')).toBeInTheDocument()
  })

  test('draws a figure from values written as they are', async () => {
    show(
      '<Figure fit={[[0, 0], [4, 3]]} label="Un vecteur">\n  <Figure.Arrow from={[0, 0]} to={[4, 3]} />\n</Figure>',
    )
    expect(await screen.findByRole('img', { name: 'Un vecteur' })).toBeInTheDocument()
  })

  test('shows a code block that would run as highlighted code, without running it', async () => {
    const { issues } = show('```python run\nprint(1)\n```')
    await waitFor(() =>
      expect(issues().map((issue) => issue.message)).toContain(
        "Le code ne s'exécute pas dans le bac à sable\u00a0: il est seulement affiché.",
      ),
    )
    expect(await screen.findByText('print(1)')).toBeInTheDocument()
  })
})

describe('What a page writes that would run code', () => {
  const alert = mock(() => {})
  beforeEach(() => {
    alert.mockClear()
    globalThis.alert = alert
  })

  test('an expression is not computed, and the page says so where it is', async () => {
    const { messages } = show('Avant {alert(1)} après')
    await waitFor(() => expect(messages()).toContain("d'expressions {…}"))
    expect(screen.getByRole('alert')).toHaveTextContent('Ligne 1')
    expect(alert).not.toHaveBeenCalled()
  })

  test("a box's attributes keep none that runs code", async () => {
    show(':::info{onclick="alert(1)" style="color:red"}\nTexte\n:::')
    const text = await screen.findByText('Texte')
    expect(document.querySelector('[onclick]')).toBeNull()
    expect(document.querySelector('[style]')).toBeNull()
    expect(text).toBeInTheDocument()
  })

  test('a javascript: link leads nowhere, and an address of the web still does', async () => {
    show('[a](javascript:alert(1)) [b](https://example.com) [c](/doc)')
    expect((await screen.findByText('a')).getAttribute('href')).toBeNull()
    expect(screen.getByText('b')).toHaveAttribute('href', 'https://example.com')
    expect(screen.getByText('c')).toHaveAttribute('href', '/doc')
  })

  test('an element, an unknown component or an import of another module is refused', async () => {
    const { issues } = show(
      'import { db } from \'@learning/db\'\n\n<img src="x" onError={() => alert(1)} />\n\n<Exam start="2026-01-01" end="2026-01-02" />',
    )
    await waitFor(() => expect(issues().filter((i) => i.severity === 'error')).toHaveLength(3))
    expect(screen.getByText(/<img> ne s'affiche pas/)).toBeInTheDocument()
    expect(screen.getByText(/<Exam> ne s'affiche pas/)).toBeInTheDocument()
    expect(alert).not.toHaveBeenCalled()
  })

  test('an attribute that is no value written as it is, is left out and named', async () => {
    const { messages } = show('<Youtube src={`https://youtu.be/${document.cookie}`} />')
    await waitFor(() => expect(messages()).toContain('src\u00a0: Seules des valeurs'))
  })
})

describe('An exercise of the playground', () => {
  test('needs an id, and names the props its step does not take', async () => {
    const { messages } = show('<Expand expr="(x + 1)^2" coulour="red" />')
    await waitFor(() => expect(messages()).toContain('Expand ne prend pas coulour'))
    expect(messages()).toContain("Donnez un id à l'exercice")
  })

  test('is told when another exercise of the page has its id, whose answers it would share', async () => {
    const { messages } = show(
      '<Factor id="a" expr="x^2 - 1" />\n\n<Expand id="a" expr="(x + 1)^2" />',
    )
    await waitFor(() =>
      expect(messages()).toContain("Un autre exercice de la page a déjà l'id « a »"),
    )
  })

  test('keeps its answer in the browser, under the address of its page in the playground', async () => {
    show(
      '<MultipleChoice id="qcm" prompt="Combien font 1 + 1 ?" choices={{ a: "1", b: "2" }} answer="b" />',
    )
    expect(await screen.findByText('Combien font 1 + 1 ?')).toBeInTheDocument()
    ;(await screen.findByLabelText('2')).click()
    ;(await screen.findByRole('button', { name: 'Soumettre' })).click()
    await waitFor(() =>
      expect(JSON.parse(localStorage.getItem('/playground/test:qcm:0') ?? '[]')).toEqual([
        expect.objectContaining({ submitted: true, correct: true }),
      ]),
    )
  })
})
