import { faPause, faPlay } from '@fortawesome/free-solid-svg-icons'
import { Attempt, Coach, Deck, Fa, Latex, MathField } from '@learning/components'
import { createStep, expr, tex } from '@learning/core'
import { Factor } from '@learning/exercises/math/algebra/Factor'
import { Integrate } from '@learning/exercises/math/calculus/Integrate'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { PythonCode } from '@learning/exercises/python/Code'
import type { JSX } from '@solidjs/web'
import { dedent } from 'es-toolkit/string'
import { createMemo, createSignal, For, Loading, Show } from 'solid-js'
import { bank } from '../exercises/_bank'

export const accent = '#eb811b'
export const dark = '#23373b'
export const muted = '#94a3b8'

/** A limit whose remediation asks to factor its numerator first. */
export const Limit = createStep({
  schema: {
    data: { numerator: 'expr', denominator: 'expr', a: 'expr', limit: 'expr' },
    inputs: { attempt: 'expr' },
  },
  prompt: (ctx) => (
    <>
      <p>Calculez la limite suivante.</p>
      <Attempt>
        {tex`\lim_{x \to ${ctx.data.a}} \frac{${ctx.data.numerator}}{${ctx.data.denominator}} =`}{' '}
        {ctx.fields.attempt}
      </Attempt>
    </>
  ),
  grade: (ctx) => ctx.inputs.attempt.isEqual(ctx.data.limit),
  feedback: (ctx) => (
    <Show when={!ctx.correct}>
      <Coach>
        En {tex`x = ${ctx.data.a}`}, le numérateur et le dénominateur s'annulent. Commencez par
        factoriser le numérateur.
      </Coach>
      <Factor expr={ctx.data.numerator}>
        <Coach>Simplifiez maintenant la fraction, puis calculez à nouveau la limite.</Coach>
        <ctx.Self />
      </Factor>
    </Show>
  ),
})

export const decimal = (x: number, digits = 4) => x.toFixed(digits).replace('.', ',')

/** Sets an exercise apart from the slide; the slide itself scrolls when the exercise grows. */
function Panel(props: { children: JSX.Element }) {
  return <div class="rounded-lg bg-white p-8 shadow-inner">{props.children}</div>
}

export const FactorLive = () => (
  <Panel>
    <Factor id="presentation-factor" expr="x^2 - 5x + 6" />
  </Panel>
)

export const LimitLive = () => (
  <Panel>
    <Limit id="presentation-limit" numerator="x^2 - 4" denominator="x - 2" a="2" limit="4" />
  </Panel>
)

export const IntegrateLive = () => (
  <Panel>
    <Integrate id="presentation-integrate" expr="3x^2 + 2x" low="0" high="2" />
  </Panel>
)

export const ChoiceLive = () => (
  <Panel>
    <MultipleChoice
      id="presentation-choice"
      prompt={<p>Quelle fonction est égale à sa dérivée{'\u202f'}?</p>}
      choices={{ A: tex`x^2`, B: tex`e^x`, C: tex`\ln x`, D: tex`\sin x` }}
      answer="B"
      shuffle
    />
  </Panel>
)

export const BankLive = () => (
  <Panel>
    <bank.Practice id="presentation-bank" />
  </Panel>
)

