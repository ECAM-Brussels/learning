import { CheckMark, Coach, Code } from '@learning/components'
import { createStep, omitFromJSON } from '@learning/core'
import { python, type Check, type CheckResult } from '@learning/repl'
import { explainError, type ErrorExplanation } from '@learning/repl/python/explain'
import { mapAsync } from 'es-toolkit'
import { createMemo, createProjection, For, Show } from 'solid-js'
import * as v from 'valibot'
import { commonMistakes, type CodeChecks, type Mistakes } from './mistakes'

/** Older checks answer with a boolean, newer ones with a verdict that can explain a failure. */
const verdict = (result: boolean | CheckResult): CheckResult =>
  typeof result === 'boolean' ? { passed: result } : result

type Expect = ReturnType<typeof python.expect>

const Tests = v.pipe(
  v.custom<(expect: Expect) => Record<string, Check>>((val) => typeof val === 'function'),
  v.transform((generator) => (code: string, options?: { math: boolean }) => {
    const expect = python.expect(code, options)
    return Object.entries(generator(expect)).map(([desc, fn]) => ({ desc, fn }))
  }),
)

/**
 * What the coach tells a student whose code is wrong:
 * the first of the exercise's `mistakes` that the code makes, a cause read in the code,
 * then the frequent mistake that a failing test names, from the value it reads,
 * then a mistake of any exercise (`^` for a power, `3.14` for π),
 * or else what the error the code raises means, or that a failing test's call raises.
 */
export async function findMistake(
  code: string,
  math: boolean,
  tests: readonly (boolean | CheckResult)[],
  mistakes?: (code: CodeChecks) => Mistakes,
): Promise<ErrorExplanation | undefined> {
  const checks = python.expect(code, { math }).code
  const first = async (candidates: Mistakes) => {
    for (const [text, check] of Object.entries(candidates)) {
      if (verdict(await check()).passed) return { text }
    }
    return undefined
  }
  const failed = tests.map(verdict).filter((test) => !test.passed)
  const named = failed.find((test) => test.mistake)?.mistake
  const mistake =
    (await first(mistakes?.(checks) ?? {})) ??
    (named ? { text: named } : await first(commonMistakes(checks)))
  if (mistake) return mistake
  const { error } = await python.output(code, { math })
  const raised = error ?? failed.find((test) => test.raised)?.raised
  return raised === undefined ? undefined : explainError(raised, code)
}

/**
 * The coach's word on a wrong answer to a Python exercise, from `findMistake`,
 * for a step derived from `PythonCode` that writes its own feedback.
 */
export function PythonMistake(props: {
  code: string
  math?: boolean
  /** The verdicts of the exercise's tests, whose `mistake` comes first. */
  tests?: readonly (boolean | CheckResult)[]
  mistakes?: ((code: CodeChecks) => Mistakes) | undefined
}) {
  const mistake = createMemo(
    () => findMistake(props.code, props.math ?? false, props.tests ?? [], props.mistakes),
    { name: 'python-mistake' },
  )
  return (
    <Show when={mistake()}>
      {(mistake) => (
        <Coach>
          <Show when={mistake().line}>
            {(line) => (
              <strong>
                Ligne {line()}
                {'\u00a0'}:{' '}
              </strong>
            )}
          </Show>
          {/* Code is written between backticks: every other part. */}
          {mistake()
            .text.split('`')
            .map((part, i) => (i % 2 === 1 ? <code>{part}</code> : part))}
        </Coach>
      )}
    </Show>
  )
}

/**
 * A Python exercise: the student writes code in an editor, runs it in the page,
 * and it is corrected by checks written with `expect`.
 * Each check has a description, shown with a check mark or a cross,
 * and the reason when it fails, such as `moyenne([5]) renvoie 5, au lieu de 5.0`.
 * The answer is right when every check passes.
 * Hover `expect`'s methods in `tests` for their description and an example.
 *
 * @example
 * <PythonCode
 *   id="moyenne"
 *   prompt={<p>Définissez une fonction <code>moyenne(l)</code> qui renvoie la moyenne d'une liste.</p>}
 *   initialCode={'def moyenne(l):\n    '}
 *   tests={(expect) => ({
 *     'moyenne est correcte': expect.function('moyenne').toBehaveLike(
 *       'def moyenne(l):\n    return sum(l) / len(l)',
 *       [[[2, 4, 6]], [[1, 2]], [[-1, 1]]],
 *     ),
 *     "statistics n'est pas utilisé": expect.code.not.toImport('statistics'),
 *   })}
 * />
 * // With NumPy and a plot:
 * <PythonCode
 *   id="sinus"
 *   math
 *   prompt={<p>Tracez le graphe de la fonction sinus sur [-3, 3].</p>}
 *   tests={(expect) => ({ 'La courbe est tracée': expect.matplotlib.plot('np.sin(x)', -3, 3) })}
 * />
 */
