import type { Options } from '.'
import {
  candidates,
  close,
  same,
  toNumber,
  type Check,
  type CheckResult,
  type ErrorFor,
  type Source,
  type Value,
} from '../python/expect'
import type { FinalOutput } from '../types'
import type { Framework, Lang } from './compile'
import { createRuntime, type Action, type Done, type PageElement } from './frame'

type Run = FinalOutput<Done>
type State = {
  negate?: boolean
  stdin?: string[]
  lang?: Lang
  html?: string
  framework?: Framework
  root?: string
  actions?: Action[]
}

/** What the actions did, for a message: `2 clics sur button et la saisie de « Alice » dans input`. */
function describeActions(actions: Action[]): string {
  const groups: { action: Action; count: number }[] = []
  for (const action of actions) {
    const last = groups.at(-1)
    if (
      last &&
      action.type === 'click' &&
      last.action.type === 'click' &&
      last.action.selector === action.selector
    ) {
      last.count++
    } else groups.push({ action, count: 1 })
  }
  const parts = groups.map(({ action, count }) =>
    action.type === 'type'
      ? `la saisie de « ${action.text} » dans ${action.selector}`
      : `${count === 1 ? 'un clic' : `${count} clics`} sur ${action.selector}`,
  )
  return parts.length === 1 ? parts[0]! : `${parts.slice(0, -1).join(', ')} et ${parts.at(-1)!}`
}

/** The constructs `code.toUse` recognises. */
export type Construct =
  | 'for'
  | 'while'
  | 'if'
  | 'function'
  | 'arrow'
  | 'return'
  | 'import'
  | 'try'
  | 'class'
  | 'switch'
  | 'async'
  | 'await'

/** The syntax nodes of each construct of `code.toUse`. */
const CONSTRUCTS: Record<
  Construct,
  (node: { type: string; async?: boolean; await?: boolean }) => boolean
> = {
  for: (node) => ['ForStatement', 'ForInStatement', 'ForOfStatement'].includes(node.type),
  while: (node) => ['WhileStatement', 'DoWhileStatement'].includes(node.type),
  if: (node) => ['IfStatement', 'ConditionalExpression'].includes(node.type),
  function: (node) => ['FunctionDeclaration', 'FunctionExpression'].includes(node.type),
  arrow: (node) => node.type === 'ArrowFunctionExpression',
  return: (node) => node.type === 'ReturnStatement',
  import: (node) => ['ImportDeclaration', 'ImportExpression'].includes(node.type),
  try: (node) => node.type === 'TryStatement',
  class: (node) => ['ClassDeclaration', 'ClassExpression'].includes(node.type),
  switch: (node) => node.type === 'SwitchStatement',
  async: (node) => node.async === true,
  await: (node) =>
    node.type === 'AwaitExpression' || (node.type === 'ForOfStatement' && node.await === true),
}

/** The arguments of a call: values, `[[2, 4, 6]]` for `moyenne([2, 4, 6])`, or JavaScript source. */
type Call = string | readonly unknown[]

type CallResult = { value?: unknown; error?: string; printed: string }
type Missing = { missing: string }

const { format } = createRuntime(globalThis, () => Promise.reject(new Error('No modules here')))
const short = (value: unknown) => format(value, true)

/** A printed text as the value it reads as: a number, or the text. */
const read = (text: string): unknown => {
  const number = toNumber(text)
  return Number.isNaN(number) ? text : number
}

/** The name of the error a run raised, the start of its first line, such as `TypeError`. */
const raised = (error: string) => /^([\w$.]+):/.exec(error)?.[1]

/**
 * Whether two values are equal: arrays, objects, maps and sets by their content,
 * numbers up to a relative error of 1e-9, or within `error` if given.
 */
export function equal(a: unknown, b: unknown, error?: number): boolean {
  if (typeof a === 'number' && typeof b === 'number') {
    return (Number.isNaN(a) && Number.isNaN(b)) || close(a, b, error)
  }
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, i) => equal(item, b[i], error))
    )
  }
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime()
  }
  if (a instanceof RegExp || b instanceof RegExp) {
    return (
      a instanceof RegExp && b instanceof RegExp && a.source === b.source && a.flags === b.flags
    )
  }
  if (a instanceof Map || b instanceof Map) {
    return (
      a instanceof Map &&
      b instanceof Map &&
      a.size === b.size &&
      [...a].every(([key, value]) => b.has(key) && equal(value, b.get(key), error))
    )
  }
  if (a instanceof Set || b instanceof Set) {
    return (
      a instanceof Set &&
      b instanceof Set &&
      a.size === b.size &&
      [...a].every((item) => b.has(item) || [...b].some((other) => equal(item, other, error)))
    )
  }
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>]
  const keys = Object.keys(x)
  return (
    keys.length === Object.keys(y).length &&
    keys.every((key) => Object.hasOwn(y, key) && equal(x[key], y[key], error))
  )
}

