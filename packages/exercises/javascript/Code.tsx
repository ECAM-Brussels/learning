import { CheckMark, Code } from '@learning/components'
import { createStep, omitFromJSON, StepContext } from '@learning/core'
import { javascript, type Check, type CheckResult, type JavaScriptApi } from '@learning/repl'
import { mapAsync } from 'es-toolkit'
import { createMemo, createProjection, For, Show, useContext } from 'solid-js'
import * as v from 'valibot'

type Expect = ReturnType<typeof javascript.expect>
type Data = {
  tests: (expect: Expect) => Record<string, Check>
  lang: 'javascript' | 'typescript'
  html?: string | undefined
  framework?: 'solid' | 'react' | undefined
  root?: string | undefined
  api?: JavaScriptApi | undefined
}

/** The editor's language: a framework's code has JSX. */
const chooseLang = (data: Data) =>
  data.framework ? (data.lang === 'typescript' ? 'tsx' : 'jsx') : data.lang

const verdict = (result: boolean | CheckResult): CheckResult =>
  typeof result === 'boolean' ? { passed: result } : result

const run = (data: Data, code: string) =>
  mapAsync(
    Object.entries(
      data.tests(
        javascript.expect(code, {
          lang: chooseLang(data),
          ...(data.html ? { html: data.html } : {}),
          ...(data.framework ? { framework: data.framework } : {}),
          ...(data.root ? { root: data.root } : {}),
          ...(data.api ? { api: data.api } : {}),
        }),
      ),
    ),
    async ([desc, check]) => ({ desc, ...verdict(await check()) }),
  )

/**
 * A JavaScript or TypeScript exercise: the student writes code in an editor, runs it in the page,
 * and it is corrected by checks written with `expect`.
 * The code runs in a sandboxed page of its own, shown under the editor as soon as it puts something in it:
 * `html` gives what that page starts with, and `expect.dom(selector)` checks what the code built.
 * Each check has a description, shown with a check mark or a cross, and the reason when it fails.
 * The answer is right when every check passes.
 * Hover `expect`'s methods in `tests` for their description and an example.
 *
 * @example
 * <JavaScriptCode
 *   id="carre"
 *   prompt={<p>Définissez une fonction <code>carre</code>.</p>}
 *   initialCode="const carre = (x) => "
 *   tests={(expect) => ({
 *     'carre est correcte': expect.function('carre').toBehaveLike('const carre = (x) => x * x', [[3], [-2], [0.5]]),
 *     "Pas d'appel à Math.pow": expect.code.not.toCall('Math.pow'),
 *   })}
 * />
 * // Building the page:
 * <JavaScriptCode
 *   id="titre"
 *   html={'<h1 id="titre"></h1>'}
 *   prompt={<p>Écrivez « Bonjour » dans le titre.</p>}
 *   tests={(expect) => ({ 'Le titre dit bonjour': expect.dom('#titre').toHaveText('Bonjour') })}
 * />
 * // A Solid component, `App`, clicked by the checks:
 * <JavaScriptCode
 *   id="compteur"
 *   framework="solid"
 *   lang="typescript"
 *   prompt={<p>Écrivez un composant <code>App</code> : un bouton qui compte ses clics.</p>}
 *   tests={(expect) => ({
 *     'Le bouton affiche 0': expect.dom('button').toHaveText('0'),
 *     'Deux clics donnent 2': expect.click('button').click('button').dom('button').toHaveText('2'),
 *   })}
 * />
 * // A component that loads its data from a server, `import { api } from './api'`:
 * import { createApi } from './_courses-api'
 * import source from './_courses-api.ts?raw'
 * <JavaScriptCode
 *   id="courses"
 *   framework="solid"
 *   api={{ create: createApi, source }}
 *   tests={(expect) => ({
 *     'Un message pendant le chargement': expect.dom('.chargement').toExist(),
 *     'La liste une fois reçue': expect.respond().dom('li').toHaveCount(3),
 *   })}
 * />
 */
export const JavaScriptCode = createStep({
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
      tests: omitFromJSON(
        v.custom<(expect: Expect) => Record<string, Check>>((value) => typeof value === 'function'),
      ),
      /** `'typescript'` lets the student write types; they are removed before running, not checked. */
      lang: v.optional(v.union([v.literal('javascript'), v.literal('typescript')]), 'javascript'),
      /** The HTML the code's page starts with, such as `<canvas id="dessin"></canvas>`. */
      html: v.optional(v.string()),
      /**
       * The framework the student writes a component for, in JSX:
       * the component is put on the page once the code has run, and checks can click and type in it.
       */
      framework: v.optional(v.union([v.literal('solid'), v.literal('react')])),
      /** The component put on the page, `App` by default. */
      root: v.optional(v.string()),
      /**
       * A server the student's code imports as `api` from `./api`, its methods called asynchronously:
       * `create` returns an object of methods, and runs from its source in the code's page, so it uses nothing outside its body;
       * `source`, the text of its module (`import source from './_api.ts?raw'`), types `api` in the editor,
       * the module exporting `create` as `createApi`, and importing nothing.
       * When the student runs the code, each call is answered after `delay` milliseconds, 600 by default;
       * the checks of a component answer its calls themselves, with `respond()` and `fail()`.
       * Not saved, as `tests`.
       */
      api: omitFromJSON(
        v.optional(
          v.custom<JavaScriptApi>(
            (value) =>
              typeof value === 'object' &&
              value !== null &&
              typeof (value as { create?: unknown }).create === 'function',
          ),
        ),
      ),
      /**
       * `'automatic'` runs the code as the student types, by default;
       * `'manual'` runs it only on ▶.
       */
      mode: v.optional(v.union([v.literal('automatic'), v.literal('manual')]), 'automatic'),
      /**
       * `'side'` puts the page and the console to the right of the editor, as in a playground;
       * by default they go below. Not saved: it changes only how the exercise looks.
       */
      layout: omitFromJSON(v.optional(v.union([v.literal('below'), v.literal('side')]))),
      /** The code in the editor at first, to complete. */
      initialCode: v.optional(v.string(), ''),
    },
    inputs: { code: v.string() },
  },
  grade: async (ctx) => (await run(ctx.data, ctx.inputs.code)).every((test) => test.passed),
  initialState: (data) => ({ code: data.initialCode }),
  prompt: (ctx) => {
    const step = useContext(StepContext)
    /** The editor's folder: the exercise's id, and its place in a sequence, where `./api` is its server. */
    const folder = () => {
      const context = step?.()
      if (!context) return undefined
      const { sequenceId, sequencePosition, position } = context
      return sequencePosition || position
        ? `${sequenceId}-${sequencePosition}-${position}`
        : sequenceId
    }
    return (
      <>
        {ctx.data.prompt}
        <Code
          lang={chooseLang(ctx.data)}
          framework={ctx.data.framework}
          root={ctx.data.root}
          path={folder()}
          server={ctx.data.api}
          children={ctx.draft.current.code ?? ctx.data.initialCode}
          onChange={ctx.draft.set.bind(null, 'code')}
          html={ctx.data.html}
          run={ctx.draft.saved?.code ?? true}
          mode={ctx.data.mode}
          layout={ctx.data.layout}
        />
      </>
    )
  },
  feedback: (ctx) => {
    const tests = createProjection(() => run(ctx.data, ctx.inputs.code), [])
    const passed = createMemo(() => tests.filter((t) => t.passed).length)
    return (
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
    )
  },
  name: 'javascript/Code/JavaScriptCode',
})
