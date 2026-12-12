import * as babel from '@babel/standalone'
import { GlobalRegistrator } from '@happy-dom/global-registrator'
import solidPlugin from '@solidjs/babel-plugin'
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test'
import { dedent } from 'es-toolkit/string'
import { createJavaScript, type Options } from '.'
import type { Check } from '../python/expect'
import type { FinalOutput, Output, Transport } from '../types'
import { compile } from './compile'
import { createRuntime, type Done } from './frame'
import { createRequest } from './iframe'
import { createSolidCompiler } from './solid'

const solid = createSolidCompiler(babel, solidPlugin)

// A check that holds calls waits for the page to settle after each step, 350 ms at least.
setDefaultTimeout(60_000)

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

type Article = { id: number; titre: string; rayon: string }

/** The shop's server of the async exercises: its source runs in the frame, so it uses nothing outside. */
const createApi = () => {
  const articles: Article[] = [
    { id: 1, titre: 'Pâtes', rayon: 'epicerie' },
    { id: 2, titre: 'Riz', rayon: 'epicerie' },
    { id: 3, titre: 'Lentilles', rayon: 'epicerie' },
    { id: 4, titre: 'Yaourts', rayon: 'frais' },
  ]
  return {
    listerArticles: (rayon: string) => articles.filter((article) => article.rayon === rayon),
    ajouterArticle: (article: Omit<Article, 'id'>) => {
      const saved = { id: articles.length + 1, ...article }
      articles.push(saved)
      return saved
    },
  }
}

const SOLID_SHOP = dedent /* tsx */ `
  import { action, createOptimisticStore, createSignal, Errored, For, isPending, Loading, refresh, Show } from 'solid-js'
  import { api } from './api'

  type Rayon = 'epicerie' | 'frais'
  type Article = { id: number; titre: string; rayon: Rayon }

  function App() {
    const [rayon, setRayon] = createSignal<Rayon>('epicerie')
    const [articles, setArticles] = createOptimisticStore<Article[]>(
      async () => api.listerArticles(rayon()),
      [],
    )
    const [erreur, setErreur] = createSignal('')
    const ajouter = action(async function* (titre: string) {
      setArticles((liste) => {
        liste.push({ id: 0, titre, rayon: rayon() })
      })
      yield api.ajouterArticle({ titre, rayon: rayon() })
      refresh(articles)
    })
    function envoyer(event: SubmitEvent) {
      event.preventDefault()
      const form = event.currentTarget as HTMLFormElement
      const titre = String(new FormData(form).get('titre'))
      setErreur('')
      ajouter(titre).catch(() => setErreur("L'ajout a échoué"))
    }
    return (
      <Errored fallback={<p role="alert">Impossible de charger la liste</p>}>
        <nav>
          <button id="epicerie" onClick={() => setRayon('epicerie')}>Épicerie</button>
          <button id="frais" onClick={() => setRayon('frais')}>Frais</button>
        </nav>
        <Loading fallback={<p class="chargement">Chargement…</p>}>
          <h2>{articles.length} articles</h2>
          <ul aria-busy={isPending(() => articles.length) ? 'true' : undefined}>
            <For each={articles}>{(article) => <li>{article.titre}</li>}</For>
          </ul>
        </Loading>
        <form onSubmit={envoyer}>
          <input name="titre" />
          <button type="submit">Ajouter</button>
        </form>
        <Show when={erreur()}><p role="alert">{erreur()}</p></Show>
      </Errored>
    )
  }
`

