import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { transformAsync } from '@solidjs/compiler'
import { plugin } from 'bun'
import { afterEach, expect } from 'bun:test'

/**
 * DOM globals for component tests.
 * Registered before anything imports `@solidjs/web` so its browser build sees `document`.
 */
const { fetch, Request, Response, Headers } = globalThis
GlobalRegistrator.register({ url: 'http://localhost/' })
// Keep Bun's networking: happy-dom's fetch enforces browser CORS rules on server calls.
Object.assign(globalThis, { fetch, Request, Response, Headers })

// happy-dom leaves an element empty for `textContent = 0`, where browsers write "0";
// Solid then finds no text node to update when the number changes.
for (const prototype of [Node.prototype, Element.prototype]) {
  const textContent = Object.getOwnPropertyDescriptor(prototype, 'textContent')!
  Object.defineProperty(prototype, 'textContent', {
    ...textContent,
    set(value: unknown) {
      // eslint-disable-next-line @typescript-eslint/no-base-to-string -- As the DOM's own setter converts it.
      textContent.set!.call(this, value == null ? value : String(value))
    },
  })
}

// happy-dom has no view transitions: run the update straight away, as browsers without them do.
const startViewTransition = (update?: () => void) => {
  update?.()
  const done = Promise.resolve()
  return { finished: done, ready: done, updateCallbackDone: done, skipTransition() {} }
}
if (!('startViewTransition' in document)) Object.assign(document, { startViewTransition })

/**
 * Compile Solid JSX with Solid's own compiler (Bun's built-in JSX transform is React-style).
 * Run tests with `--conditions=browser` so `solid-js`/`@solidjs/web` resolve to their client builds.
 */
plugin({
  name: 'solid-jsx',
  setup(build) {
    build.onLoad({ filter: /\.[jt]sx$/ }, async ({ path }) => {
      if (path.includes('/node_modules/')) return undefined
      const source = await Bun.file(path).text()
      const { code } = await transformAsync(source, {
        filename: path,
        generate: 'dom',
        dev: true,
        moduleName: '@solidjs/web',
      })
      return { contents: code, loader: path.endsWith('.tsx') ? 'ts' : 'js' }
    })
  },
})

const { default: _, ...matchers } = await import('@testing-library/jest-dom/matchers')
expect.extend(matchers)

// A failing jest-dom matcher prints its element, and Bun prints a happy-dom node by walking every object
// it reaches, the whole document and window included: once earlier files had filled the run, each failed
// check inside `waitFor` took seconds, and `Code.test.tsx` timed out. Print the markup instead.
// `toEqual` diffs ignore this and still walk the node: strip elements before comparing them.
Object.defineProperty(Node.prototype, Bun.inspect.custom, {
  value(this: Node) {
    return this instanceof Element ? this.outerHTML : this.nodeName
  },
})

const { cleanup } = await import('@solidjs/testing-library')
afterEach(() => {
  cleanup()
  localStorage.clear()
})

await import('./diagnostics.testing')
