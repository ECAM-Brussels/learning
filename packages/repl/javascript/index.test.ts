import { describe, expect, test } from 'bun:test'
import { dedent } from 'es-toolkit/string'
import { Window } from 'happy-dom'
import { createJavaScript, type Options } from '.'
import type { Check } from '../python/expect'
import type { Output, Transport } from '../types'
import { compile } from './compile'
import { equal } from './expect'
import { createRuntime, type Done, type Message } from './frame'
import { createRequest } from './iframe'

const timeoutError = (milliseconds: number) => `Arrêté après ${milliseconds} ms`

/** What `import` loads in tests, by address: esm.sh is not reached. */
const modules: Record<string, unknown> = {
  'https://esm.sh/lodash': { default: { sum: (l: number[]) => l.reduce((a, b) => a + b, 0) } },
  'https://esm.sh/lodash/array': {
    chunk: (l: unknown[], n: number) => [l.slice(0, n), l.slice(n)],
  },
}
const load = (url: string) =>
  url in modules ? Promise.resolve(modules[url]) : Promise.reject(new Error('introuvable'))

/** Runs the code here, each run with a page of its own, rather than in an iframe as the page does. */
const transport: Transport<Options, Done> = (input, onOutput) => {
  onOutput({ id: input.id, status: 'loading' })
  const compiled = compile(input.code, input.options?.lang)
  if ('error' in compiled) {
    onOutput({ id: input.id, status: 'done', error: compiled.error, stdout: '' })
    return () => {}
  }
  const window = new Window()
  window.document.body.innerHTML = input.options?.html ?? ''
  const runtime = createRuntime(
    {
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
      window,
      document: window.document as unknown as Document,
    },
    load,
  )
  void runtime
    .run(createRequest(input, compiled, timeoutError), (message) => {
      if ('id' in message) onOutput(message)
    })
    .finally(() => void window.happyDOM.close())
  return () => {}
}
const javascript = createJavaScript(transport)

const passes = async (check: Check) => {
  const result = await check()
  return typeof result === 'boolean' ? result : result.passed
}
const message = async (check: Check) => {
  const result = await check()
  return typeof result === 'boolean' ? undefined : result.message
}

describe('compile', () => {
  test('strips TypeScript line for line, and keeps imports used as values only', () => {
    const result = compile(
      'let x: number = 1\ninterface A { a: string }\nimport { chunk } from "lodash/array"\nx',
      'typescript',
    )
    expect(result).toMatchObject({ imports: ['https://esm.sh/lodash/array'] })
    const code = 'code' in result ? result.code : ''
    expect(code.split('\n')).toHaveLength(4)
    expect(code).not.toContain('number')
  })

  test('refuses relative imports and Node modules', () => {
    const relative = compile('import x from "./x"')
    expect('error' in relative && relative.error).toContain('« ./x »')
    const node = compile('import fs from "node:fs"')
    expect('error' in node && node.error).toContain('ligne 1')
  })

  test('gives a syntax error with its line and a caret under the place', () => {
    expect(compile('const a = 1\n  for (let i = 0; i < 3; i++ {\n}')).toEqual({
      error: [
        'SyntaxError: Unexpected token, à la ligne 2 :',
        '    for (let i = 0; i < 3; i++ {',
        '                               ^',
      ].join('\n'),
    })
  })

  test('nests what it wraps: an arrow on the last line is returned whole', async () => {
    expect((await javascript.output('const f = (x) => (y) => x + y\nf(1)(2)')).result).toBe('3')
    expect((await javascript.output('(x) => x * 2')).result).toBe('[Function (anonymous)]')
  })
})