export const PythonCode = createStep({
  schema: {
    data: {
      /** The statement, shown above the editor. */
      prompt: 'jsx',
      /**
       * The checks: a function given `expect`, returning a description for each check.
       *
       * @example
       * tests={(expect) => ({
       *   'carre(3) vaut 9': expect.with('carre(3)').toReturn(9),
       *   'La réponse est affichée': expect.toShow(42),
       * })}
       */
      tests: omitFromJSON(Tests),
      /**
       * The frequent mistakes the exercise reads in the code's text, from the most frequent:
       * a function given `expect.code`, returning what the coach says for each,
       * keyed to a check that passes when the code makes it.
       * A mistake that gives a wrong value goes with the test it fails, in its `mistakes`.
       * A student whose answer is wrong hears about the first of these the code makes, a cause,
       * then the one a failing test names, then those of any exercise (`^` for a power, `3.14` for π),
       * or else about the error the code raises.
       * Code in the text goes between backticks. They don't change the grade.
       *
       * @example
       * mistakes={(code) => ({
       *   '`math.log` calcule le logarithme naturel\u00a0: le logarithme en base 10 s’écrit `math.log10`.':
       *     code.toCall('math.log'),
       * })}
       */
      mistakes: omitFromJSON(
        v.optional(v.custom<(code: CodeChecks) => Mistakes>((val) => typeof val === 'function')),
      ),
      /**
       * `'automatic'` runs the code as the student types, by default;
       * `'manual'` runs it only on ▶, for long computations.
       */
      mode: v.optional(v.union([v.literal('automatic'), v.literal('manual')]), 'automatic'),
      /**
       * `'side'` puts the figure and the console to the right of the editor, as in a playground;
       * by default they go below. Not saved: it changes only how the exercise looks.
       */
      layout: omitFromJSON(v.optional(v.union([v.literal('below'), v.literal('side')]))),
      /** Adds NumPy and dual numbers, and shows Matplotlib figures and LaTeX results. */
      math: v.optional(v.boolean(), false),
      /**
       * Whether the page's coach explains an error of the code, in French, under it, and says what to try,
       * as « Ligne 3 : Python ne connaît pas `y` … »; `false` shows only Python's message.
       * Not saved: it changes only what the student sees.
       */
      explainErrors: omitFromJSON(v.optional(v.boolean(), true)),
      /** The code in the editor at first, to complete: `\n` starts a new line. */
      initialCode: v.optional(v.string(), ''),
    },
    inputs: { code: v.string() },
  },
  grade: async (ctx) => {
    const tests = await mapAsync(
      ctx.data.tests(ctx.inputs.code, { math: ctx.data.math }),
      async (t) => t.fn(),
    )
    return tests.every((test) => verdict(test).passed)
  },
  // Each wrong program a check knows, as `toEqualThatOf`'s and `toBehaveLike`'s mistakes give them.
  wrongAnswers: (data) =>
    data.tests('', { math: data.math }).flatMap(({ fn }, index) => {
      const examples = Object.entries(fn.examples ?? {})
      return examples.map(([mistake, code]) => ({
        mistake,
        answer: { code },
        named: async () => {
          const tests = data.tests(code, { math: data.math })
          const named = fn.partial
            ? verdict(await tests[index]!.fn()).mistake
            : (
                await findMistake(
                  code,
                  data.math,
                  await mapAsync(tests, async (t) => t.fn()),
                  data.mistakes,
                )
              )?.text
          // Another mistake of the same check gives the same value with these data, which tell them apart no more.
          return examples.some(([text]) => text === named) ? mistake : named
        },
      }))
    }),
  initialState: (data) => ({ code: data.initialCode }),
  prompt: (ctx) => {
    return (
      <>
        {ctx.data.prompt}
        <Code
          lang="python"
          children={ctx.draft.current.code ?? ctx.data.initialCode}
          onChange={ctx.draft.set.bind(null, 'code')}
          math={ctx.data.math}
          run={ctx.draft.saved?.code ?? true}
          mode={ctx.data.mode}
          layout={ctx.data.layout}
          explainErrors={ctx.data.explainErrors}
        />
      </>
    )
  },
  feedback: (ctx) => {
    const tests = createProjection(
      () =>
        mapAsync(ctx.data.tests(ctx.inputs.code, { math: ctx.data.math }), async (t) => ({
          desc: t.desc,
          ...verdict(await t.fn()),
        })),
      [],
    )
    const passed = createMemo(() => tests.filter((t) => t.passed).length)
    return (
      <>
        <Show when={!ctx.correct}>
          <PythonMistake
            code={ctx.inputs.code}
            math={ctx.data.math}
            tests={tests}
            mistakes={ctx.data.mistakes}
          />
        </Show>
        <details class="not-prose">
          <summary>
            {passed()} test{passed() !== 1 ? 's' : ''} correct{passed() !== 1 ? 's' : ''} sur{' '}
            {tests.length}
            <CheckMark value={tests.every((t) => t.passed)} />
          </summary>
          <ul class="list-disc pl-4">
            <For each={tests}>
              {(test) => (
                <li>
                  <code>{test.desc}</code> <CheckMark value={test.passed} />
                  <Show when={test.message}>
                    <div class="text-sm whitespace-pre-wrap text-red-800">{test.message}</div>
                  </Show>
                </li>
              )}
            </For>
          </ul>
        </details>
      </>
    )
  },
  name: 'python/Code/PythonCode',
})
