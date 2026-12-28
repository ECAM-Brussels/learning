import type { Options } from '.'
import type { Expression } from '../../core'
import type { FinalOutput } from '../types'
import { formatError } from './execute'

/**
 * The verdict of a check, with what went wrong for the student when it fails,
 * the exercise's frequent mistake that the code makes, if one of the check's does,
 * and the traceback of an error raised in a call the check made, such as a function's.
 */
export type CheckResult = { passed: boolean; message?: string; mistake?: string; raised?: string }

/** A check of a student's code: older checks answer with a boolean. */
export type Check = (() => boolean | CheckResult | Promise<boolean | CheckResult>) & {
  /**
   * The wrong programs the check knows, each a whole answer a student might give,
   * keyed to the mistake it names for it: the tests check that it does.
   */
  examples?: Record<string, string>
  /**
   * Whether the examples are only what the check reads, a function for `toBehaveLike`,
   * rather than whole answers: the tests then ask this check alone to name them.
   */
  partial?: boolean
}

export type Value = string | number | boolean
export type Source = 'result' | 'stdout' | 'error' | 'output'
/** `called`: the code was followed by a call (`with`), whose silence is the function's, not the program's. */
type State = { negate?: boolean; math?: boolean; stdin?: string[]; called?: boolean }

/** An error only goes with a number: `toBe(42, 0.01)` compiles, `toBe('bonjour', 0.01)` doesn't. */
export type ErrorFor<E> = E extends number ? [error?: number] : []

/**
 * How a check that compares values reads them:
 * the `error` allowed on numbers, and the exercise's frequent `mistakes`, from the most frequent,
 * each what the coach says, keyed to the wrong answer that makes it, written as the right one is,
 * a program for a model, a value for a value.
 * A mistake that gives the right answer, as some can with some data, is no mistake.
 * They are compared within `error`, but never more strictly than by default,
 * so that a check that asks for the very float still recognizes a mistake written another way.
 * They don't change whether the check passes.
 */
export type Settings<M> = { error?: number; mistakes?: Record<string, M> }

/**
 * The settings of a check against a model program:
 * `given` is the code that the model and every mistake start with, such as the data, written once.
 */
export type ModelSettings = Settings<string> & { given?: string }

/** A check's settings, or the error alone; an error only goes with a number. */
export type SettingsFor<E> = E extends number
  ? [settings?: number | Settings<Value>]
  : [settings?: Omit<Settings<Value>, 'error'>]

const read = <M>(settings: number | Settings<M> | undefined): Settings<M> =>
  typeof settings === 'number' ? { error: settings } : (settings ?? {})

/** The code without its comments and the contents of its strings, whose characters aren't Python's. */
export const stripLiterals = (code: string) =>
  code.replaceAll(
    /#[^\n]*|"""(?:[^"]|"(?!""))*"""|'''(?:[^']|'(?!''))*'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g,
    (match) => (match.startsWith('#') ? '' : match.slice(0, 1).repeat(2)),
  )

/**
 * A call written as Python, `'moyenne([2, 4, 6])'`, to its arguments, `'[2, 4, 6]'`;
 * the arguments themselves, as source or a list of values, are kept.
 */
function readCall(name: string, call: string | readonly unknown[]) {
  if (typeof call !== 'string' || !call.startsWith(`${name}(`) || !call.endsWith(')')) return call
  const inner = call.slice(name.length + 1, -1)
  let depth = 0
  // Brackets inside a string argument, `f(")")`, don't count.
  for (const char of stripLiterals(inner)) {
    depth += '([{'.includes(char) ? 1 : ')]}'.includes(char) ? -1 : 0
    // `f(1) + f(2)`: the first parenthesis closes before the end, so this is no single call.
    if (depth < 0) return call
  }
  return inner
}

/** A check that knows its wrong programs, for the tests. */
const passes = (result: boolean | CheckResult) =>
  typeof result === 'boolean' ? result : result.passed

