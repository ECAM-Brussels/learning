import { render, screen, waitFor } from '@solidjs/testing-library'
import { afterEach, expect, spyOn, test } from 'bun:test'
import { createMemoryStore, PagePreview, type PageReading } from './Preview'
import type { FromFrame } from './protocol'

const page: PageReading = {
  ready: () => true,
  reading: () => false,
  code: () => undefined,
  nodes: () => [],
  issues: () => [],
  declarations: () => ({}),
}

const scrollBy = spyOn(window, 'scrollBy').mockImplementation(() => undefined)
afterEach(() => void scrollBy.mockClear())

/** An example whose top is at `top` in the window, and the height its page gives the frame, as the frame sends it. */
async function showExample(top: number) {
  render(() => <PagePreview page={page} store={createMemoryStore()} url="/example" grow />)
  const frame = screen.getByTitle<HTMLIFrameElement>('Aperçu de la page')
  // happy-dom has no layout: the example is as tall as its frame.
  frame.parentElement!.parentElement!.getBoundingClientRect = () =>
    new DOMRect(0, top, 600, parseFloat(frame.style.height))
  const { port1, port2 } = new MessageChannel()
  window.dispatchEvent(
    new MessageEvent('message', {
      data: { type: 'ready' },
      origin: 'null',
      source: frame.contentWindow,
      ports: [port2],
    }),
  )
  return async (height: number) => {
    const message: FromFrame = { type: 'size', height }
    port1.postMessage(message)
    await waitFor(() => expect(frame.style.height).toBe(`${height}px`))
  }
}

test('what a student reads stays in place while an example above it loads', async () => {
  const grow = await showExample(-1000)
  await grow(300)
  expect(scrollBy).toHaveBeenLastCalledWith({ top: 300, behavior: 'instant' })
  await grow(250)
  expect(scrollBy).toHaveBeenLastCalledWith({ top: -50, behavior: 'instant' })
})

test('the page does not scroll by itself when an example on the screen, or below it, loads', async () => {
  const grow = await showExample(200)
  await grow(300)
  expect(scrollBy).not.toHaveBeenCalled()
})