describe('createRuntime', () => {
  test('hands the page a port for its requests, and answers only to its origin', async () => {
    const page = new Window()
    const sent: { message: Message; origin: string; ports: MessagePort[] }[] = []
    let finish = (_: Message) => {}
    const done = new Promise<Message>((resolve) => (finish = resolve))
    const frame = {
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
      document: page.document as unknown as Document,
      addEventListener: () => {},
      parent: {
        postMessage: (message: Message, origin: string, ports: MessagePort[] = []) => {
          sent.push({ message, origin, ports })
          if (message.status === 'done') finish(message)
        },
      },
    }
    // The frame watches its size with these, which Bun lacks.
    const observer = class {
      observe() {}
    }
    const { ResizeObserver, MutationObserver } = globalThis
    Object.assign(globalThis, { ResizeObserver: observer, MutationObserver: observer })
    try {
      createRuntime(frame, load).listen('https://learning.test')
      const ready = sent[0]!
      expect(ready.message).toEqual({ status: 'ready' })
      const compiled = compile('6 * 7')
      if ('error' in compiled) throw new Error(compiled.error)
      ready.ports[0]!.postMessage(createRequest({ id: 'x', code: '' }, compiled, timeoutError))
      expect(await done).toMatchObject({ id: 'x', result: '42' })
      expect(sent.every(({ origin }) => origin === 'https://learning.test')).toBe(true)
      ready.ports[0]!.close()
    } finally {
      Object.assign(globalThis, { ResizeObserver, MutationObserver })
      await page.happyDOM.close()
    }
  })

  test('uses nothing from outside its body, since the page puts its source in the iframe', async () => {
    // eslint-disable-next-line @typescript-eslint/no-implied-eval -- evaluates the source alone, as the iframe does
    const source = new Function(`return ${createRuntime.toString()}`) as () => typeof createRuntime
    const alone = source()
    const runtime = alone(globalThis, load)
    const compiled = compile('console.log("Bonjour")\n6 * 7')
    if ('error' in compiled) throw new Error(compiled.error)
    const outputs: unknown[] = []
    await runtime.run(createRequest({ id: 'x', code: '' }, compiled, timeoutError), (m) =>
      outputs.push(m),
    )
    expect(outputs.at(-1)).toMatchObject({ status: 'done', result: '42', stdout: 'Bonjour\n' })
  })

  test('formats values as a console shows them', () => {
    const { format } = createRuntime(globalThis, load)
    expect(format('a')).toBe('a')
    expect(format(['a', 1, [true, null]])).toBe("['a', 1, [true, null]]")
    expect(format({ a: 1, 'b c': undefined })).toBe("{a: 1, 'b c': undefined}")
    expect(format(new Map([['a', 1]]))).toBe("Map(1) {'a' => 1}")
    expect(format(new Set([1, 2]))).toBe('Set(2) {1, 2}')
    expect(format(function carre() {})).toBe('[Function: carre]')
    expect(
      format(
        class Point {
          norm() {
            return 0
          }
        },
      ),
    ).toBe('[class Point]')
    expect(
      format(
        new (class Point {
          x = 1
        })(),
      ),
    ).toBe('Point {x: 1}')
    expect(format(-0)).toBe('-0')
    expect(format(10n)).toBe('10n')
    const cycle: unknown[] = [1]
    cycle.push(cycle)
    expect(format(cycle)).toBe('[1, [Circular]]')
  })
})

