import * as babel from '@babel/standalone'
import { GlobalRegistrator } from '@happy-dom/global-registrator'
import solidPlugin from '@solidjs/babel-plugin'
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { dedent } from 'es-toolkit/string'
import { createJavaScript, type Options } from '.'
import type { FinalOutput, Output, Transport } from '../types'
import { compile } from './compile'
import { createRuntime, type Done } from './frame'
import { createRequest } from './iframe'
import { createSolidCompiler } from './solid'

const solid = createSolidCompiler(babel, solidPlugin)

// Solid and React use the global `document`, as in the iframe: these tests share happy-dom's.
// Bun runs every test file in one process, so the globals only last as long as this file.
let modules: Record<string, unknown> = {}
const textContent = new Map<object, PropertyDescriptor>()
beforeAll(async () => {
  GlobalRegistrator.register()
  // happy-dom leaves an element empty for `textContent = 0`, where browsers write "0".
  for (const prototype of [Node.prototype, Element.prototype]) {
    const descriptor = Object.getOwnPropertyDescriptor(prototype, 'textContent')!
    textContent.set(prototype, descriptor)
    Object.defineProperty(prototype, 'textContent', {
      ...descriptor,
      set(value: unknown) {
        // eslint-disable-next-line @typescript-eslint/no-base-to-string -- As the DOM's own setter converts it.
        descriptor.set!.call(this, value == null ? value : String(value))
      },
    })
  }
  modules = {
    'https://esm.sh/solid-js?dev': await import('solid-js'),
    'https://esm.sh/@solidjs/web?dev': await import('@solidjs/web'),
    'https://esm.sh/react?dev': await import('react'),
    'https://esm.sh/react/jsx-dev-runtime?dev': await import('react/jsx-dev-runtime'),
    'https://esm.sh/react-dom?dev': await import('react-dom'),
    'https://esm.sh/react-dom/client?dev': await import('react-dom/client'),
  }
})
afterAll(async () => {
  for (const [prototype, descriptor] of textContent)
    Object.defineProperty(prototype, 'textContent', descriptor)
  await GlobalRegistrator.unregister()
})

const load = (url: string) =>
  url in modules ? Promise.resolve(modules[url]) : Promise.reject(new Error(`introuvable : ${url}`))

const transport: Transport<Options, Done> = (input, onOutput) => {
  const options = input.options ?? {}
  const compiled = compile(input.code, options.lang, {
    framework: options.framework,
    root: options.root,
    solid,
  })
  if ('error' in compiled) {
    onOutput({ id: input.id, status: 'done', error: compiled.error, stdout: '' })
    return () => undefined
  }
  document.body.innerHTML = options.html ?? ''
  const runtime = createRuntime(
    { setTimeout, clearTimeout, setInterval, clearInterval, window, document },
    load,
  )
  const request = createRequest(input, compiled, (ms) => `Arrêté après ${ms} ms`)
  void runtime.run(request, (message: { status: string }) => {
    if ('id' in message) onOutput(message as Output<Done>)
  })
  return () => undefined
}
const javascript = createJavaScript(transport)

const texts = (out: { elements?: { text: string }[] }) =>
  out.elements?.map((element) => element.text)

const SOLID_COUNTER = dedent /* tsx */ `
  import { createSignal } from 'solid-js'

  export function App() {
    const [count, setCount] = createSignal<number>(0)
    return <button onClick={() => setCount((c) => c + 1)}>{count()}</button>
  }
`

const REACT_FORM = dedent /* tsx */ `
  import { useState } from 'react'

  function App() {
    const [name, setName] = useState('')
    return (
      <>
        <input value={name} onChange={(e) => setName(e.target.value)} />
        <h1>Bonjour {name}</h1>
        <button onClick={() => setName(name.toUpperCase())}>Majuscules</button>
      </>
    )
  }
`

describe('compile', () => {
  test('compiles JSX without moving lines, and loads development builds', () => {
    for (const framework of ['solid', 'react'] as const) {
      const compiled = compile(SOLID_COUNTER, 'tsx', { framework, solid })
      if ('error' in compiled) throw new Error(compiled.error)
      const lines = compiled.code.split('\n')
      expect(lines).toHaveLength(SOLID_COUNTER.split('\n').length + 1)
      expect(lines[1]).toBe('')
      expect(compiled.imports.every((url) => url.endsWith('?dev'))).toBe(true)
    }
  })
})

