import { fireEvent, render, waitFor } from '@solidjs/testing-library'
import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test'
import type { RevealApi } from 'reveal.js'
import { flush } from 'solid-js'
import type { AnnotationBackend, DeckAnnotations, SessionEvent, Stroke } from './Annotations'

let search = ''
await mock.module('@solidjs/router', () => ({
  useLocation: () => ({ pathname: '/slides', search }),
}))
afterEach(() => {
  search = ''
})

const { Deck } = await import('./Deck')
const { AnnotationsContext, touches } = await import('./Annotations')
const { Meta } = await import('./Meta')

/** An async iterable that yields what is pushed to it. */
function channel<T>() {
  const queue: T[] = []
  let wake = () => {}
  return {
    push(value: T) {
      queue.push(value)
      wake()
    },
    async *[Symbol.asyncIterator]() {
      for (;;) {
        if (queue.length === 0) await new Promise<void>((resolve) => (wake = resolve))
        yield queue.shift()!
      }
    },
  }
}

const session = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Groupe A',
  created: '2026-12-03T09:00:00.000Z',
}

function fakeBackend(state: Omit<DeckAnnotations, 'email'> & { email?: string | null }) {
  const deck = channel<DeckAnnotations>()
  const events = channel<SessionEvent>()
  deck.push({ email: null, ...state })
  const backend = {
    watchDeck: mock(() => deck),
    watchSession: mock(() => events),
    createSession: mock(async () => session.id),
    setLive: mock(async () => {}),
    setSlide: mock(async () => {}),
    drawing: mock(async () => {}),
    addStroke: mock(async () => {}),
    removeStrokes: mock(async () => {}),
    restoreStrokes: mock(async () => {}),
  } satisfies AnnotationBackend
  return { backend, deck, events }
}

const stroke = (id: string, points: Stroke['points'], slide = '0.0'): Stroke => ({
  id,
  slide,
  tool: 'pen',
  color: '#23373b',
  width: 6,
  points,
})

async function renderDeck(backend: AnnotationBackend) {
  let deck: RevealApi | undefined
  const result = render(() => (
    <AnnotationsContext value={backend}>
      <Deck teachers="prof@ecam.be" onReady={(d) => (deck = d)}>
        <Deck.Slide title="Un">Premier</Deck.Slide>
        <Deck.Slide title="Deux">Second</Deck.Slide>
      </Deck>
    </AnnotationsContext>
  ))
  await waitFor(() => expect(deck).toBeDefined(), { timeout: 5000 })
  const svg = () => result.container.querySelector<SVGSVGElement>('svg[data-annotations]')
  await waitFor(() => expect(svg()).not.toBeNull())
  // happy-dom lays nothing out: the slide fills 1280 by 720 pixels from the origin.
  svg()!.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1280, height: 720 }) as DOMRect
  const captured = new Set<number>()
  svg()!.setPointerCapture = (id) => captured.add(id)
  svg()!.releasePointerCapture = (id) => captured.delete(id)
  svg()!.hasPointerCapture = (id) => captured.has(id)
  const paths = () => svg()!.querySelectorAll('path').length
  return { ...result, deck: deck!, svg: () => svg()!, paths }
}

const draw = (svg: SVGSVGElement, points: [number, number][]) => {
  const at = ([clientX, clientY]: [number, number]) => ({
    clientX,
    clientY,
    pointerId: 1,
    isPrimary: true,
    pointerType: 'mouse',
  })
  fireEvent.pointerDown(svg, at(points[0]!))
  flush()
  for (const point of points.slice(1)) fireEvent.pointerMove(svg, at(point))
  fireEvent.pointerUp(svg, at(points.at(-1)!))
}