describe('run', () => {
  test('reports each step, then the result and what was printed', async () => {
    const outputs: Output<Done>[] = []
    for await (const output of javascript.run('console.log("Bonjour", [1, 2])\n6 * 7'))
      outputs.push(output)
    expect(outputs.map((output) => output.status)).toEqual(['loading', 'executing', 'done'])
    expect(outputs.at(-1)).toMatchObject({ result: '42', stdout: 'Bonjour [1, 2]\n' })
  })

  test('runs TypeScript', async () => {
    const code = dedent /* typescript */ `
      type Point = { x: number; y: number }
      const norme = (p: Point): number => Math.hypot(p.x, p.y)
      norme({ x: 3, y: 4 })
    `
    expect((await javascript.output(code, { lang: 'typescript' })).result).toBe('5')
  })

  test('gives an error with the line of the code where it was raised', async () => {
    const { error } = await javascript.output('const a = null\n\na.b', { lang: 'typescript' })
    expect(error).toMatch(/^TypeError: .*\n {4}à la ligne 3\u00a0: a\.b$/)
  })

  test('stops an infinite loop, even one caught by try', async () => {
    for (const code of ['while (true) {}', 'for (;;) { try { while (true); } catch {} }']) {
      expect((await javascript.output(code, { timeout: 0.2 })).error).toBe('Arrêté après 200 ms')
    }
  })

  test('stops a recursion that would take forever', async () => {
    const code = 'const fib = (n) => (n < 2 ? n : fib(n - 1) + fib(n - 2))\nfib(60)'
    expect((await javascript.output(code, { timeout: 0.2 })).error).toBe('Arrêté après 200 ms')
  })

  test('stops code that waits forever', async () => {
    expect((await javascript.output('await new Promise(() => {})', { timeout: 0.1 })).error).toBe(
      'Arrêté après 100 ms',
    )
  })

  test('waits for timeouts and promises before the run is over', async () => {
    const code = dedent /* javascript */ `
      setTimeout(() => console.log('plus tard'), 20)
      await new Promise((resolve) => setTimeout(resolve, 10))
      console.log('après 10 ms')
    `
    expect((await javascript.output(code)).stdout).toBe('après 10 ms\nplus tard\n')
  })

  test('reports an error raised in a timeout', async () => {
    const { error } = await javascript.output(
      "setTimeout(() => {\n  throw new RangeError('trop')\n})",
    )
    expect(error).toStartWith('RangeError: trop\n    à la ligne 2')
  })

  test('reads prompt() from the lines given, and prints them as a terminal', async () => {
    const code = 'const nom = prompt("Nom ? ")\nconsole.log(`Bonjour ${nom}`)'
    expect((await javascript.output(code, { stdin: ['Alice'] })).stdout).toBe(
      'Nom ? Alice\nBonjour Alice\n',
    )
    expect((await javascript.output(code)).error).toContain("plus d'entrées")
  })

  test('loads imported modules first', async () => {
    const code =
      'import _ from "lodash"\nimport { chunk } from "lodash/array"\n[_.sum([1, 2]), chunk([1, 2, 3], 2)]'
    const outputs: string[] = []
    for await (const output of javascript.run(code)) outputs.push(output.result ?? output.status)
    expect(outputs).toEqual(['loading', 'importing', 'executing', '[3, [[1, 2], [3]]]'])
    expect((await javascript.output('import x from "inconnu"')).error).toContain(
      'ne peut pas être chargé',
    )
  })

  test('starts from the page given, and reports the elements a check asks for', async () => {
    const out = await javascript.output(
      "document.querySelector('#titre').textContent = 'Bonjour'",
      {
        html: '<h1 id="titre" class="grand"></h1>',
        query: 'h1',
      },
    )
    expect(out.elements).toEqual([
      {
        text: 'Bonjour',
        html: '<h1 id="titre" class="grand">Bonjour</h1>',
        attributes: { id: 'titre', class: 'grand' },
        visible: true,
      },
    ])
  })
})