const REACT_SHOP = dedent /* tsx */ `
  import { Component, Suspense, startTransition, use, useOptimistic, useState, useTransition } from 'react'
  import { api } from './api'

  type Article = { id: number; titre: string; rayon: string }

  const listes = new Map<string, Promise<Article[]>>()
  function articlesDe(rayon: string, version: number) {
    const cle = rayon + ':' + version
    if (!listes.has(cle)) listes.set(cle, api.listerArticles(rayon))
    return listes.get(cle)!
  }

  class Erreur extends Component<{ children: React.ReactNode }, { erreur: boolean }> {
    state = { erreur: false }
    static getDerivedStateFromError() {
      return { erreur: true }
    }
    render() {
      return this.state.erreur ? <p role="alert">Impossible de charger la liste</p> : this.props.children
    }
  }

  function Liste(props: { rayon: string; version: number; enCours: boolean; recharger: () => void }) {
    const articles = use(articlesDe(props.rayon, props.version))
    const [affiches, ajouterAffiche] = useOptimistic(articles, (liste, titre: string) => [
      ...liste,
      { id: 0, titre, rayon: props.rayon },
    ])
    const [erreur, setErreur] = useState('')
    async function ajouter(form: FormData) {
      const titre = String(form.get('titre'))
      setErreur('')
      ajouterAffiche(titre)
      try {
        await api.ajouterArticle({ titre, rayon: props.rayon })
        startTransition(() => props.recharger())
      } catch {
        setErreur("L'ajout a échoué")
      }
    }
    return (
      <>
        <h2>{affiches.length} articles</h2>
        <ul aria-busy={props.enCours}>
          {affiches.map((article) => <li key={article.id}>{article.titre}</li>)}
        </ul>
        <form action={ajouter}>
          <input name="titre" />
          <button type="submit">Ajouter</button>
        </form>
        {erreur && <p role="alert">{erreur}</p>}
      </>
    )
  }

  function App() {
    const [rayon, setRayon] = useState('epicerie')
    const [version, setVersion] = useState(0)
    const [enCours, demarrer] = useTransition()
    return (
      <Erreur>
        <nav>
          <button id="epicerie" onClick={() => demarrer(() => setRayon('epicerie'))}>Épicerie</button>
          <button id="frais" onClick={() => demarrer(() => setRayon('frais'))}>Frais</button>
        </nav>
        <Suspense fallback={<p className="chargement">Chargement…</p>}>
          <Liste rayon={rayon} version={version} enCours={enCours} recharger={() => setVersion((v) => v + 1)} />
        </Suspense>
      </Erreur>
    )
  }
`

/** The checks of the shop, the same for both frameworks. */
const shopChecks = (expect: ReturnType<typeof javascript.expect>) => {
  const ajout = expect.respond().type('input', 'Farine').click('button[type=submit]')
  return {
    loading: expect.dom('.chargement').toExist(),
    loaded: expect.respond().dom('li').toHaveCount(3),
    loadError: expect.fail('listerArticles').dom('[role=alert]').toExist(),
    total: expect.respond().dom('h2').toHaveText('3 articles'),
    once: expect.respond().calls('listerArticles', ['epicerie']).toHaveCount(1),
    noFallback: expect
      .respond()
      .watch()
      .click('#frais')
      .respond()
      .dom('.chargement')
      .never.toExist(),
    listStays: expect.respond().watch().click('#frais').respond().dom('li').always.toExist(),
    pending: expect.respond().click('#frais').dom('ul[aria-busy=true]').toExist(),
    switched: expect.respond().click('#frais').respond().dom('li').toHaveText('Yaourts'),
    optimistic: ajout.dom('li').toHaveText('Farine'),
    kept: ajout.respond('ajouterArticle').respond().dom('li').toHaveCount(4),
    reverted: ajout.fail('ajouterArticle').dom('li').toHaveCount(3),
    explained: ajout.fail('ajouterArticle').dom('[role=alert]').toHaveText(/ajout/i),
  }
}

/** The checks that fail, with their messages, run one after the other: here, runs share one document. */
async function failures(checks: Record<string, Check>) {
  const failed: Record<string, string | undefined> = {}
  for (const [name, check] of Object.entries(checks)) {
    const result = await check()
    if (typeof result === 'boolean') {
      if (!result) failed[name] = undefined
    } else if (!result.passed) failed[name] = result.message
  }
  return failed
}