export const PythonLive = () => (
  <Panel>
    <PythonCode
      id="presentation-python"
      prompt={
        <p>
          Définissez une fonction <code>somme(n)</code> qui renvoie la somme des entiers de 1 à n.
        </p>
      }
      initialCode={dedent /* python */ `
        def somme(n):
            total = 0
            return total
      `}
      tests={(expect) => ({
        '`somme(1)` vaut `1`': expect.with('somme(1)').toReturn(1),
        '`somme(4)` vaut `10`': expect.with('somme(4)').toReturn(10),
        '`somme(100)` vaut `5050`': expect.with('somme(100)').toReturn(5050),
        "Le code n'utilise pas `sum`": expect.code.not.toMatch(/sum\(/),
      })}
    />
  </Panel>
)

export const PythonPlotLive = () => (
  <Panel>
    <PythonCode
      id="presentation-python-plot"
      math
      prompt={<p>Tracez le graphe de la fonction sinus sur [-3, 3], et nommez les axes.</p>}
      initialCode={dedent /* python */ `
        import numpy as np
        import matplotlib.pyplot as plt

        x = np.linspace(-3, 3, 100)
        plt.plot(x, np.cos(x))
      `}
      tests={(expect) => ({
        'La courbe est tracée': expect.matplotlib.plot('np.sin(x)', -3, 3),
        'Les axes sont nommés': expect.matplotlib.axesNamed(/x/, /y/),
      })}
    />
  </Panel>
)

type PathStep = { text: JSX.Element; correct?: boolean; children?: PathStep[] }

// A function, so that its JSX is created by the component that shows it, as the server and the browser both do.
const limitPath = (): PathStep[] => [
  {
    text: 'Calculer la limite',
    correct: false,
    children: [
      {
        text: <>Factoriser le numérateur {tex`x^2 - 4`}</>,
        correct: false,
        children: [
          { text: 'Trouver une racine du numérateur', correct: true },
          {
            text: 'Trouver le facteur associé à cette racine',
            correct: false,
            children: [
              {
                text: 'Une explication calculée à partir de la réponse, puis un nouvel essai',
                correct: true,
              },
            ],
          },
          { text: 'Factoriser à nouveau le numérateur', correct: true },
        ],
      },
      { text: 'Calculer à nouveau la limite', correct: true },
    ],
  },
]

function PathList(props: { steps: PathStep[] }) {
  return (
    <ul class="list-none! space-y-2 border-l-2 border-slate-300 pl-6!">
      <For each={props.steps}>
        {(step) => (
          <>
            <Deck.Fragment as="li">
              <span
                class={[
                  'mr-4 inline-block w-12 rounded-sm text-center',
                  step.correct ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800',
                ]}
              >
                {step.correct ? '✓' : '✗'}
              </span>
              {step.text}
            </Deck.Fragment>
            {step.children && (
              <li class="list-none">
                <PathList steps={step.children} />
              </li>
            )}
          </>
        )}
      </For>
    </ul>
  )
}

/** The path of a conversation with the limit exercise, one answer at a time. */
export const LimitPath = () => (
  <div class="text-[44px] [&_ul]:my-2">
    <PathList steps={limitPath()} />
  </div>
)

/** Answers `null` rather than throwing while the formula being typed is incomplete. */
async function attempt<T>(compute: () => T | Promise<T>): Promise<T | null> {
  try {
    return await compute()
  } catch {
    return null
  }
}

export function Playground() {
  const [f, setF] = createSignal('(x-2)(x-3)', { name: 'playground-f' })
  const [g, setG] = createSignal('x^2-5x+6', { name: 'playground-g' })
  const results = createMemo(
    async () => {
      const [source, other] = [f(), g()]
      const [expanded, factored, derivative, equal] = await Promise.all([
        attempt(() => expr(source).expand().latex()),
        attempt(() => expr(source).factor().latex()),
        attempt(() => expr(source).diff().latex()),
        attempt(() => expr(source).isEqual(expr(other))),
      ])
      return { expanded, factored, derivative, equal }
    },
    { name: 'playground-results' },
  )
  const Row = (props: { label: string; value: string | null }) => (
    <tr class="border-b border-slate-200">
      <td class="py-2 pr-6 text-slate-500">{props.label}</td>
      <td class="py-2">{props.value === null ? '…' : <Latex value={props.value} />}</td>
    </tr>
  )
  return (
    <div class="grid grid-cols-2 gap-12 text-[44px]">
      <div class="space-y-6">
        <label class="block">
          <span class="text-slate-500">Une expression {tex`f`}</span>
          <MathField
            class="mt-2 block w-full rounded-sm border border-slate-300 px-3 text-[48px]"
            value={f()}
            onInput={(e) => setF(e.currentTarget.value)}
          />
        </label>
        <label class="block">
          <span class="text-slate-500">Une autre expression {tex`g`}</span>
          <MathField
            class="mt-2 block w-full rounded-sm border border-slate-300 px-3 text-[48px]"
            value={g()}
            onInput={(e) => setG(e.currentTarget.value)}
          />
        </label>
      </div>
      <Loading fallback={<p>Calcul…</p>}>
        <table class="w-full">
          <tbody>
            <Row label="Développée" value={results().expanded} />
            <Row label="Factorisée" value={results().factored} />
            <Row label="Dérivée" value={results().derivative} />
            <tr>
              <td class="py-2 pr-6 text-slate-500">
                {tex`f = g`}
                {'\u202f'}?
              </td>
              <td
                class={[
                  'py-2 font-normal',
                  results().equal === null
                    ? 'text-slate-500'
                    : results().equal
                      ? 'text-green-700'
                      : 'text-red-700',
                ]}
              >
                {results().equal === null ? '…' : results().equal ? 'Oui' : 'Non'}
              </td>
            </tr>
          </tbody>
        </table>
      </Loading>
    </div>
  )
}

export function Controls(props: { children: JSX.Element }) {
  return (
    <div class="flex flex-wrap items-center justify-center gap-6 text-[36px]">{props.children}</div>
  )
}

export function PlayButton(props: { playing: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      class="flex cursor-pointer items-center gap-2 rounded-sm bg-(--m-accent) px-4 py-1 text-white"
      onClick={() => props.onClick()}
    >
      <Fa icon={props.playing ? faPause : faPlay} />
      {props.playing ? 'Pause' : 'Animer'}
    </button>
  )
}

export function Choice<T extends string>(props: {
  options: Record<T, string>
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div class="flex overflow-hidden rounded-sm border border-slate-300">
      <For each={Object.entries(props.options) as [T, string][]}>
        {([value, label]) => (
          <button
            type="button"
            class={[
              'cursor-pointer px-3 py-1',
              props.value === value ? 'bg-(--m-dark) text-white' : 'bg-white hover:bg-slate-100',
            ]}
            onClick={() => props.onChange(value)}
          >
            {label}
          </button>
        )}
      </For>
    </div>
  )
}

export * from './_calculus'
export * from './_waves'
