import { render, screen, waitFor } from '@solidjs/testing-library'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { ClientOnly, RendersWhenNear } from './ClientOnly'
import { PageRecorder } from './Meta'

/** Stands for the browser's observer: `reach` brings every observed element near the screen. */
class FakeObserver {
  static observers: FakeObserver[] = []
  elements: Element[] = []
  constructor(private callback: IntersectionObserverCallback) {
    FakeObserver.observers.push(this)
  }
  observe(element: Element) {
    this.elements.push(element)
  }
  disconnect() {
    this.elements = []
  }
  static reach() {
    for (const observer of FakeObserver.observers) {
      const entries = observer.elements.map(
        (target) => ({ target, isIntersecting: true }) as IntersectionObserverEntry,
      )
      if (entries.length > 0)
        observer.callback(entries, observer as unknown as IntersectionObserver)
    }
  }
}

const original = globalThis.IntersectionObserver
beforeEach(() => {
  FakeObserver.observers = []
  globalThis.IntersectionObserver = FakeObserver as unknown as typeof IntersectionObserver
})
afterEach(() => {
  globalThis.IntersectionObserver = original
  history.replaceState(null, '', location.pathname)
})

const Exercise = () => (
  <RendersWhenNear value={true}>
    <ClientOnly fallback={<p>placeholder</p>} whenNear>
      <p>exercise</p>
      <ClientOnly fallback={<p>inner placeholder</p>} whenNear>
        <p>step of the sequence</p>
      </ClientOnly>
    </ClientOnly>
  </RendersWhenNear>
)

describe('ClientOnly whenNear', () => {
  test('a student sees an exercise far down the page once they scroll near it, with all its steps', async () => {
    render(() => <Exercise />)
    await waitFor(() => expect(FakeObserver.observers).toHaveLength(1))
    expect(screen.queryByText('exercise')).toBeNull()
    expect(screen.getByText('placeholder')).toBeTruthy()

    FakeObserver.reach()
    await screen.findByText('exercise')
    expect(screen.getByText('step of the sequence')).toBeTruthy()
    expect(screen.queryByText('placeholder')).toBeNull()
  })

  test('a link to an exercise shows it at once, so that the page can scroll to it', async () => {
    history.replaceState(null, '', '#exercise-norm')
    render(() => <Exercise />)
    await screen.findByText('step of the sequence')
    expect(FakeObserver.observers).toHaveLength(0)
  })

  test('outside a page, as in a step on its own, the exercise shows at once', async () => {
    render(() => (
      <ClientOnly fallback={<p>placeholder</p>} whenNear>
        <p>exercise</p>
      </ClientOnly>
    ))
    expect((await screen.findByText('exercise')).textContent).toBe('exercise')
  })

  test("listing a page's exercises renders them all without scrolling", async () => {
    const recorder = { meta: () => {}, sequence: () => {} }
    render(() => (
      <PageRecorder value={recorder}>
        <Exercise />
      </PageRecorder>
    ))
    expect((await screen.findByText('step of the sequence')).textContent).toBe(
      'step of the sequence',
    )
  })
})
