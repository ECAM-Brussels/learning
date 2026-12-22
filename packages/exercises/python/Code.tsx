import { CheckMark, Coach, Code } from '@learning/components'
import { createStep, omitFromJSON } from '@learning/core'
import { python, type Check, type CheckResult } from '@learning/repl'
import { explainError, type ErrorExplanation } from '@learning/repl/python/explain'
import { mapAsync } from 'es-toolkit'
import { createMemo, createProjection, For, Show } from 'solid-js'
import * as v from 'valibot'
import { commonMistakes, type Mistakes } from './mistakes'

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
 * the first of the exercise's frequent mistakes the code makes, then of those of any exercise,
 * or else what the error it raises means. Nothing when none of these explains it.
 */
export async function findMistake(
  code: string,
  math: boolean,
  mistakes?: (expect: Expect) => Mistakes,
): Promise<ErrorExplanation | undefined> {
  const expect = python.expect(code, { math })
  const checks = { ...mistakes?.(expect), ...commonMistakes(expect) }
  for (const [text, check] of Object.entries(checks)) {
    if (verdict(await check()).passed) return { text }
  }
  const { error } = await python.output(code, { math })
  return error === undefined ? undefined : explainError(error, code)
}

/**
 * The coach's word on a wrong answer to a Python exercise, from `findMistake`,
 * for a step derived from `PythonCode` that writes its own feedback.
 */
export function PythonMistake(props: {
  code: string
  math?: boolean
  mistakes?: ((expect: Expect) => Mistakes) | undefined
}) {
  const mistake = createMemo(() => findMistake(props.code, props.math ?? false, props.mistakes), {
    name: 'python-mistake',
  })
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
       * The exercise's frequent mistakes, from the most frequent:
       * a function given `expect`, returning what the coach says for each, keyed to a check that passes when the code makes it.
       * A student whose answer is wrong hears about the first the code makes,
       * then about those of any exercise (`^` for a power, `3.14` for π), or else about the error the code raises.
       * Code in the text goes between backticks. They don't change the grade.
       *
       * @example
       * mistakes={(expect) => ({
       *   'Ton angle est en radians\u00a0: convertis-le en degrés avec `np.degrees(…)`.':
       *     expect.output().toEqualThatOf('import numpy as np\nnp.arccos(0.5)'),
       * })}
       */
      mistakes: omitFromJSON(
        v.optional(v.custom<(expect: Expect) => Mistakes>((val) => typeof val === 'function')),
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
          <PythonMistake code={ctx.inputs.code} math={ctx.data.math} mistakes={ctx.data.mistakes} />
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