const withExamples = (
  check: Check,
  examples: Record<string, string> | undefined,
  partial = false,
): Check =>
  examples && Object.keys(examples).length > 0
    ? Object.assign(check, { examples, ...(partial ? { partial } : {}) })
    : check

/** The constructs `code.toUse` recognises. */
export type Construct =
  'for' | 'while' | 'if' | 'def' | 'lambda' | 'return' | 'import' | 'try' | 'with' | 'class'

export type PlotOptions = {
  /** How many points the curve has at least, 41 by default. */
  points?: number
  /** The index of the axes to read, among every figure's; any of them by default. */
  axes?: number
  /** How far the curve's values may be from the function's; NumPy's `allclose` by default. */
  error?: number
}

/** A function a curve is drawn from: NumPy code in `x`, or an expression of `expr`. */
type Fn = string | Expression<'output'>

/**
 * Whether two numbers are equal within `error`, or by default up to a relative error of 1e-9,
 * as Python's `math.isclose`: `0.1 + 0.2` is `0.3`, but `0` isn't `1e-17`.
 * `error = 0` asks for the very float, as when an exercise teaches how floats are rounded.
 */
export function close(a: number, b: number, error?: number) {
  if (a === b) return true
  const gap = Math.abs(a - b)
  return error === undefined ? gap <= 1e-9 * Math.max(Math.abs(a), Math.abs(b)) : gap <= error
}

/** The number a text is, or NaN: `Number('')` would be 0. */
export const toNumber = (text: string) => (text.trim() === '' ? Number.NaN : Number(text))

/** Whether Python's text for a value is the expected value: `True` is `true`, numbers are `close`. */
export function same(out: string, expected: Value, error?: number) {
  if (typeof expected === 'boolean') return out.toLowerCase() === String(expected)
  if (typeof expected === 'number') return close(toNumber(out), expected, error)
  return out === expected.trim()
}

/**
 * The texts a check reads.
 * For `output`, any of the result, everything printed, and the last line printed, whichever there is.
 */
export function candidates(out: FinalOutput, source: Source): string[] {
  if (source !== 'output') return [out[source] ?? '']
  const printed = out.stdout?.trim() ?? ''
  return [out.result ?? '', printed, printed.split('\n').at(-1) ?? ''].filter(
    (value) => value.trim() !== '',
  )
}

/** The mistake of code that reads values, when it neither prints nor ends on one. */
export const SHOWS_NOTHING =
  'Ton code calcule, mais ne montre rien\u00a0: écris le résultat seul sur la dernière ligne, ou affiche-le avec `print(…)`.'

export const RETURNS_NOTHING =
  'Ta fonction calcule, mais ne renvoie rien, donc `None`\u00a0: termine-la par `return`, suivi de la valeur à renvoyer.'

/** The code ran fine, but gave nothing to read: no result, nothing printed. */
const quiet = (out: FinalOutput) =>
  out.error === undefined && !out.result?.trim() && !out.stdout?.trim()

/** The name of the exception a traceback ends with, such as `ValueError`. */
const raised = (error: string) =>
  error
    .trim()
    .split('\n')
    .at(-1)
    ?.match(/^([\w.]+)(:|$)/)?.[1]