describe('equal', () => {
  test('compares values by their content, numbers up to rounding', () => {
    expect(equal([1, { a: 0.1 + 0.2 }], [1, { a: 0.3 }])).toBe(true)
    expect(equal({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true)
    expect(equal(new Set([1, 2]), new Set([2, 1]))).toBe(true)
    expect(equal(new Map([['a', [1]]]), new Map([['a', [1]]]))).toBe(true)
    expect(equal(Number.NaN, Number.NaN)).toBe(true)
    expect(equal([1, 2], { 0: 1, 1: 2 })).toBe(false)
    expect(equal(1, '1')).toBe(false)
    expect(equal(0.1, 0.11, 0.05)).toBe(true)
  })
})

describe('expect', () => {
  test('accepts an answer printed or given on the last line', async () => {
    for (const code of ['console.log(6 * 7)', '6 * 7', 'console.log("calcul")\nconsole.log(42)']) {
      expect(await passes(javascript.expect(code).toShow(42))).toBe(true)
      expect(await passes(javascript.expect(code).output().toEqualThatOf('2 * 21'))).toBe(true)
    }
    expect(await message(javascript.expect('41').output().toEqualThatOf('2 * 21'))).toBe(
      'le résultat est 41, au lieu de 42',
    )
    expect(await message(javascript.expect('console.log(41)').result().toEqualThatOf('42'))).toBe(
      "le code affiche '41' au lieu de donner sa valeur en dernière ligne",
    )
  })

  test('compares arrays and objects by their content', async () => {
    const code = 'const trier = (l) => [...l].sort((a, b) => a - b)'
    expect(
      await passes(javascript.expect(code).with('trier([3, 1, 2])').toEqual('[1, 2, 3]')),
    ).toBe(true)
    expect(
      await passes(javascript.expect(code).with('trier([3, 1, 2])').toReturn('[1, 2, 3]')),
    ).toBe(true)
    expect(await message(javascript.expect('[3, 1]').toEqual('[1, 3]'))).toBe(
      'le résultat est [3, 1], au lieu de [1, 3]',
    )
  })

  test('tests a function against the model, call by call', async () => {
    const model = 'function moyenne(l) {\n  return l.reduce((a, b) => a + b) / l.length\n}'
    const calls = [[[2, 4, 6]], [[5]]]
    const check = (code: string) =>
      javascript.expect(code).function('moyenne').toBehaveLike(model, calls)
    expect(
      await passes(check('const moyenne = (l) => l.reduce((a, b) => a + b, 0) / l.length')),
    ).toBe(true)
    expect(await message(check('const moyenne = (l) => l[0]'))).toBe(
      'moyenne([2, 4, 6]) renvoie 2, au lieu de 4',
    )
    expect(await message(check('function moyenne(l) {\n  console.log(4)\n}'))).toBe(
      "moyenne([2, 4, 6]) affiche '4' au lieu de le renvoyer avec return",
    )
    expect(await message(check('const moyenne = (l) => l.taille.length'))).toStartWith(
      'moyenne([2, 4, 6]) provoque TypeError',
    )
    expect(await message(check('const moyen = 1'))).toBe("la fonction moyenne n'est pas définie")
    expect(await message(check('const moyenne = 1'))).toBe("moyenne n'est pas une fonction")
    expect(await message(check('function moyenne(l) {'))).toStartWith('SyntaxError')
  })

  test('gives each call new arguments, and awaits a function that returns a promise', async () => {
    const model = 'function ajoute(l) { l.push(0); return l.length }'
    const code = 'async function ajoute(l) { l.push(1); return l.length }'
    expect(
      await passes(
        javascript
          .expect(code)
          .function('ajoute')
          .toBehaveLike(model, [[[1]], [[1]]]),
      ),
    ).toBe(true)
  })

  test("expects the model's errors from the student's function", async () => {
    const model =
      'function racine(x) {\n  if (x < 0) throw new RangeError("négatif")\n  return Math.sqrt(x)\n}'
    const check = (code: string) =>
      javascript
        .expect(code)
        .function('racine')
        .toBehaveLike(model, [[4], [-1]])
    expect(
      await passes(
        check(
          'function racine(x) {\n  if (x < 0) throw new RangeError("non")\n  return x ** 0.5\n}',
        ),
      ),
    ).toBe(true)
    expect(await message(check('const racine = Math.sqrt'))).toBe(
      'racine(-1) renvoie NaN, au lieu de provoquer RangeError',
    )
  })

  test("runs a teacher's check of the function", async () => {
    const checker = dedent /* javascript */ `
      function check(trier, l) {
        const attendu = [...l].sort((a, b) => a - b)
        if (String(trier([...l])) !== String(attendu)) return \`trier([\${l}]) ne trie pas\`
      }
    `
    const check = (code: string) =>
      javascript
        .expect(code)
        .function('trier')
        .toPass(checker, [[[3, 1, 2]], [[]]])
    expect(await passes(check('const trier = (l) => l.sort((a, b) => a - b)'))).toBe(true)
    expect(await message(check('const trier = (l) => l'))).toBe('trier([3,1,2]) ne trie pas')
    expect(await message(check('const trier = (l) => l.trie()'))).toStartWith(
      'trier([3, 1, 2]) provoque TypeError',
    )
  })

  test('reads the syntax of the code, TypeScript included', async () => {
    const code = dedent /* typescript */ `
      import { chunk } from 'lodash/array'
      // Math.max
      const doubles = (l: number[]) => l.map((x) => x * 2)
      for (const x of [1]) {}
    `
    const check = javascript.expect(code, { lang: 'typescript' }).code
    expect(await passes(check.toCall('map'))).toBe(true)
    expect(await passes(check.not.toCall('Math.max'))).toBe(true)
    expect(await passes(check.toUse('for'))).toBe(true)
    expect(await passes(check.toUse('arrow'))).toBe(true)
    expect(await passes(check.toImport('lodash'))).toBe(true)
    expect(await passes(check.toDefine('doubles'))).toBe(true)
    expect(await message(check.toUse('while'))).toBe("le code n'utilise pas while")
    expect(await message(javascript.expect('for (').code.toCall('f'))).toBe(
      'le code contient une erreur de syntaxe',
    )
  })

  test('checks the error raised', async () => {
    expect(await passes(javascript.expect('null.x').toRaise('TypeError'))).toBe(true)
    expect(await message(javascript.expect('1').toRaise('TypeError'))).toBe(
      "aucune erreur n'est levée, au lieu de TypeError",
    )
    expect(await message(javascript.expect('null.x').toRaise('RangeError'))).toBe(
      'TypeError est levée, au lieu de RangeError',
    )
    expect(await passes(javascript.expect('1').not().toError())).toBe(true)
    expect(await passes(javascript.expect('throw new Error()').not().toError())).toBe(false)
  })

  test('feeds prompt() the lines given', async () => {
    const code = 'console.log(Number(prompt()) + Number(prompt()))'
    expect(await passes(javascript.expect(code).withInput('3', '4').toShow(7))).toBe(true)
  })

  test("checks the elements of the code's page", async () => {
    const code = dedent /* javascript */ `
      const liste = document.querySelector('ul')
      for (const fruit of ['pomme', 'poire']) {
        const item = document.createElement('li')
        item.textContent = fruit
        liste.append(item)
      }
    `
    const check = javascript.expect(code, { html: '<ul class="fruits"></ul>' })
    expect(await passes(check.dom('li').toHaveCount(2))).toBe(true)
    expect(await passes(check.dom('li').toHaveText('poire'))).toBe(true)
    expect(await passes(check.dom('ul').toHaveAttribute('class', 'fruits'))).toBe(true)
    expect(await passes(check.not().dom('h1').toExist())).toBe(true)
    expect(await message(check.dom('li').toHaveCount(3))).toBe(
      '2 éléments correspondent à li, au lieu de 3',
    )
    expect(await message(check.dom('li').toHaveText(/banane/))).toBe(
      "li contient 'pomme', au lieu de /banane/",
    )
    expect(await message(check.dom('h1').toExist())).toBe(
      'aucun élément affiché ne correspond à h1',
    )
  })

  test('leaves hidden elements out, except to read their attributes', async () => {
    const check = javascript.expect(
      'document.body.innerHTML = \'<div style="display: none"><p>caché</p></div><p hidden>aussi</p><p>vu</p>\'',
    )
    expect(await passes(check.dom('p').toHaveCount(1))).toBe(true)
    expect(await passes(check.dom('p').toHaveText('caché'))).toBe(false)
    expect(await passes(check.dom('p').toHaveAttribute('hidden'))).toBe(true)
  })
})
