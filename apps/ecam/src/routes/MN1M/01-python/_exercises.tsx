import { Sequence, tex } from '@learning/core'
import { PythonCode } from '@learning/exercises/python/Code'
import { Norm } from '@learning/exercises/python/Numpy'
import { dedent } from 'es-toolkit'
import { createMemo, createSignal, For, merge, Show } from 'solid-js'

export { Calculator, getRep } from '@learning/exercises/numerical/Calculator'
export { Representable } from '@learning/exercises/numerical/Representable'
export { LinearCombination, Vectorization, VectorProduct } from '@learning/exercises/python/Numpy'
export { Print } from '@learning/exercises/python/Print'
export { Variables } from '@learning/exercises/python/Variables'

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
      bits[power--] = parseInt(char, props.base)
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
        <h4 class="font-bold">Nombre :</h4>
        <input
          class="rounded-xl border border-gray-200 px-2 text-right"
          type="number"
          value={number()}
          onInput={(e) => setNumber(Number(e.target.value))}
          disabled={props.mode === 'base'}
        />
        <Show when={isApprox()}>
          <label>Précision</label>
          <input
            class="rounded-xl border border-gray-200 px-2 text-right"
            type="number"
            value={precision()}
            onInput={(e) => setPrecision(Number(e.target.value))}
          />
        </Show>
      </div>
      <div class="my-4">
        <h4 class="font-bold">
          Représentation en base {props.base}
          <Show when={props.base !== 10}>
             : <code>{number().toString(props.base)}</code>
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

export const NormSequence = () => (
  <Sequence id="norm">
    <Norm x={[-14, -13, 35]} />
    <Norm x={[-3, -7, 8]} />
    <Norm x={[-13, 23, 7, -15, 12]} />
    <Norm x={[-13, 3, -27, -18, 24, 0.5]} />
  </Sequence>
)

export function Review() {
  return (
    <Sequence id="final-exercises">
      <PythonCode
        prompt={
          <p>
            Avec l'aide de <code>numpy</code>, calculez le volume du parallélépipède engendré par
            les vecteurs {tex`\vec a = (1, -2, 3)`}, {tex`\vec b = (4, 5, -6)`} et{' '}
            {tex`\vec c = (7, 8, -9)`}.
          </p>
        }
        tests={(expect) => ({
          'Résultat final': expect.output().toEqualThatOf(dedent /* python */ `
            import numpy as np
            a = np.array([1, -2, 3])
            b = np.array([4, 5, -6])
            c = np.array([7, 8, -9])
            np.abs(np.dot(a, np.cross(b, c)))
          `),
          'numpy est importé': expect.code.toImport('numpy'),
          'cross est utilisé': expect.code.toCall('np.cross'),
          'dot ou @ est utilisé': expect.code.toMatch(/dot|@/),
        })}
      />
      <PythonCode
        prompt={
          <p>
            Avec l'aide de <code>numpy</code>, calculez la distance entre les points{' '}
            {tex`A(-1, 7, -8)`} et {tex`B(4, -17, -6)`}.
          </p>
        }
        tests={(expect) => ({
          'Résultat final': expect.output().toEqualThatOf(dedent /* python */ `
            import numpy as np
            A = np.array([-1, 7, -8])
            B = np.array([4, -17, -6])
            np.linalg.norm(A - B)
          `),
          'numpy est importé': expect.code.toImport('numpy'),
        })}
      />
      <PythonCode
        prompt={
          <p>
            Avec l'aide de <code>numpy</code>, calculez l'angle <strong>en degrés</strong> entre les
            vecteurs {tex`\vec a = (4, -3, 2, 9)`} et {tex`\vec b = (-6, 1, 13, -4)`}.
          </p>
        }
        tests={(expect) => ({
          'Résultat final': expect.output().toEqualThatOf(dedent /* python */ `
            import numpy as np
            a = np.array([4, -3, 2, 9])
            b = np.array([-6, 1, 13, -4])
            cos_theta = np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b))
            theta = np.arccos(cos_theta)
            np.degrees(theta)
          `),
          'numpy est importé': expect.code.toImport('numpy'),
          'arccos est utilisé': expect.code.toCall('np.arccos'),
        })}
      />
      <PythonCode
        prompt={
          <p>
            À l'aide de <code>numpy</code>, calculez la <strong>norme</strong> du vecteur{' '}
            {tex`\vec v = (3, -2, -4, 9)`},{' '}
            <em>
              sans utiliser <code>linalg.norm</code>.
            </em>
          </p>
        }
        tests={(expect) => ({
          'Résultat final': expect.output().toEqualThatOf(dedent /* python */ `
            import numpy as np
            np.linalg.norm([3, -2, -4, 9])
          `),
          'numpy est importé': expect.code.toImport('numpy'),
          'sqrt est utilisé': expect.code.toCall('np.sqrt'),
          "linalg n'est pas utilisé": expect.code.not.toMatch(/linalg/),
        })}
      />
      <PythonCode
        prompt={
          <p>
            À l'aide de <code>numpy</code>, calculez la <strong>projection vectorielle</strong> du
            vecteur {tex`\vec a = (4, -3, 2, 9)`} sur le vecteur {tex`\vec b = (-6, 1, 13, -4)`}.
          </p>
        }
        tests={(expect) => ({
          'Résultat final': expect.output().toEqualThatOf(dedent /* python */ `
            import numpy as np
            a = np.array([4, -3, 2, 9])
            b = np.array([-6, 1, 13, -4])
            (np.dot(a, b) / np.dot(b, b)) * b
          `),
          'numpy est importé': expect.code.toImport('numpy'),
        })}
      />
    </Sequence>
  )
}

export function Input(props: { number: number; onChange?: (n: number) => void }) {
  return (
    <input
      class="rounded border border-gray-500 p-2"
      value={props.number}
      onInput={(e) => {
        const newNumber = parseFloat(e.target.value)
        if (!isNaN(newNumber)) {
          props.onChange?.(newNumber)
        }
      }}
    />
  )
}

export const BinaryRepresentation = (props: { value: number }) => {
  const binary = () => props.value.toString(2)
  return (
    <code>
      {binary()}
      {(binary().split('.').at(1)?.length ?? 0) > 10 ? '...' : ''}
    </code>
  )
}