/** Checks of students' JavaScript or TypeScript, run through `output`. */
export function createExpect(output: (code: string, options?: Options) => Promise<Run>) {
  return function expect(code: string, state: State = {}) {
    const negate = state.negate ?? false
    const options = (extra: Partial<Options> = {}): Options => ({
      test: true,
      ...(state.lang ? { lang: state.lang } : {}),
      ...(state.stdin ? { stdin: state.stdin } : {}),
      ...(state.html ? { html: state.html } : {}),
      ...(state.framework ? { framework: state.framework } : {}),
      ...(state.root ? { root: state.root } : {}),
      ...(state.actions ? { actions: state.actions } : {}),
      ...extra,
    })
    const run = (source = code, extra?: Partial<Options>) => output(source, options(extra))

    /** The verdict, turned around by `not`: the message only explains a check that should have passed. */
    const decide = (passed: boolean, message?: string, flipped = false): CheckResult => {
      const negated = negate !== flipped
      if (passed !== negated) return { passed: true }
      if (negated) return { passed: false }
      return { passed: false, ...(message ? { message } : {}) }
    }

    /** What follows the student's code, on a line of its own: `;` keeps it from continuing the last line. */
    const append = (more: string) => `${code}\n;${more}`
    /** The value of a name, `undefined` when the code doesn't define it. */
    const reference = (name: string) => `(typeof ${name} === 'undefined' ? undefined : ${name})`
    const thunks = (calls: Call[]) =>
      `[${calls.map((call) => `() => ${typeof call === 'string' ? `[${call}]` : JSON.stringify(call)}`).join(', ')}]`
    const shown = (name: string, call: Call) =>
      `${name}(${typeof call === 'string' ? call : call.map(short).join(', ')})`
    const missing = (name: string, result: Missing) =>
      result.missing === 'undefined'
        ? `la fonction ${name} n'est pas définie`
        : `${name} n'est pas une fonction`

    /** Checks of a text the code gives: its result, what it printed, its error, or the first two. */
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- T restricts what `toBe` accepts, as in `result<number>()`.
    function getMethods<T extends Value = Value>(source: Source) {
      return {
        /**
         * The value is the one the model answer gives: write the code that computes the answer rather than the answer.
         * For `result()` and `output()`, values are compared as values:
         * arrays, objects, maps and sets by their content,
         * and numbers up to a relative error of 1e-9, or within `error` if given.
         * With `output()`, what the student printed counts too.
         * For `stdout()` and `error()`, the texts are compared.
         *
         * @example
         * 'Résultat final': expect.output().toEqualThatOf('Math.hypot(3, 4)')
         * 'trier est correct': expect.with('trier([3, 1, 2])').result().toEqualThatOf('[1, 2, 3]')
         */
        toEqualThatOf(model: string, error?: number): Check {
          if (source === 'result' || source === 'output') {
            return async () => {
              const [student, reference] = await Promise.all([run(), run(model)])
              if (reference.error)
                return decide(false, `le modèle donne une erreur : ${reference.error}`)
              const expected =
                reference.value === undefined
                  ? read(reference.stdout?.trim() ?? '')
                  : reference.value
              if (student.error) return decide(false, student.error)
              const printed = student.stdout?.trim() ?? ''
              const texts =
                source === 'output' && printed ? [printed, printed.split('\n').at(-1)!] : []
              const values = [student.value, ...texts.map(read)]
              if (
                values.some((value) => equal(value, expected, error)) ||
                texts.includes(format(expected))
              ) {
                return decide(true)
              }
              if (student.value === undefined && printed) {
                return decide(
                  false,
                  `le code affiche ${short(printed)} au lieu de donner sa valeur en dernière ligne`,
                )
              }
              return decide(
                false,
                `le résultat est ${short(student.value)}, au lieu de ${short(expected)}`,
              )
            }
          }
          return async () => {
            const [student, reference] = await Promise.all([run(), run(model)])
            const expected = (candidates(reference, source)[0] ?? '').trim()
            const matches = (value: string) => {
              const [x, y] = [toNumber(value), toNumber(expected)]
              if (!Number.isNaN(x) && !Number.isNaN(y)) return close(x, y, error)
              return value.trim() === expected
            }
            return decide(candidates(student, source).some(matches))
          }
        },
        /**
         * The value is `expected`.
         * Numbers match up to a relative error of 1e-9, or within `error` if given;
         * `error = 0` asks for the very float JavaScript computes.
         * An error can only be given with a number.
         * Texts must be equal: a result is shown as a console shows it, `[1, 2]` or `{a: 1}`.
         *
         * @example
         * 'Le résultat vaut 42': expect.result().toBe(42)
         * 'Le code affiche Bonjour': expect.stdout().toBe('Bonjour')
         */
        toBe:
          <E extends T>(expected: E, ...[error]: ErrorFor<E>): Check =>
          async () => {
            const values = candidates(await run(), source)
            return decide(values.some((value) => same(value.trim(), expected, error)))
          },
        /**
         * The text matches a regular expression.
         * No error counts as an empty one, so `not().error().toMatch(…)` holds when the code runs fine.
         *
         * @example
         * 'Le message salue': expect.stdout().toMatch(/bonjour/i)
         * "L'erreur est un TypeError": expect.error().toMatch(/TypeError/)
         */
        toMatch:
          (regex: RegExp): Check =>
          async () => {
            const values = candidates(await run(), source)
            return decide(values.some((value) => regex.test(value)))
          },
        /**
         * The text passes a check of your own, a function given the text.
         *
         * @example
         * 'Le résultat est positif': expect.result().toSatisfy((text) => Number(text) > 0)
         */
        toSatisfy:
          (check: (result: string) => boolean | Promise<boolean>): Check =>
          async () => {
            const values = candidates(await run(), source)
            const results = await Promise.all(values.map((value) => Promise.resolve(check(value))))
            return decide(results.some(Boolean))
          },
      }
    }

    /** Checks of the code's text, `not` turning them around. */
    function codeChecks(negated: boolean) {
      /** Reads the code's syntax, TypeScript as JavaScript, comments and strings left out. */
      const syntax =
        (find: (nodes: Node[]) => boolean, message: string): Check =>
        async () => {
          const { parse, transpile, walk } = await import('./compile')
          let nodes: Node[]
          try {
            nodes = [...walk(parse(transpile(code, state.lang)))] as unknown as Node[]
          } catch {
            return decide(false, 'le code contient une erreur de syntaxe', negated)
          }
          return decide(find(nodes), message, negated)
        }
      return {
        /**
         * The code's text matches a regular expression.
         * A comment or a string that contains the text counts too:
         * prefer `toCall`, `toUse`, `toImport` or `toDefine` when one fits.
         *
         * @example
         * 'Le code utilise reduce': expect.code.toMatch(/reduce/)
         */
        toMatch:
          (regex: RegExp): Check =>
          () =>
            decide(regex.test(code), undefined, negated),
        /**
         * The code's text passes a check of your own, a function given the code.
         *
         * @example
         * 'Le code tient en 3 lignes': expect.code.toSatisfy((code) => code.trim().split('\n').length <= 3)
         */
        toSatisfy:
          (check: (code: string) => boolean): Check =>
          () =>
            decide(check(code), undefined, negated),
        /**
         * The code calls the function, read from its syntax: comments and strings don't count.
         * A plain name, such as `'map'`, matches the function and any method of that name, `[1, 2].map(…)`;
         * a dotted name, such as `'Math.max'`, matches only that.
         *
         * @example
         * 'map est utilisé': expect.code.toCall('map')
         * "Math.max n'est pas utilisé": expect.code.not.toCall('Math.max')
         */
        toCall: (name: string) =>
          syntax(
            (nodes) =>
              nodes.some((node) => {
                if (node.type !== 'CallExpression' && node.type !== 'NewExpression') return false
                const callee = dotted(node.callee)
                if (callee === undefined) return false
                return name.includes('.')
                  ? callee === name
                  : callee === name || callee.endsWith(`.${name}`)
              }),
            `le code n'appelle pas ${name}`,
          ),
        /**
         * The code uses the construct, read from its syntax:
         * `'for'` (any `for` loop), `'while'` (or `do … while`), `'if'` (or `? :`), `'function'`, `'arrow'` (`=>`),
         * `'return'`, `'import'`, `'try'`, `'class'`, `'switch'`, `'async'` or `'await'`.
         *
         * @example
         * 'Le code utilise une boucle while': expect.code.toUse('while')
         * 'Pas de boucle for': expect.code.not.toUse('for')
         */
        toUse: (construct: Construct) =>
          syntax(
            (nodes) => nodes.some(CONSTRUCTS[construct]),
            `le code n'utilise pas ${construct}`,
          ),
        /**
         * The code imports the module, as `import _ from 'lodash'` or `import { chunk } from 'lodash/array'`.
         *
         * @example
         * 'lodash est importé': expect.code.toImport('lodash')
         */
        toImport: (module: string) =>
          syntax(
            (nodes) =>
              nodes.some((node) => {
                if (node.type !== 'ImportDeclaration' && node.type !== 'ImportExpression')
                  return false
                const value = (node.source as { value?: unknown }).value
                return (
                  typeof value === 'string' && (value === module || value.startsWith(`${module}/`))
                )
              }),
            `le code n'importe pas ${module}`,
          ),
        /**
         * The code defines the function, class or variable.
         *
         * @example
         * 'La fonction carre est définie': expect.code.toDefine('carre')
         */
        toDefine: (name: string) =>
          syntax(
            (nodes) => nodes.some((node) => defines(node, name)),
            `le code ne définit pas ${name}`,
          ),
      }
    }

    /** Checks of the elements the code leaves in its page, those matching `selector`. */
    const verdict = decide
    const dom = (selector: string) => {
      const elements = async (): Promise<{ found: PageElement[]; error?: string }> => {
        const out = await run(code, { query: selector })
        return { found: out.elements ?? [], ...(out.error ? { error: out.error } : {}) }
      }
      const none = `aucun élément ne correspond à ${selector}`
      const actions = state.actions ?? []
      /** The message of a failed check, after what the actions did, or the error that kept the check from running. */
      const decide = (passed: boolean, message: string, error?: string) =>
        verdict(
          passed,
          error ??
            (actions.length > 0 ? `Après ${describeActions(actions)} : ${message}` : message),
        )
      return {
        /**
         * An element matches the selector.
         *
         * @example
         * 'Un titre est ajouté': expect.dom('h1').toExist()
         */
        toExist: (): Check => async () => {
          const { found, error } = await elements()
          return decide(found.length > 0, none, error)
        },
        /**
         * As many elements as `count` match the selector.
         *
         * @example
         * 'La liste a 3 éléments': expect.dom('ul > li').toHaveCount(3)
         */
        toHaveCount:
          (count: number): Check =>
          async () => {
            const { found, error } = await elements()
            const message = `${found.length} élément${found.length === 1 ? '' : 's'} correspond${found.length === 1 ? '' : 'ent'} à ${selector}, au lieu de ${count}`
            return decide(found.length === count, message, error)
          },
        /**
         * An element matching the selector has this text, spaces around it aside, or matches the regular expression.
         *
         * @example
         * 'Le titre dit Bonjour': expect.dom('h1').toHaveText('Bonjour')
         * 'Le total est affiché': expect.dom('#total').toHaveText(/\d+ €/)
         */
        toHaveText:
          (expected: string | RegExp): Check =>
          async () => {
            const { found, error } = await elements()
            const texts = found.map((element) => element.text.trim())
            const passed = texts.some((text) =>
              typeof expected === 'string' ? text === expected.trim() : expected.test(text),
            )
            const wanted = typeof expected === 'string' ? short(expected) : String(expected)
            const message =
              texts[0] === undefined
                ? none
                : `${selector} contient ${short(texts[0])}, au lieu de ${wanted}`
            return decide(passed, message, error)
          },
        /**
         * An element matching the selector has the attribute, with this value if given.
         *
         * @example
         * "L'image a un texte alternatif": expect.dom('img').toHaveAttribute('alt')
         * 'Le lien mène à la page': expect.dom('a').toHaveAttribute('href', 'https://example.org')
         */
        toHaveAttribute:
          (name: string, value?: string): Check =>
          async () => {
            const { found, error } = await elements()
            const passed = found.some(
              (element) =>
                name in element.attributes &&
                (value === undefined || element.attributes[name] === value),
            )
            const message =
              found.length === 0
                ? none
                : value === undefined
                  ? `${selector} n'a pas d'attribut ${name}`
                  : `${selector} n'a pas ${name}=${short(value)}`
            return decide(passed, message, error)
          },
      }
    }

    return {
      /**
       * Checks of the code's text, without running it: `code.not` turns them around.
       *
       * @example
       * 'map est utilisé': expect.code.toCall('map')
       */
      code: { ...codeChecks(false), not: codeChecks(true) },
      /**
       * Checks of the elements the code leaves in its page, once it has run, those matching a CSS selector.
       * The page starts with the exercise's `html`, if any.
       *
       * @example
       * 'Le titre dit Bonjour': expect.dom('h1').toHaveText('Bonjour')
       */
      dom,
      /**
       * Checks of the error the code raises, as text, such as `TypeError: … à la ligne 3 : …`: see also `toRaise`.
       *
       * @example
       * "L'erreur est un TypeError": expect.with('inverse(0)').error().toMatch(/RangeError/)
       */
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- T restricts what `toBe` accepts, as in `result<number>()`.
      error: <T extends Value>() => getMethods<T>('error'),
      /**
       * Checks of the answer the code returns or prints:
       * its result, everything it printed, or the last line it printed.
       * Students often print their answer with `console.log` rather than give it on the last line:
       * prefer it to `result()`, unless the exercise is about the value returned.
       *
       * @example
       * 'Résultat final': expect.output().toEqualThatOf('2 * 21')
       */
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- T restricts what `toBe` accepts, as in `result<number>()`.
      output: <T extends Value>() => getMethods<T>('output'),
      /**
       * Checks of the code's result: the value of its last line, as in a calculator.
       *
       * @example
       * 'Le résultat est celui du modèle': expect.result().toEqualThatOf('[1, 2, 3].reduce((a, b) => a + b)')
       */
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- T restricts what `toBe` accepts, as in `result<number>()`.
      result: <T extends Value>() => getMethods<T>('result'),
      /**
       * Checks of what the code printed with `console.log`, as text.
       *
       * @example
       * 'Le code affiche Bonjour': expect.stdout().toBe('Bonjour')
       */
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- T restricts what `toBe` accepts, as in `result<number>()`.
      stdout: <T extends Value>() => getMethods<T>('stdout'),

      /**
       * Checks of a function the student defines, by its name.
       */
      function: (name: string) => ({
        /**
         * The function is defined.
         *
         * @example
         * 'moyenne est définie': expect.function('moyenne').toExist()
         */
        toExist: (): Check => async () => {
          const out = await run(append(`typeof ${name}`))
          if (out.error) return decide(false, out.error)
          if (out.value === 'function') return decide(true)
          return decide(false, missing(name, { missing: String(out.value) }))
        },
        /**
         * The function returns what the model answer's function of the same name does, for each call.
         * Each call is the list of its arguments, `[[2, 4, 6]]` for `moyenne([2, 4, 6])`,
         * or JavaScript source, `'[2, 4, 6], 2'`.
         * Each call receives new arguments: a function that changes them doesn't change the next call's.
         * A function that returns a promise is awaited.
         * Values are compared as in `toEqualThatOf`, numbers within `error` if given.
         * When the model's function raises an error, the student's must raise the same kind.
         * On failure, the student sees which call failed:
         * a wrong value, a value printed rather than returned, or an error.
         *
         * @example
         * 'moyenne est correcte': expect.function('moyenne').toBehaveLike(
         *   'function moyenne(l) {\n  return l.reduce((a, b) => a + b) / l.length\n}',
         *   [[[2, 4, 6]], [[5]], [[-1, 1]]],
         * )
         */
        toBehaveLike:
          (model: string, calls: Call[], error?: number): Check =>
          async () => {
            const harness = `await __learning_calls(${reference(name)}, ${thunks(calls)})`
            const [student, expected] = await Promise.all([
              run(append(harness)),
              run(`${model}\n;${harness}`),
            ])
            if (expected.error || !Array.isArray(expected.value)) {
              return decide(
                false,
                `le modèle donne une erreur : ${expected.error ?? missing(name, expected.value as Missing)}`,
              )
            }
            if (student.error) return decide(false, student.error)
            if (!Array.isArray(student.value))
              return decide(false, missing(name, student.value as Missing))
            const results = student.value as CallResult[]
            const models = expected.value as CallResult[]
            for (const [i, call] of calls.entries()) {
              const [result, model] = [results[i]!, models[i]!]
              const what = shown(name, call)
              if (model.error !== undefined) {
                if (result.error !== undefined && raised(result.error) === raised(model.error))
                  continue
                const instead = `au lieu de provoquer ${raised(model.error) ?? model.error}`
                return decide(
                  false,
                  result.error === undefined
                    ? `${what} renvoie ${short(result.value)}, ${instead}`
                    : `${what} provoque ${result.error}, ${instead}`,
                )
              }
              if (result.error !== undefined)
                return decide(false, `${what} provoque ${result.error}`)
              if (equal(result.value, model.value, error)) continue
              const printed = result.printed.trim()
              if (result.value === undefined && printed && model.value !== undefined) {
                return decide(
                  false,
                  `${what} affiche ${short(printed)} au lieu de le renvoyer avec return`,
                )
              }
              return decide(
                false,
                `${what} renvoie ${short(result.value)}, au lieu de ${short(model.value)}`,
              )
            }
            return decide(true)
          },
        /**
         * The function passes a check of your own, for each call: for answers with several right forms,
         * such as any shortest path, or any order that respects the constraints.
         * `checker` is JavaScript that defines `function check(f, ...args)`:
         * it receives the student's function, calls it as it needs,
         * and returns nothing when the answer is right, or else the message the student sees.
         * Calls are written as in `toBehaveLike`; an error the function raises is reported with its call.
         *
         * @example
         * 'trier renvoie une liste triée': expect.function('trier').toPass(
         *   'function check(trier, l) {\n  const attendu = [...l].sort((a, b) => a - b)\n  if (String(trier([...l])) !== String(attendu)) return `trier([${l}]) ne trie pas`\n}',
         *   [[[3, 1, 2]], [[]]],
         * )
         */
        toPass:
          (checker: string, calls: Call[]): Check =>
          async () => {
            const check = `(() => {\n${checker}\n;return check\n})()`
            const out = await run(
              append(`await __learning_check(${reference(name)}, ${check}, ${thunks(calls)})`),
            )
            if (out.error) return decide(false, out.error)
            if (!Array.isArray(out.value)) return decide(false, missing(name, out.value as Missing))
            for (const [i, result] of (
              out.value as { message?: string; error?: string }[]
            ).entries()) {
              if (result.error !== undefined) {
                return decide(false, `${shown(name, calls[i]!)} provoque ${result.error}`)
              }
              if (result.message !== undefined) return decide(false, result.message)
            }
            return decide(true)
          },
      }),

      /**
       * The checks that follow, turned around.
       *
       * @example
       * "Le code s'exécute sans erreur": expect.not().toError()
       */
      not: () => expect(code, { ...state, negate: !negate }),

      /**
       * The value of the code's last line is `expected`, JavaScript source compared as a value:
       * arrays, objects, maps and sets by their content, numbers within `error` if given.
       *
       * @example
       * 'Le tableau est trié': expect.with('trier([3, 1, 2])').toEqual('[1, 2, 3]')
       */
      toEqual: (expected: string, error?: number): Check =>
        expect(code, state).result().toEqualThatOf(expected, error),
      /**
       * The code raises an error.
       *
       * @example
       * "Le code s'exécute sans erreur": expect.not().toError()
       */
      toError: (): Check => async () => decide((await run()).error !== undefined),
      /**
       * The code raises an error, of this kind if given, such as `'TypeError'` or a class of the student's.
       * On failure, the student sees which error was raised, if any.
       *
       * @example
       * 'racine(-1) lève RangeError': expect.with('racine(-1)').toRaise('RangeError')
       */
      toRaise:
        (kind?: string): Check =>
        async () => {
          const { error } = await run()
          const name = error === undefined ? undefined : raised(error)
          const passed = error !== undefined && (kind === undefined || name === kind)
          return decide(
            passed,
            name === undefined
              ? `aucune erreur n'est levée, au lieu de ${kind ?? 'une erreur'}`
              : `${name} est levée, au lieu de ${kind}`,
          )
        },
      /**
       * The code prints `expected`, and nothing else.
       *
       * @example
       * 'Le code affiche Bonjour': expect.toPrint('Bonjour')
       */
      toPrint: (expected: Value) => expect(code, state).stdout().toBe(expected),
      /**
       * The code's last line has the value `expected`: as `result().toBe`.
       *
       * @example
       * 'carre(3) vaut 9': expect.with('carre(3)').toReturn(9)
       */
      toReturn: <E extends Value>(expected: E, ...error: ErrorFor<E>) =>
        expect(code, state)
          .result<E>()
          .toBe(expected, ...error),
      /**
       * The code returns or prints `expected`, even after other lines: as `output().toBe`.
       * Students often print their answer: prefer it to `toReturn` for a final answer.
       *
       * @example
       * 'La réponse est 42': expect.toShow(42)
       */
      toShow: <E extends Value>(expected: E, ...error: ErrorFor<E>) =>
        expect(code, state)
          .output<E>()
          .toBe(expected, ...error),
      /**
       * The code's result passes a check of your own: as `result().toSatisfy`.
       *
       * @example
       * 'Le résultat est pair': expect.toSatisfy((text) => Number(text) % 2 === 0)
       */
      toSatisfy: (check: (code: string) => boolean | Promise<boolean>) =>
        expect(code, state).result().toSatisfy(check),
      /**
       * The code, followed by `more`: to call what the student defined.
       *
       * @example
       * 'carre(3) vaut 9': expect.with('carre(3)').toReturn(9)
       */
      with: (more: string) => expect(append(more), state),
      /**
       * Runs the code with these lines for `prompt()`, read in order.
       * As in a terminal, `prompt()` prints its message and the line read:
       * check what is printed with `toShow`, which reads the last line, or `stdout().toMatch`.
       *
       * @example
       * 'Bonjour Alice': expect.withInput('Alice').toShow('Bonjour Alice')
       */
      withInput: (...lines: string[]) => expect(code, { ...state, stdin: lines }),
      /**
       * Clicks the first element matching the selector, once the code has run and its component is on the page,
       * then lets the page update: the checks that follow see the page after the click.
       * Clicks and typing chain, in order.
       *
       * @example
       * 'Deux clics donnent 2': expect.click('button').click('button').dom('p').toHaveText('2')
       */
      click: (selector: string) =>
        expect(code, {
          ...state,
          actions: [...(state.actions ?? []), { type: 'click', selector }],
        }),
      /**
       * Types the text in the first field matching the selector, replacing what it holds, as a user would,
       * then lets the page update: the checks that follow see the page after it.
       *
       * @example
       * 'Le nom est repris': expect.type('input', 'Alice').dom('h1').toHaveText('Bonjour Alice')
       */
      type: (selector: string, text: string) =>
        expect(code, {
          ...state,
          actions: [...(state.actions ?? []), { type: 'type', selector, text }],
        }),
    }
  }
}