describe('Annotations', () => {
  test("shows students the live session's strokes as they come, without tools", async () => {
    const { backend, events } = fakeBackend({
      canDraw: false,
      sessions: [{ ...session, presenter: 'prof@ecam.be' }],
    })
    const { getByText, queryByLabelText, paths } = await renderDeck(backend)
    await waitFor(() => expect(backend.watchSession).toHaveBeenCalledWith(session.id))
    events.push({
      type: 'snapshot',
      strokes: [
        stroke('a', [
          [10, 10, 0.5],
          [50, 50, 0.5],
        ]),
      ],
      presenter: 'prof@ecam.be',
      slide: null,
    })
    await waitFor(() => expect(paths()).toBe(1))
    events.push({
      type: 'progress',
      stroke: stroke('b', [
        [100, 100, 0.5],
        [120, 90, 0.5],
      ]),
    })
    await waitFor(() => expect(paths()).toBe(2))
    events.push({
      type: 'add',
      stroke: stroke('b', [
        [100, 100, 0.5],
        [120, 90, 0.5],
        [130, 80, 0.5],
      ]),
    })
    events.push({ type: 'add', stroke: stroke('c', [[10, 10, 0.5]], '1.0') })
    await waitFor(() => expect(paths()).toBe(2))
    events.push({ type: 'remove', ids: ['a'] })
    await waitFor(() => expect(paths()).toBe(1))
    expect(getByText('Groupe A')).toBeTruthy()
    expect(queryByLabelText('Stylo')).toBeNull()
  })

  test('joins the only session, even once it has ended', async () => {
    const { backend } = fakeBackend({ canDraw: false, sessions: [{ ...session, presenter: null }] })
    await renderDeck(backend)
    await waitFor(() => expect(backend.watchSession).toHaveBeenCalledWith(session.id))
  })

  test('joins a session created while the page is open', async () => {
    const { backend, deck } = fakeBackend({ canDraw: false, sessions: [] })
    // Without a session, a student has no layer to wait for: wait for the deck instead.
    let ready = false
    render(() => (
      <AnnotationsContext value={backend}>
        <Deck teachers="prof@ecam.be" onReady={() => (ready = true)}>
          <Deck.Slide title="Un">Premier</Deck.Slide>
        </Deck>
      </AnnotationsContext>
    ))
    await waitFor(() => expect(ready).toBe(true), { timeout: 5000 })
    await waitFor(() => expect(backend.watchDeck).toHaveBeenCalled())
    expect(backend.watchSession).not.toHaveBeenCalled()
    deck.push({
      canDraw: false,
      email: null,
      sessions: [{ ...session, presenter: 'prof@ecam.be' }],
    })
    await waitFor(() => expect(backend.watchSession).toHaveBeenCalledWith(session.id))
  })

  test("lets a deck that lists no teachers take its course's", async () => {
    const { backend } = fakeBackend({ canDraw: false, sessions: [] })
    let ready = 0
    render(() => (
      <AnnotationsContext value={backend}>
        <Deck id="alone" onReady={() => ready++}>
          <Deck.Slide title="Un">Premier</Deck.Slide>
        </Deck>
        <Meta title="Cours" teachers="prof@ecam.be">
          <Meta title="Page">
            <Deck id="inherits" onReady={() => ready++}>
              <Deck.Slide title="Un">Premier</Deck.Slide>
            </Deck>
          </Meta>
        </Meta>
      </AnnotationsContext>
    ))
    await waitFor(() => expect(ready).toBe(2), { timeout: 5000 })
    await waitFor(() => expect(backend.watchDeck).toHaveBeenCalled())
    expect(backend.watchDeck.mock.calls).toEqual([[{ url: '/slides', deck: 'inherits' }]] as never)
  })

  test('picks none of several past sessions on its own', async () => {
    const other = { ...session, id: '00000000-0000-4000-8000-000000000002', name: 'Groupe B' }
    const { backend } = fakeBackend({
      canDraw: false,
      sessions: [
        { ...session, presenter: null },
        { ...other, presenter: null },
      ],
    })
    const { getByText } = await renderDeck(backend)
    await waitFor(() => expect(getByText('Séances')).toBeTruthy())
    expect(backend.watchSession).not.toHaveBeenCalled()
  })

  test("follows the presenter's slide, unless told not to", async () => {
    const { backend, events } = fakeBackend({
      canDraw: false,
      sessions: [{ ...session, presenter: 'prof@ecam.be' }],
    })
    const { deck, getByText, getByLabelText } = await renderDeck(backend)
    await waitFor(() => expect(backend.watchSession).toHaveBeenCalled())
    events.push({ type: 'snapshot', strokes: [], presenter: 'prof@ecam.be', slide: { h: 1, v: 0 } })
    await waitFor(() => expect(deck.getIndices().h).toBe(1))
    fireEvent.click(getByText('Groupe A'))
    flush()
    fireEvent.click(getByLabelText('Suivre la présentation'))
    flush()
    events.push({ type: 'slide', slide: { h: 0, v: 0 } })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(deck.getIndices().h).toBe(1)
  })

  test("follows the presenter's other device without sending its moves back", async () => {
    const { backend, events } = fakeBackend({
      canDraw: true,
      email: 'prof@ecam.be',
      sessions: [{ ...session, presenter: 'prof@ecam.be' }],
    })
    const { deck } = await renderDeck(backend)
    await waitFor(() => expect(backend.watchSession).toHaveBeenCalled())
    events.push({ type: 'snapshot', strokes: [], presenter: 'prof@ecam.be', slide: null })
    await new Promise((resolve) => setTimeout(resolve, 20))

    deck.slide(1, 0)
    await waitFor(() => expect(backend.setSlide).toHaveBeenCalledTimes(1))
    const [, position, device] = backend.setSlide.mock.calls[0] as unknown as [
      string,
      unknown,
      string,
    ]
    // Strictly: the client refuses to send `f: undefined`, which reveal.js gives on a slide without fragments.
    expect(position).toStrictEqual({ h: 1, v: 0 })
    expect(device).toBeString()

    events.push({ type: 'slide', slide: { h: 0, v: 0 }, device: crypto.randomUUID() })
    await waitFor(() => expect(deck.getIndices().h).toBe(0))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(backend.setSlide).toHaveBeenCalledTimes(1)

    // Its own move, coming back late, must not pull it back from where it went since.
    deck.slide(1, 0)
    await waitFor(() => expect(backend.setSlide).toHaveBeenCalledTimes(2))
    events.push({ type: 'slide', slide: { h: 0, v: 0 }, device })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(deck.getIndices().h).toBe(1)
  })

  test('offers no tool until a session is picked, nor starts one on its own', async () => {
    const { backend } = fakeBackend({
      canDraw: true,
      email: 'prof@ecam.be',
      sessions: [
        { ...session, presenter: null },
        { ...session, id: '00000000-0000-4000-8000-000000000002', presenter: null },
      ],
    })
    const { getByLabelText } = await renderDeck(backend)
    for (const tool of ['Stylo', 'Surligneur', 'Gomme']) {
      expect(getByLabelText(tool)).toBeDisabled()
      fireEvent.click(getByLabelText(tool))
    }
    flush()
    expect(getByLabelText('Stylo')).toHaveAttribute('aria-pressed', 'false')
    expect(backend.createSession).not.toHaveBeenCalled()
  })

  test('starts a live session created from the menu, and saves what the annotator draws', async () => {
    const {
      backend,
      deck: deckState,
      events,
    } = fakeBackend({
      canDraw: true,
      email: 'prof@ecam.be',
      sessions: [],
    })
    const { getByLabelText, getByText, svg, paths } = await renderDeck(backend)
    fireEvent.click(getByText('Séances'))
    flush()
    fireEvent.click(getByText('Créer'))
    await waitFor(() => expect(backend.setLive).toHaveBeenCalled())
    expect(backend.createSession).toHaveBeenCalledWith(
      { url: '/slides', deck: '' },
      expect.stringMatching(/^Séance du /),
    )
    expect((backend.setLive.mock.calls[0] as unknown[]).slice(0, 3)).toStrictEqual([
      session.id,
      true,
      { h: 0, v: 0 },
    ])
    deckState.push({
      canDraw: true,
      email: 'prof@ecam.be',
      sessions: [{ ...session, presenter: 'prof@ecam.be' }],
    })
    await waitFor(() => expect(backend.watchSession).toHaveBeenCalledWith(session.id))
    events.push({ type: 'snapshot', strokes: [], presenter: 'prof@ecam.be', slide: null })
    await waitFor(() => expect(getByLabelText('Stylo')).toBeEnabled())
    fireEvent.click(getByLabelText('Stylo'))
    flush()
    expect(getByLabelText('Stylo')).toHaveAttribute('aria-pressed', 'true')

    draw(svg(), [
      [100, 100],
      [200, 150],
      [300, 120],
    ])
    await waitFor(() => expect(paths()).toBe(1))
    await waitFor(() => expect(backend.addStroke).toHaveBeenCalled())
    const [id, saved] = backend.addStroke.mock.calls[0]! as unknown as [string, Stroke]
    expect(id).toBe(session.id)
    expect(saved).toMatchObject({ slide: '0.0', tool: 'pen', color: '#23373b', width: 6 })
    expect(saved.points.map(([x, y]) => [x, y])).toEqual([
      [100, 100],
      [200, 150],
      [300, 120],
    ])

    fireEvent.click(getByLabelText('Annuler'))
    await waitFor(() => expect(paths()).toBe(0))
    await waitFor(() => expect(backend.removeStrokes).toHaveBeenCalledWith(session.id, [saved.id]))
    fireEvent.click(getByLabelText('Rétablir'))
    await waitFor(() => expect(paths()).toBe(1))
    await waitFor(() => expect(backend.restoreStrokes).toHaveBeenCalledWith(session.id, [saved.id]))

    fireEvent.click(getByLabelText('Gomme'))
    flush()
    // Picked while the redo is still saving, it must not wait for it.
    expect(getByLabelText('Gomme')).toHaveAttribute('aria-pressed', 'true')
    draw(svg(), [
      [500, 500],
      [205, 148],
    ])
    await waitFor(() => expect(paths()).toBe(0))
    await waitFor(() => expect(backend.removeStrokes).toHaveBeenCalledTimes(2))

    fireEvent.click(getByLabelText('Aucune annotation'))
    await waitFor(() => expect(getByLabelText('Gomme')).toBeDisabled())
    expect(getByLabelText('Gomme')).toHaveAttribute('aria-pressed', 'false')
  })

  test('takes back a stroke that could not be saved, and the undo it allowed', async () => {
    const { backend, events } = fakeBackend({
      canDraw: true,
      email: 'prof@ecam.be',
      sessions: [{ ...session, presenter: 'prof@ecam.be' }],
    })
    backend.addStroke.mockImplementation(async () => {
      throw new Error('hors ligne')
    })
    const error = console.error
    console.error = () => {}
    try {
      const { getByLabelText, svg, paths } = await renderDeck(backend)
      await waitFor(() => expect(backend.watchSession).toHaveBeenCalled())
      events.push({ type: 'snapshot', strokes: [], presenter: 'prof@ecam.be', slide: null })
      fireEvent.click(getByLabelText('Stylo'))
      flush()
      draw(svg(), [
        [100, 100],
        [200, 150],
      ])
      await waitFor(() => expect(backend.addStroke).toHaveBeenCalled())
      await waitFor(() => expect(paths()).toBe(0))
      await waitFor(() => expect(getByLabelText('Annuler')).toBeDisabled())
    } finally {
      console.error = error
    }
  })

  test('keeps a drawing gesture from the context menu, swipes, other buttons and a resting palm', async () => {
    const { backend, events } = fakeBackend({
      canDraw: true,
      email: 'prof@ecam.be',
      sessions: [{ ...session, presenter: 'prof@ecam.be' }],
    })
    const { container, getByLabelText, svg } = await renderDeck(backend)
    await waitFor(() => expect(backend.watchSession).toHaveBeenCalled())
    events.push({ type: 'snapshot', strokes: [], presenter: 'prof@ecam.be', slide: null })
    const root = container.querySelector<HTMLElement>('.reveal')!
    const menu = () => {
      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
      root.dispatchEvent(event)
      return event.defaultPrevented
    }
    expect(svg()).not.toHaveAttribute('data-prevent-swipe')
    expect(menu()).toBe(false)

    fireEvent.click(getByLabelText('Stylo'))
    flush()
    expect(svg()).toHaveAttribute('data-prevent-swipe')
    expect(menu()).toBe(true)

    const at = (pointerId: number, pointerType: string, [clientX, clientY]: [number, number]) => ({
      clientX,
      clientY,
      pointerId,
      pointerType,
      isPrimary: true,
    })
    fireEvent.pointerDown(svg(), { ...at(1, 'mouse', [100, 100]), button: 2 })
    fireEvent.pointerUp(svg(), { ...at(1, 'mouse', [100, 100]), button: 2 })
    expect(svg().hasPointerCapture(1)).toBe(false)

    fireEvent.pointerDown(svg(), at(1, 'pen', [100, 100]))
    flush()
    fireEvent.pointerDown(svg(), at(2, 'touch', [600, 600]))
    fireEvent.pointerMove(svg(), at(2, 'touch', [650, 600]))
    fireEvent.pointerMove(svg(), at(1, 'pen', [200, 150]))
    fireEvent.pointerUp(svg(), at(2, 'touch', [650, 600]))
    fireEvent.pointerUp(svg(), at(1, 'pen', [200, 150]))
    await waitFor(() => expect(backend.addStroke).toHaveBeenCalledTimes(1))
    const [, saved] = backend.addStroke.mock.calls[0]! as unknown as [string, Stroke]
    expect(saved.points.map(([x, y]) => [x, y])).toEqual([
      [100, 100],
      [200, 150],
    ])

    fireEvent.click(getByLabelText('Stylo'))
    flush()
    expect(svg()).not.toHaveAttribute('data-prevent-swipe')
    expect(menu()).toBe(false)
  })

  test("shows strokes at once and keeps showing others' while a slow connection saves them", async () => {
    const { backend, events } = fakeBackend({
      canDraw: true,
      email: 'prof@ecam.be',
      sessions: [{ ...session, presenter: 'prof@ecam.be' }],
    })
    const saving: (() => void)[] = []
    backend.addStroke.mockImplementation(() => new Promise<void>((resolve) => saving.push(resolve)))
    const { getByLabelText, svg, paths } = await renderDeck(backend)
    await waitFor(() => expect(backend.watchSession).toHaveBeenCalled())
    events.push({ type: 'snapshot', strokes: [], presenter: 'prof@ecam.be', slide: null })
    await waitFor(() => expect(getByLabelText('Stylo')).toBeEnabled())
    fireEvent.click(getByLabelText('Stylo'))
    flush()
    draw(svg(), [
      [100, 100],
      [200, 150],
    ])
    flush()
    expect(paths()).toBe(1)
    draw(svg(), [
      [300, 300],
      [400, 350],
    ])
    flush()
    expect(paths()).toBe(2)
    events.push({ type: 'add', stroke: stroke('other', [[10, 10, 0.5]]) })
    events.push({ type: 'progress', stroke: stroke('drawing', [[20, 20, 0.5]]) })
    await waitFor(() => expect(paths()).toBe(4))
    // Each save waits for the one before, so that an undo can't reach the server before its stroke.
    saving.shift()!()
    await waitFor(() => expect(saving).toHaveLength(1))
    saving.shift()!()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(paths()).toBe(4)
  })

  test('ignores progress that arrives late, after the stroke or an older one', async () => {
    const { backend, events } = fakeBackend({
      canDraw: false,
      sessions: [{ ...session, presenter: 'prof@ecam.be' }],
    })
    const { svg, paths } = await renderDeck(backend)
    await waitFor(() => expect(backend.watchSession).toHaveBeenCalled())
    const long = stroke('a', [
      [10, 10, 0.5],
      [50, 50, 0.5],
      [90, 20, 0.5],
    ])
    events.push({ type: 'snapshot', strokes: [], presenter: 'prof@ecam.be', slide: null })
    events.push({ type: 'progress', stroke: long })
    events.push({ type: 'progress', stroke: { ...long, points: long.points.slice(0, 2) } })
    await waitFor(() => expect(paths()).toBe(1))
    const shown = svg().querySelector('path')!.getAttribute('d')
    events.push({ type: 'add', stroke: long })
    events.push({ type: 'progress', stroke: { ...long, points: long.points.slice(0, 2) } })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(paths()).toBe(1)
    expect(svg().querySelector('path')!.getAttribute('d')).toBe(shown)
  })

  test('opens the PDF version with the session picked in the menu', async () => {
    const { backend } = fakeBackend({
      canDraw: false,
      sessions: [
        { ...session, presenter: null },
        {
          ...session,
          id: '00000000-0000-4000-8000-000000000002',
          name: 'Groupe B',
          presenter: null,
        },
      ],
    })
    const open = spyOn(window, 'open').mockImplementation(() => null)
    try {
      const { getByLabelText, getByText } = await renderDeck(backend)
      fireEvent.click(getByLabelText('Version PDF'))
      fireEvent.click(getByText('Séances'))
      flush()
      fireEvent.click(getByText('Groupe B').closest('label')!.querySelector('input')!)
      flush()
      fireEvent.click(getByLabelText('Version PDF'))
      fireEvent.click(getByLabelText('Aucune annotation'))
      flush()
      fireEvent.click(getByLabelText('Version PDF'))
      expect(open.mock.calls.map(([url]) => url)).toEqual([
        '/slides?print=',
        '/slides?print=&session=00000000-0000-4000-8000-000000000002',
        '/slides?print=&session=',
      ])
    } finally {
      open.mockRestore()
    }
  })

  test("prints the deck alone, one page per slide, with the strokes of the URL's session", async () => {
    search = `?print=&session=${session.id}`
    const { backend, events } = fakeBackend({
      canDraw: true,
      email: 'prof@ecam.be',
      sessions: [
        { ...session, presenter: 'prof@ecam.be' },
        { ...session, id: '00000000-0000-4000-8000-000000000002', presenter: null },
      ],
    })
    render(() => (
      <AnnotationsContext value={backend}>
        <Deck teachers="prof@ecam.be">
          <Deck.Slide title="Un">Premier</Deck.Slide>
          <Deck.Stack>
            <Deck.Slide title="Deux">Second</Deck.Slide>
            <Deck.Slide title="Trois">Troisième</Deck.Slide>
          </Deck.Stack>
        </Deck>
      </AnnotationsContext>
    ))
    const pages = () => Array.from(document.querySelectorAll<HTMLElement>('.pdf-page'))
    await waitFor(() => expect(pages()).toHaveLength(3), { timeout: 5000 })
    await waitFor(() => expect(backend.watchSession).toHaveBeenCalledWith(session.id))
    events.push({
      type: 'snapshot',
      strokes: [stroke('a', [[10, 10, 0.5]], '0.0'), stroke('b', [[20, 20, 0.5]], '1.1')],
      presenter: 'prof@ecam.be',
      slide: { h: 1, v: 0 },
    })
    const strokesOn = (page: HTMLElement) =>
      page.querySelectorAll('svg[data-annotations] path').length
    await waitFor(() => expect(pages().map(strokesOn)).toEqual([1, 0, 1]))
    expect(pages()[2]!.textContent).toContain('Troisième')
    // Out of the page's layout, without the tools or the deck's buttons.
    const printed = document.querySelector('body > [data-deck-print]')!
    expect(printed.textContent).toContain('Imprimer')
    expect(document.querySelector('[data-annotations-toolbar]')).toBeNull()
    expect(document.querySelector('[aria-label="Version PDF"]')).toBeNull()
  })

  test('erases the strokes the eraser touches', () => {
    const line = stroke('a', [
      [0, 0, 0.5],
      [100, 0, 0.5],
    ])
    expect(touches(line, [50, 12, 0.5])).toBe(true)
    expect(touches(line, [50, 20, 0.5])).toBe(false)
    expect(touches(line, [-12, 0, 0.5])).toBe(true)
  })
})
