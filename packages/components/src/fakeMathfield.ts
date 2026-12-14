import { mock } from 'bun:test'

// mathlive's browser build does not run in happy-dom (and Bun resolves its SSR build):
// stand in with an element offering the part of its API the fields use.
// Registered once, by whichever test file imports this first.
export class FakeMathfield extends HTMLElement {
  #value = ''
  setValues: string[] = []
  locked: Record<string, boolean> = {}
  get value() {
    return this.#value
  }
  set value(value: string) {
    this.#value = value
  }
  getValue() {
    return this.#value
  }
  setValue(value: string) {
    this.setValues.push(value)
    this.#value = value
  }
  getPromptValue(id: string) {
    return new RegExp(`\\\\placeholder\\[${id}\\]\\{([^}]*)\\}`).exec(this.#value)?.[1] ?? ''
  }
  // As mathlive's, the prompts exist once the element is in the document, which it announces.
  connectedCallback() {
    queueMicrotask(() => {
      if (this.isConnected) this.dispatchEvent(new Event('mount'))
    })
  }
  setPromptValue(id: string, content: string) {
    this.#value = this.#value.replace(
      new RegExp(`(\\\\placeholder\\[${id}\\]\\{)[^}]*\\}`),
      (_, start: string) => `${start}${content}}`,
    )
  }
  setPromptState(id: string, _state: unknown, locked: boolean) {
    if (this.isConnected) this.locked[id] = locked
  }
}
customElements.define('math-field', FakeMathfield)
await mock.module('mathlive', () => ({}))
