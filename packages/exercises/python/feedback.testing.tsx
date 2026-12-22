import { render, waitFor } from '@solidjs/testing-library'
import type { JSX } from '@solidjs/web/jsx-runtime'
import { expect } from 'bun:test'

/** What a student who submitted `code` reads under the exercise, once its checks have run. */
export async function showFeedback(
  id: string,
  exercise: () => JSX.Element,
  code: string,
  until: string,
) {
  localStorage.setItem(`/:${id}:0`, JSON.stringify([{ state: { code }, submitted: true }]))
  const { container, unmount } = render(exercise)
  await waitFor(() => expect(container.textContent).toContain(until), { timeout: 60_000 })
  const text = container.textContent
  unmount()
  return text
}