type Node = { type: string; [key: string]: unknown }

/** A callee as a dotted name, `Math.max` or `liste.map`, or undefined for `f()()` or `a[i]()`. */
function dotted(node: unknown): string | undefined {
  const n = node as Node
  if (n.type === 'Identifier') return n.name as string
  if (n.type === 'ThisExpression') return 'this'
  if (n.type === 'MemberExpression' && !n.computed) {
    const object = dotted(n.object)
    const property = (n.property as Node).name as string
    return object === undefined ? property : `${object}.${property}`
  }
  return undefined
}

/** Whether a node declares or assigns the name: a function, class, variable or assignment. */
function defines(node: Node, name: string): boolean {
  if (node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration') {
    return (node.id as Node | null)?.name === name
  }
  if (node.type === 'VariableDeclarator') return bindings(node.id as Node).includes(name)
  if (node.type === 'AssignmentExpression') return (node.left as Node).name === name
  return false
}

/** The names a declaration's pattern binds: `[a, { b }]` binds a and b. */
function bindings(pattern: Node | null): string[] {
  if (!pattern) return []
  switch (pattern.type) {
    case 'Identifier':
      return [pattern.name as string]
    case 'ArrayPattern':
      return (pattern.elements as (Node | null)[]).flatMap(bindings)
    case 'ObjectPattern':
      return (pattern.properties as Node[]).flatMap((p) =>
        bindings((p.type === 'RestElement' ? p.argument : p.value) as Node),
      )
    case 'AssignmentPattern':
      return bindings(pattern.left as Node)
    case 'RestElement':
      return bindings(pattern.argument as Node)
    default:
      return []
  }
}
