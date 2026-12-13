import { Sequence, tex } from '@learning/core'
import { Representable } from '@learning/exercises/numerical/Representable'
import { createMemo, createSignal, For, merge, Show } from 'solid-js'

export function Integer(rawProps: {
  mode?: 'decimal' | 'base' | 'both'
  base?: 2 | 10
  value?: number
  showCalculation?: boolean
  precision?: number
}) {
  const props = merge({ mode: 'both', base: 2, value: 0, precision: 5 }, rawProps)
  const [number, setNumber] = createSignal(() => props.value)
  const [precision, setPrecision] = createSignal(() => props.precision)

  const bits = createMemo(() => {
    const bits: Record<number, number> = {}
    const rep = number().toString(props.base)
    let power = rep.includes('.') ? rep.indexOf('.') - 1 : rep.length - 1
    if (!rep.startsWith('0')) bits[power + 1] = 0
    for (const char of rep) {
      if (char === '.') continue
      bits[power--] = Number.parseInt(char, props.base)
    }
    return bits
  })

  function changeBit(index: number, value: number) {
    const newBits = { ...bits() }
    newBits[index] = value
    setNumber(fromEntries(Object.entries(newBits)))
  }

  function fromEntries(entries: [string, number][]) {
    return entries.reduce(
      (sum, [exponent, digit]) => sum + digit * props.base ** Number(exponent),
      0,
    )
  }

  const entries = createMemo(() =>
    Object.entries(bits())
      .sort(([a], [b]) => Number(b) - Number(a))
      .filter(([power]) => Number(power) >= -precision()),
  )

  const isApprox = createMemo(() => number() !== fromEntries(entries()))

  return (
    <div class="not-prose m-4 rounded-xl p-4 shadow-sm">
      <div class="flex items-center gap-4">
        <h4 class="font-bold">Nombre{'\u00a0'}:</h4>
        <input
          class="rounded-xl border border-gray-200 px-2 text-right"
          type="number"
          value={number()}
          onInput={(e) => setNumber(Number(e.target.value))}
          disabled={props.mode === 'base'}
        />
        <Show when={isApprox()}>
          <label class="contents">
            Précision
            <input
              class="rounded-xl border border-gray-200 px-2 text-right"
              type="number"
              value={precision()}
              onInput={(e) => setPrecision(Number(e.target.value))}
            />
          </label>
        </Show>
      </div>
      <div class="my-4">
        <h4 class="font-bold">
          Représentation en base {props.base}
          <Show when={props.base !== 10}>
            {'\u00a0'}: <code>{number().toString(props.base)}</code>
          </Show>
        </h4>
        <table class="mx-auto rounded-lg">
          <tbody>
            <tr class="text-right text-xs text-gray-500">
              <td class="border border-gray-200 px-2">Rang</td>
              <For each={entries()}>
                {([i]) => <td class="border border-gray-200 px-2 text-center">{tex`${i}`}</td>}
              </For>
            </tr>
            <tr class="text-lg">
              <td class="border border-gray-200 px-2 text-right text-xs text-gray-500">
                {props.base !== 2 ? 'Chiffre' : 'Bit'}
              </td>
              <For each={entries()}>
                {([i]) => (
                  <td class="border border-gray-200 bg-blue-100 px-2 py-2 text-center">
                    <input
                      class="font-mono font-bold text-blue-950"
                      type="number"
                      onInput={(e) => changeBit(Number(i), Number(e.target.value))}
                      value={bits()[Number(i)] ?? 0}
                      max={props.base - 1}
                      min={0}
                      disabled={props.mode === 'decimal'}
                    />
                  </td>
                )}
              </For>
            </tr>
            <tr class="text-right text-xs text-gray-500">
              <td class="border border-gray-200 px-2">Poids</td>
              <For each={entries()}>
                {([i]) => (
                  <td class="border border-gray-200 p-2 text-center">{tex`${props.base}^{${i}}`}</td>
                )}
              </For>
            </tr>
          </tbody>
        </table>
      </div>
      <Show when={props.showCalculation}>
        {tex`${entries()
          .filter(([, b]) => b !== 0)
          .map(
            ([i, b]) =>
              `
                ${b}
                \\cdot
                \\underbrace{${props.base ** Number(i)}}_{${props.base}^{${i}}}
              `,
          )
          .join(' + ')}
          = ${fromEntries(entries())}
          ${isApprox() ? `\\approx ${number()}` : ''}
        `}
      </Show>
    </div>
  )
}

export const HasBinaryRepresentation = () => (
  <Sequence id="has-binary-representation">
    <Representable x={`\\frac{1}{3}`} />
    <Representable x={`\\frac{3}{4}`} />
    <Representable x={`\\frac{5}{10}`} />
    <Representable x={`\\frac{3}{10}`} />
    <Representable x={`\\frac{1}{14}`} />
    <Representable x={`\\frac{3}{5}`} />
  </Sequence>
)