describe('Solid', () => {
  test('mounts App and updates the page on a click', async () => {
    const options: Options = { lang: 'tsx', framework: 'solid', query: 'button' }
    expect(texts(await javascript.output(SOLID_COUNTER, options))).toEqual(['0'])
    const clicked = {
      ...options,
      actions: [
        { type: 'click', selector: 'button' },
        { type: 'click', selector: 'button' },
      ],
    } satisfies Options
    expect(texts(await javascript.output(SOLID_COUNTER, clicked))).toEqual(['2'])
  })

  test('mounts the root it is given, after the page HTML', async () => {
    const code = 'function Titre() {\n  return <h1>Bonjour</h1>\n}'
    const out = await javascript.output(code, {
      lang: 'jsx',
      framework: 'solid',
      root: 'Titre',
      html: '<p>avant</p>',
      query: 'body > *',
    })
    expect(out.error).toBeUndefined()
    expect(texts(out)).toEqual(['avant', 'Bonjour'])
  })

  test('asks for the root when the code defines none and mounts nothing', async () => {
    const out = await javascript.output('const x = <p />', { lang: 'jsx', framework: 'solid' })
    expect(out.error).toContain('définissez le composant App')
  })

  test('lets code that renders by itself do so', async () => {
    const code = dedent /* jsx */ `
      import { render } from '@solidjs/web'
      render(() => <p>seul</p>, document.body)
    `
    const out = await javascript.output(code, { lang: 'jsx', framework: 'solid', query: 'p' })
    expect(out.error).toBeUndefined()
    expect(texts(out)).toEqual(['seul'])
  })

  test("reports a component's error at the student's line", async () => {
    const code = 'function App() {\n  const o: any = null\n  return <p>{o.x}</p>\n}'
    // Solid halts and also hands the error to `reportError`, which the iframe's `error` listener takes;
    // here it would reach Bun. The halt lasts for the module: keep this test the last of Solid's.
    const reportError = globalThis.reportError
    globalThis.reportError = () => undefined
    const { error } = await javascript
      .output(code, { lang: 'tsx', framework: 'solid' })
      .finally(() => {
        globalThis.reportError = reportError
      })
    expect(error).toMatch(/^TypeError: [\s\S]*à la ligne 3/)
  })
})

describe('React', () => {
  test('mounts App, and updates the page when the student types and clicks', async () => {
    const options: Options = { lang: 'tsx', framework: 'react', query: 'h1' }
    expect(texts(await javascript.output(REACT_FORM, options))).toEqual(['Bonjour '])
    const typed = await javascript.output(REACT_FORM, {
      ...options,
      actions: [
        { type: 'type', selector: 'input', text: 'alice' },
        { type: 'click', selector: 'button' },
      ],
    })
    expect(typed.error).toBeUndefined()
    expect(texts(typed)).toEqual(['Bonjour ALICE'])
  })

  test("reports a component's error", async () => {
    const code = 'function App() {\n  throw new RangeError("trop grand")\n}'
    const { error } = await javascript.output(code, { lang: 'jsx', framework: 'react' })
    expect(error).toMatch(/^RangeError: trop grand/)
  })

  test('keeps printing in its preview, render after render, after the run', async () => {
    const code = dedent /* tsx */ `
      import { useState } from 'react'

      function App() {
        const [count, setCount] = useState(0)
        console.log('rendu', count)
        return (
          <button
            onClick={() => {
              let total = 0
              for (let i = 0; i < 1000; i++) total += i
              setCount(count + 1)
              if (count === 1) setTimeout(() => { throw new Error('après') })
            }}
          >
            {count}
          </button>
        )
      }
    `
    const outputs = javascript.run(code, {
      lang: 'tsx',
      framework: 'react',
      timeout: 0.05,
      preview: document.createElement('div'),
    })
    const next = async (): Promise<FinalOutput<Done>> => {
      for (;;) {
        const result = await outputs.next()
        if (result.done) throw new Error('the run stopped')
        if (result.value.status === 'done') return result.value
      }
    }
    const done = await next()
    expect(done).toMatchObject({ live: true, stdout: 'rendu 0\n' })
    expect(done.error).toBeUndefined()
    // Past the run's time, the click's loop must not be taken for an infinite one.
    await Bun.sleep(100)
    document.querySelector('button')!.click()
    const clicked = await next()
    expect(clicked.stdout).toBe('rendu 0\nrendu 1\n')
    expect(clicked.error).toBeUndefined()
    document.querySelector('button')!.click()
    expect((await next()).stdout).toBe('rendu 0\nrendu 1\nrendu 2\n')
    expect((await next()).error).toMatch(/^Error: après/)
    await outputs.return(undefined)
  })

  test('says which selector an action finds nothing for', async () => {
    const out = await javascript.output(REACT_FORM, {
      lang: 'tsx',
      framework: 'react',
      actions: [{ type: 'click', selector: '#absent' }],
    })
    expect(out.error).toContain('« #absent »')
  })
})

describe('expect', () => {
  const react = (code: string) => javascript.expect(code, { lang: 'tsx', framework: 'react' })

  test('clicks and types before checking the page', async () => {
    const checks = [
      react(REACT_FORM).dom('h1').toHaveText('Bonjour'),
      react(REACT_FORM).type('input', 'Alice').dom('h1').toHaveText('Bonjour Alice'),
      react(REACT_FORM)
        .type('input', 'Alice')
        .click('button')
        .dom('h1')
        .toHaveText('Bonjour ALICE'),
    ]
    for (const check of checks) expect(await check()).toEqual({ passed: true })
  })

  test('says what it did before a check that fails', async () => {
    const check = react(REACT_FORM)
      .type('input', 'Alice')
      .click('button')
      .click('button')
      .dom('h1')
      .toHaveText('Bonjour Bob')
    expect(await check()).toEqual({
      passed: false,
      message:
        "Après la saisie de « Alice » dans input et 2 clics sur button : h1 contient 'Bonjour ALICE', au lieu de 'Bonjour Bob'",
    })
  })
})
