import { render, waitFor } from '@solidjs/testing-library'
import { expect, test } from 'bun:test'
import { createStore } from 'solid-js'

await import('./exercise/test.components')
const { tex } = await import('./tex')

test('writes an expression again when it changes, not when a store replaces it with an equal one', async () => {
  let calls = 0
  const [store, setStore] = createStore({
    expr: {
      json: ['Add', 'x', 1] as unknown[],
      latex() {
        calls++
        return JSON.stringify(this.json)
      },
    },
  })
  render(() => <p>{tex`y = ${store.expr}`}</p>)
  await waitFor(() => expect(calls).toBe(1))

  setStore((s) => {
    s.expr.json = ['Add', 'x', 1]
  })
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(calls).toBe(1)

  setStore((s) => {
    s.expr.json = ['Add', 'x', 2]
  })
  await waitFor(() => expect(calls).toBe(2))
})

test('writes a formula at once when nothing in it has to be computed', () => {
  const { container } = render(() => <p>{tex`y = a${2}x^2`}</p>)
  expect(container.textContent).toContain('y')
})