describe('a server for the code', () => {
  const shop = (code: string, framework: 'solid' | 'react') =>
    javascript.expect(code, { lang: 'tsx', framework, api: { create: createApi } })

  test('answers plain code at once, with copies, and logs its calls', async () => {
    const code = dedent /* ts */ `
      import { api } from './api'
      const liste = await api.listerArticles('frais')
      liste[0].titre = 'changé'
      const [encore, autre] = await Promise.all([api.listerArticles('frais'), api.listerArticles('epicerie')])
      encore[0].titre + ' ' + autre.length
    `
    const out = await javascript.output(code, {
      lang: 'typescript',
      api: { create: createApi },
      test: true,
    })
    expect(out.error).toBeUndefined()
    expect(out.result).toBe('Yaourts 3')
    expect(out.calls?.map((call) => [call.method, call.args])).toEqual([
      ['listerArticles', ['frais']],
      ['listerArticles', ['frais']],
      ['listerArticles', ['epicerie']],
    ])
    const checks = javascript.expect(code, { lang: 'typescript', api: { create: createApi } })
    expect(await checks.calls('listerArticles').toHaveCount(3)()).toEqual({ passed: true })
    expect(await checks.calls().toStartTogether()()).toEqual({
      passed: false,
      message:
        "api.listerArticles('frais') n'est appelé qu'après la réponse à api.listerArticles('frais') : appelez-les ensemble",
    })
  })

  test('explains an import of ./api without a server', async () => {
    const out = await javascript.output("import { api } from './api'\napi", { lang: 'typescript' })
    expect(out.error).toContain('pas de serveur')
  })

  test('a Solid 2 component with Loading, isPending and an optimistic store passes', async () => {
    expect(await failures(shopChecks(shop(SOLID_SHOP, 'solid')))).toEqual({})
  })

  test('a React 19 component with Suspense, a transition and useOptimistic passes', async () => {
    expect(await failures(shopChecks(shop(REACT_SHOP, 'react')))).toEqual({})
  })

  test('a fallback that comes back is caught, in Solid and React', async () => {
    const solid = SOLID_SHOP.replace('<Loading fallback', '<Loading on={rayon()} fallback')
    expect(Object.keys(await failures(shopChecks(shop(solid, 'solid'))))).toEqual([
      'noFallback',
      'listStays',
      'pending',
    ])
    const react = REACT_SHOP.replaceAll(/demarrer\(\(\) => (setRayon\('\w+'\))\)/g, '$1')
    const failed = await failures(shopChecks(shop(react, 'react')))
    expect(Object.keys(failed)).toEqual(['noFallback', 'listStays', 'pending'])
    expect(failed.noFallback).toBe(
      'Après la réponse du serveur, un clic sur #frais et la réponse du serveur : on voit à un moment un élément qui correspond à .chargement',
    )
  })

  test('a list and a total that ask the server each is caught', async () => {
    const code = SOLID_SHOP.replace(
      '<h2>{articles.length} articles</h2>',
      '<Total rayon={rayon()} />',
    ).replace(
      'function App() {',
      [
        'function Total(props: { rayon: Rayon }) {',
        '  const [liste] = createOptimisticStore<Article[]>(async () => api.listerArticles(props.rayon), [])',
        '  return <h2>{liste.length} articles</h2>',
        '}',
        '',
        'function App() {',
      ].join('\n'),
    )
    expect(await failures(shopChecks(shop(code, 'solid')))).toEqual({
      once: "Après la réponse du serveur : api.listerArticles('epicerie') est appelé 2 fois, au lieu de une fois",
    })
  })

  test('an update that is not optimistic is caught', async () => {
    // A plain store's write in an action waits for the action to end: nothing shows before the answer.
    const plain = SOLID_SHOP.replace('createOptimisticStore<', 'createStore<').replace(
      'import { action,',
      'import { createStore, action,',
    )
    expect(Object.keys(await failures(shopChecks(shop(plain, 'solid'))))).toEqual([
      'optimistic',
      'reverted',
    ])
  })
})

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