/** Checks of students' Python code, run through `output`. */
export function createExpect(output: (code: string, options?: Options) => Promise<FinalOutput>) {
  return function expect(code: string, state: State = {}) {
    const negate = state.negate ?? false
    const options = (extra: Partial<Options> = {}): Options => ({
      math: state.math ?? false,
      test: true,
      stdin: state.stdin,
      ...extra,
    })
    const run = (source = code) => output(source, options())
    /** A model program, after the code it is given. */
    const model = (source: string, given?: string) => (given ? `${given}\n${source}` : source)
    const models = (mistakes: Record<string, string> | undefined, given?: string) =>
      mistakes &&
      Object.fromEntries(
        Object.entries(mistakes).map(([text, wrong]) => [text, model(wrong, given)]),
      )
    const silent = (out: FinalOutput) => !state.called && quiet(out)

    /** Runs a check of `checks.py` on the code; `imports` is other code it runs, such as a model answer. */
    async function verdict(
      check: Record<string, unknown>,
      imports?: string,
      flipped = false,
    ): Promise<CheckResult> {
      const negated = negate !== flipped
      const program = `_learning_check(${JSON.stringify(JSON.stringify({ code, stdin: state.stdin, ...check }))})`
      const out = await output(program, options({ source: code, imports }))
      type Answer = {
        passed: boolean
        message?: string | null
        error?: string | null
        mistake?: string | null
        silent?: boolean
        returns_nothing?: boolean
        raised?: string | null
      }
      const result: Answer = out.error
        ? { passed: false, error: out.error }
        : (JSON.parse(out.result ?? '') as Answer)
      if (result.passed !== negated) return { passed: true }
      if (negated) return { passed: false }
      const message = result.error ? formatError(result.error, code) : result.message
      return {
        passed: false,
        ...(message ? { message } : {}),
        ...(result.mistake
          ? { mistake: result.mistake }
          : result.silent && !state.called
            ? { mistake: SHOWS_NOTHING }
            : result.returns_nothing
              ? { mistake: RETURNS_NOTHING }
              : {}),
        ...(result.raised ? { raised: result.raised } : {}),
      }
    }

    /** Checks of a text the code gives: its result, what it printed, its error, or the first two. */
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- T restricts what `toBe` accepts, as in `result<number>()`.
    function getMethods<T extends Value = Value>(source: Source) {
      return {
        /**
         * The value is the one the model answer gives: write the code that computes the answer rather than the answer.
         * For `result()` and `output()`, values are compared in Python:
         * lists, dictionaries, sets and NumPy arrays by their content,
         * and numbers up to a relative error of 1e-9, or within `error` if given.
         * With `output()`, what the student printed counts too.
         * For `stdout()` and `error()`, the texts are compared.
         * The exercise's frequent mistakes are wrong programs, compared in the same way (`Settings`),
         * and `given` the code they and the model start with, such as the data.
         * The tests of the model answers check that each mistake, given as the student's code, is named.
         *
         * @example
         * 'Résultat final': expect.output().toEqualThatOf('import numpy as np\nnp.linalg.norm([3, 4])')
         * 'diff2(1) est correct': expect.with('diff2(1)').result().toEqualThatOf('f(1 + epsilon + delta).dual.dual')
         * 'Résultat final': expect.output().toEqualThatOf('np.degrees(np.arccos(a @ b))', {
         *   given: 'import numpy as np\na = np.array([1, 0])\nb = np.array([0.5, 0.8])',
         *   mistakes: { 'Ton angle est en radians…': 'np.arccos(a @ b)' },
         * })
         */
        toEqualThatOf(right: string, settings?: number | ModelSettings): Check {
          const { error, given } = read<string>(settings) as ModelSettings
          const reference = model(right, given)
          const mistakes = models(read(settings).mistakes, given)
          if (source === 'result' || source === 'output') {
            const check = () =>
              verdict(
                { kind: 'equal-that-of', model: reference, source, error, mistakes },
                reference,
              )
            // A model after a call (`with`) isn't an answer a student would give.
            return state.called ? check : withExamples(check, mistakes)
          }
          return async () => {
            const [student, ran] = await Promise.all([run(), run(reference)])
            const text = async (program: string) => {
              const out = program === reference ? ran : await run(program)
              return (candidates(out, source)[0] ?? '').trim()
            }
            const equal = (value: string, expected: string, within = error) => {
              const [x, y] = [toNumber(value), toNumber(expected)]
              if (!Number.isNaN(x) && !Number.isNaN(y)) return close(x, y, within)
              return value.trim() === expected
            }
            const expected = await text(reference)
            const values = candidates(student, source)
            if (values.some((value) => equal(value, expected)) !== negate) return true
            if (negate) return false
            for (const [mistake, program] of Object.entries(mistakes ?? {})) {
              const wrong = await text(program)
              const loose = error === 0 ? undefined : error
              if (!equal(wrong, expected) && values.some((value) => equal(value, wrong, loose)))
                return { passed: false, mistake }
            }
            return silent(student) ? { passed: false, mistake: SHOWS_NOTHING } : false
          }
        },
        /**
         * The value is `expected`.
         * Numbers match up to a relative error of 1e-9, as Python's `math.isclose`, or within `error` if given;
         * `error = 0` asks for the very float Python computes, as when teaching how floats are rounded.
         * An error can only be given with a number.
         * `True` and `False` match `true` and `false`, and texts must be equal.
         * The exercise's frequent mistakes are wrong values, compared in the same way (`Settings`).
         *
         * @example
         * 'Le résultat vaut 42': expect.result().toBe(42)
         * '0.1 · 0.1 en Python': expect.output().toBe(0.1 * 0.1, 0)
         * 'Le code affiche Bonjour': expect.stdout().toBe('Bonjour')
         * 'Résultat final': expect.output().toBe(64, { mistakes: { 'Tu calcules 4 × 3…': 12 } })
         */
        toBe:
          <E extends T>(expected: E, ...[settings]: SettingsFor<E>): Check =>
          async () => {
            const { error, mistakes } = read<Value>(settings)
            const out = await run()
            const values = candidates(out, source).map((value) => value.trim())
            const gives = (answer: Value) => values.some((value) => same(value, answer, error))
            if (gives(expected) !== negate) return true
            if (negate) return false
            const loose = error === 0 ? undefined : error
            const mistake = Object.entries(mistakes ?? {}).find(
              ([, wrong]) =>
                !same(String(wrong), expected, error) &&
                values.some((value) => same(value, wrong, loose)),
            )?.[0]
            if (mistake !== undefined) return { passed: false, mistake }
            return source !== 'error' && silent(out)
              ? { passed: false, mistake: SHOWS_NOTHING }
              : false
          },
        /**
         * The text matches a regular expression.
         * No error counts as an empty one, so `not().error().toMatch(…)` holds when the code runs fine.
         *
         * @example
         * 'Le message salue': expect.stdout().toMatch(/bonjour/i)
         * "L'erreur est une division par zéro": expect.error().toMatch(/ZeroDivisionError/)
         */
        toMatch:
          (regex: RegExp): Check =>
          async () => {
            const values = candidates(await run(), source)
            return values.some((value) => regex.test(value)) === !negate
          },
        /**
         * The text passes a check of your own, a function given the text.
         * The exercise's frequent mistakes are checks of the same kind, that pass on a wrong text (`Settings`).
         *
         * @example
         * 'Le résultat est positif': expect.result().toSatisfy((text) => Number(text) > 0)
         */
        toSatisfy:
          (
            check: (result: string) => boolean | Promise<boolean>,
            settings: Omit<Settings<(result: string) => boolean>, 'error'> = {},
          ): Check =>
          async () => {
            const values = candidates(await run(), source)
            const passes = async (test: (result: string) => boolean | Promise<boolean>) =>
              (await Promise.all(values.map(async (value) => test(value)))).some(Boolean)
            if ((await passes(check)) !== negate) return true
            if (negate) return false
            for (const [mistake, wrong] of Object.entries(settings.mistakes ?? {})) {
              if (await passes(wrong)) return { passed: false, mistake }
            }
            return false
          },
      }
    }

    /** Checks of the code's text, `not` turning them around. */
    function codeChecks(negated: boolean) {
      const syntax =
        (check: string, name: string): Check =>
        () =>
          verdict({ kind: 'code', check, name }, undefined, negated)
      return {
        /**
         * The code matches a regular expression, without its comments and the contents of its strings:
         * `# epsilon` or `print("^")` don't count. Prefer `toCall`, `toUse`, `toImport` or `toDefine` when one fits,
         * and `toSatisfy` to read the text of a string.
         *
         * @example
         * 'Le code utilise epsilon': expect.code.toMatch(/epsilon/)
         * "linalg n'est pas utilisé": expect.code.not.toMatch(/linalg/)
         */
        toMatch:
          (regex: RegExp): Check =>
          () =>
            regex.test(stripLiterals(code)) !== (negate !== negated),
        /**
         * The code's text passes a check of your own, a function given the code.
         *
         * @example
         * 'Le code tient en 3 lignes': expect.code.toSatisfy((code) => code.trim().split('\n').length <= 3)
         */
        toSatisfy:
          (check: (code: string) => boolean): Check =>
          () =>
            check(code) !== (negate !== negated),
        /**
         * The code calls the function, read from its syntax: comments and strings don't count.
         * A dotted name, such as `'np.linalg.solve'`, also matches the function imported on its own, as `solve(…)`;
         * a plain name, such as `'sum'`, matches only that name, not `np.sum`.
         *
         * @example
         * 'np.cross est utilisé': expect.code.toCall('np.cross')
         * "sum n'est pas utilisé": expect.code.not.toCall('sum')
         */
        toCall: (name: string) => syntax('call', name),
        /**
         * The code uses the construct, read from its syntax:
         * `'for'` (a loop, or a comprehension), `'while'`, `'if'`, `'def'`, `'lambda'`, `'return'`, `'import'`, `'try'`, `'with'` or `'class'`.
         *
         * @example
         * 'Le code utilise une boucle while': expect.code.toUse('while')
         * 'Pas de boucle for': expect.code.not.toUse('for')
         */
        toUse: (construct: Construct) => syntax('use', construct),
        /**
         * The code imports the module, as `import numpy` or `from numpy.linalg import solve`.
         *
         * @example
         * 'numpy est importé': expect.code.toImport('numpy')
         */
        toImport: (module: string) => syntax('import', module),
        /**
         * The code defines the function, class or variable.
         *
         * @example
         * 'La fonction carre est définie': expect.code.toDefine('carre')
         */
        toDefine: (name: string) => syntax('define', name),
      }
    }

    /** Checks of the open figure, read as a property of the axes at `index`. */
    const figure = (property: string, index = 0) =>
      expect(`${code}\n_learning_figure(${JSON.stringify(property)}, ${index})`, {
        ...state,
        called: true,
      })

    return {
      /**
       * Checks of the code's text, without running it: `code.not` turns them around.
       *
       * @example
       * 'numpy est importé': expect.code.toImport('numpy')
       */
      code: { ...codeChecks(false), not: codeChecks(true) },
      /**
       * Checks of the error the code raises, its whole traceback as text: see also `toRaise`.
       *
       * @example
       * "L'erreur est une division par zéro": expect.with('inverse(0)').error().toMatch(/ZeroDivisionError/)
       */
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- T restricts what `toBe` accepts, as in `result<number>()`.
      error: <T extends Value>() => getMethods<T>('error'),
      /**
       * Checks of the answer the code returns or prints:
       * its result, everything it printed, or the last line it printed.
       * Students often print their answer rather than give it on the last line:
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
       * 'Le résultat est celui du modèle': expect.result().toEqualThatOf('sum(range(10))')
       */
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- T restricts what `toBe` accepts, as in `result<number>()`.
      result: <T extends Value>() => getMethods<T>('result'),
      /**
       * Checks of what the code printed with `print`, as text.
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
        toExist: (): Check => () => verdict({ kind: 'function-exists', name }),
        /**
         * The function returns what the model answer's function of the same name does, for each call.
         * Each call is written as Python, `'moyenne([2, 4, 6])'`;
         * the list of its arguments, `[[2, 4, 6]]`, is kept for arguments that JavaScript holds, such as a graph.
         * Values are compared as in `toEqualThatOf`, numbers within `error` if given.
         * On failure, the student sees which call failed:
         * a wrong value, a value printed rather than returned, or an error.
         * The exercise's frequent mistakes are wrong models, defining the same function (`Settings`):
         * the coach names one when the calls made up to the one that fails give what it gives.
         * `given` is the code the model and every mistake start with.
         *
         * @example
         * 'moyenne est correcte': expect.function('moyenne').toBehaveLike(
         *   'def moyenne(l):\n    return sum(l) / len(l)',
         *   ['moyenne([2, 4, 6])', 'moyenne([1, 2])', 'moyenne([-1, 1])'],
         *   { mistakes: { 'Divise par le nombre de notes…': 'def moyenne(l):\n    return sum(l) / 2' } },
         * )
         */
        toBehaveLike: (
          right: string,
          calls: (string | readonly unknown[])[],
          settings?: number | ModelSettings,
        ): Check => {
          const { error, given, mistakes } = read<string>(settings) as ModelSettings
          const reference = model(right, given)
          const wrong = models(mistakes, given)
          const check = () =>
            verdict(
              {
                kind: 'function-behaves',
                name,
                model: reference,
                calls: calls.map((call) => readCall(name, call)),
                error,
                mistakes: wrong,
              },
              reference,
            )
          return state.called ? check : withExamples(check, wrong, true)
        },
        /**
         * The function passes a check of your own, for each call: for answers with several right forms,
         * such as any shortest path, or any order that respects the constraints.
         * `checker` is Python that defines `check(f, *arguments)`:
         * it receives the student's function, calls it as it needs, such as on a copy of the arguments,
         * and returns None when the answer is right, or else the message the student sees.
         * Calls are written as in `toBehaveLike`; an error the function raises is reported with its call.
         *
         * @example
         * 'tri renvoie une liste triée': expect.function('tri').toPass(
         *   'def check(tri, l):\n    if tri(l) != sorted(l):\n        return f"tri({l}) ne trie pas"',
         *   ['tri([3, 1, 2])', 'tri([])'],
         * )
         */
        toPass:
          (checker: string, calls: (string | readonly unknown[])[]): Check =>
          () =>
            verdict(
              {
                kind: 'function-passes',
                name,
                checker,
                calls: calls.map((call) => readCall(name, call)),
              },
              checker,
            ),
      }),

      /**
       * Checks of the figures the code draws with Matplotlib, for exercises with `math`.
       * Each closes the figures once read.
       */
      matplotlib: {
        /**
         * A curve of the function, on any axes: its first and last points at `a` and `b`,
         * at least 41 points by default, and its values those of `fn`.
         * `fn` is NumPy code in `x`, such as `'np.sin(x)'`, or an expression of `expr`.
         * `settings` changes the number of points, the axes to read (counted from 0), or the error allowed on values,
         * and gives the exercise's frequent mistakes, wrong functions whose curve the student may draw instead (`Settings`).
         * On failure, the student sees why: no curve, wrong ends, too few points, or other values.
         *
         * @example
         * 'La courbe est tracée': expect.matplotlib.plot('np.sin(x)', -3, 3)
         * 'La tangente est tracée': expect.matplotlib.plot(expr('2x - 1'), 0, 2, { points: 2 })
         */
        plot:
          (
            fn: Fn,
            a: number,
            b: number,
            settings: number | (PlotOptions & Pick<Settings<Fn>, 'mistakes'>) = {},
          ): Check =>
          async () => {
            // A number of points was once the count to exceed.
            const {
              points = 41,
              mistakes = {},
              ...rest
            } = typeof settings === 'number' ? { points: settings + 1 } : settings
            const python = (f: Fn) => (typeof f === 'string' ? f : f.python(true))
            const wrong = await Promise.all(
              Object.entries(mistakes).map(async ([text, f]) => [text, await python(f)] as const),
            )
            return verdict({
              kind: 'plot',
              fn: await python(fn),
              a,
              b,
              points,
              mistakes: Object.fromEntries(wrong),
              ...rest,
            })
          },
        /**
         * A scatter plot with these points, in any order:
         * the coordinates as lists of numbers, or Python source.
         *
         * @example
         * 'Les mesures sont placées': expect.matplotlib.scatter([1, 2, 3], [1, 4, 9])
         */
        scatter:
          (
            x: string | readonly number[],
            y: string | readonly number[],
            settings: Omit<PlotOptions, 'points'> = {},
          ): Check =>
          () => {
            const source = (values: string | readonly number[]) =>
              typeof values === 'string' ? values : JSON.stringify(values)
            return verdict({ kind: 'scatter', x: source(x), y: source(y), ...settings })
          },
        /**
         * A curve through these points, in this order, as `plt.plot(x, y)` draws it:
         * the coordinates as lists of numbers, or Python source.
         * For a function known only at some points; a curve of a formula is `plot`.
         *
         * @example
         * 'La ligne brisée est tracée': expect.matplotlib.line([0, 1, 2], [0, 1, 0])
         */
        line:
          (
            x: string | readonly number[],
            y: string | readonly number[],
            settings: Omit<PlotOptions, 'points'> = {},
          ): Check =>
          () => {
            const source = (values: string | readonly number[]) =>
              typeof values === 'string' ? values : JSON.stringify(values)
            return verdict({ kind: 'line', x: source(x), y: source(y), ...settings })
          },
        /**
         * Checks of the number of axes in the figures, as made by `plt.subplots`.
         *
         * @example
         * 'Deux graphiques': expect.matplotlib.axesCount().toBe(2)
         */
        axesCount: () => figure('axes').result<number>(),
        /**
         * The grid is shown, on the first axes or those at `index`.
         *
         * @example
         * 'La grille est affichée': expect.matplotlib.grid()
         */
        grid: (index = 0) => figure('grid', index).result<boolean>().toBe(true),
        /**
         * Both axes are named, on the first axes or those at `index`: their names match `x` and `y`, any name by default.
         * On failure, the student sees which axis has no name, or another one.
         *
         * @example
         * 'Les axes sont nommés': expect.matplotlib.axesNamed()
         * 'Les axes sont nommés t et v': expect.matplotlib.axesNamed(/t/, /v/)
         */
        axesNamed:
          (x = /\S/, y = /\S/, index = 0): Check =>
          async () => {
            const named = async (axis: 'x' | 'y', regex: RegExp) =>
              passes(await figure(`${axis}label`, index).result().toMatch(regex)())
            const [xNamed, yNamed] = await Promise.all([named('x', x), named('y', y)])
            if (xNamed && yNamed) return true
            const axes = [xNamed ? '' : 'x', yNamed ? '' : 'y'].filter(Boolean)
            return {
              passed: false,
              message:
                axes.length === 2
                  ? `les axes x et y n'ont pas le nom demandé`
                  : `l'axe ${axes[0]} n'a pas le nom demandé`,
            }
          },
        /**
         * Checks of the legend's texts, one per line.
         *
         * @example
         * 'La légende nomme le sinus': expect.matplotlib.legend().toMatch(/sinus/i)
         */
        legend: (index = 0) => figure('legend', index).result<string>(),
        /**
         * Checks of the number of curves on the first axes, or those at `index`.
         *
         * @example
         * 'Trois courbes': expect.matplotlib.lineCount().toBe(3)
         */
        lineCount: (index = 0) => figure('lines', index).result<number>(),
        /**
         * Checks that both axes have the same scale, as with `plt.axis('equal')`.
         *
         * @example
         * 'Les axes ont la même échelle': expect.matplotlib.sameScale().toBe(true)
         */
        sameScale: (index = 0) => figure('aspect', index).result<boolean>(),
        /**
         * Checks of the title.
         *
         * @example
         * 'Le titre parle du sinus': expect.matplotlib.title().toMatch(/sinus/i)
         */
        title: (index = 0) => figure('title', index).result<string>(),
        /**
         * Checks of the horizontal axis's name.
         *
         * @example
         * "L'axe x est nommé": expect.matplotlib.xLabel().toMatch(/x/)
         */
        xLabel: (index = 0) => figure('xlabel', index).result<string>(),
        /**
         * Checks of the horizontal axis's scale: `'linear'` or `'log'`.
         *
         * @example
         * "L'axe x est logarithmique": expect.matplotlib.xScale().toBe('log')
         */
        xScale: (index = 0) => figure('xscale', index).result<string>(),
        /**
         * Checks of the vertical axis's name.
         *
         * @example
         * "L'axe y est nommé": expect.matplotlib.yLabel().toMatch(/y/)
         */
        yLabel: (index = 0) => figure('ylabel', index).result<string>(),
        /**
         * Checks of the vertical axis's scale: `'linear'` or `'log'`.
         *
         * @example
         * "L'axe y est logarithmique": expect.matplotlib.yScale().toBe('log')
         */
        yScale: (index = 0) => figure('yscale', index).result<string>(),
      },

      /**
       * The checks that follow, turned around.
       *
       * @example
       * "Le code s'exécute sans erreur": expect.not().toError()
       */
      not: () => expect(code, { ...state, negate: !negate }),

      /**
       * The value of the code's last line is `expected`, Python source compared as a Python value:
       * lists, dictionaries, sets and NumPy arrays by their content, numbers within `error` if given.
       * The exercise's frequent mistakes are wrong values, in Python source too (`Settings`).
       *
       * @example
       * 'La liste est triée': expect.with('trier([3, 1, 2])').toEqual('[1, 2, 3]')
       */
      toEqual:
        (expected: string, settings?: number | Settings<string>): Check =>
        () =>
          verdict({ kind: 'equal', expected, ...read(settings) }),
      /**
       * The code raises an error.
       *
       * @example
       * "Le code s'exécute sans erreur": expect.not().toError()
       */
      toError: (): Check => async () => ((await run()).error !== undefined) !== negate,
      /**
       * The code raises an error, of this exception if given, such as `'ValueError'`.
       * On failure, the student sees which exception was raised, if any.
       *
       * @example
       * 'racine(-1) lève ValueError': expect.with('racine(-1)').toRaise('ValueError')
       */
      toRaise:
        (exception?: string): Check =>
        async () => {
          const { error } = await run()
          const kind = error === undefined ? undefined : raised(error)
          const passed = error !== undefined && (exception === undefined || kind === exception)
          if (passed !== negate) return { passed: true }
          if (negate) return { passed: false }
          return {
            passed: false,
            message:
              kind === undefined
                ? `aucune erreur n'est levée, au lieu de ${exception ?? 'une erreur'}`
                : `${kind} est levée, au lieu de ${exception}`,
          }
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
      toReturn: <E extends Value>(expected: E, ...settings: SettingsFor<E>) =>
        expect(code, state)
          .result<E>()
          .toBe(expected, ...settings),
      /**
       * The code returns or prints `expected`, even after other lines: as `output().toBe`.
       * Students often print their answer: prefer it to `toReturn` for a final answer.
       *
       * @example
       * 'La réponse est 42': expect.toShow(42)
       * '0.1 · 0.1 en Python': expect.toShow(0.1 * 0.1, 0)
       */
      toShow: <E extends Value>(expected: E, ...settings: SettingsFor<E>) =>
        expect(code, state)
          .output<E>()
          .toBe(expected, ...settings),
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
      with: (more: string) => expect(`${code}\n${more}`, { ...state, called: true }),
      /**
       * Runs the code with these lines for `input()`, read in order.
       * As in a terminal, `input()` prints its prompt and the line read:
       * check what is printed with `toShow`, which reads the last line, or `stdout().toMatch`.
       *
       * @example
       * 'Bonjour Alice': expect.withInput('Alice').toShow('Bonjour Alice')
       * 'Somme de 3 et 4': expect.withInput('3', '4').toShow(7)
       */
      withInput: (...lines: string[]) => expect(code, { ...state, stdin: lines }),
    }
  }
}
