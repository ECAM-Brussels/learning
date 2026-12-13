import { Board } from '@learning/components'
import { expr, Sequence, tex } from '@learning/core'
import { Maclaurin } from '@learning/exercises/numerical/Maclaurin'
import { range } from 'es-toolkit'
import { createSignal } from 'solid-js'

export const MaclaurinAnimation = () => {
  const [n, _setN] = createSignal(5)
  function setN(n: number) {
    document.startViewTransition(() => {
      _setN(n)
    })
  }
  const factorial = (x: number): number => (x === 0 ? 1 : x * factorial(x - 1))
  const taylor = (n: number) => (x: number) =>
    range(n + 1).reduce(
      (sum, i) => sum + ((i % 2 === 0 ? 0 : i % 4 === 1 ? 1 : -1) / factorial(i)) * x ** i,
      0,
    )
  return (
    <>
      <hgroup class="text-center">
        <h3>
          Approximation de {tex`\sin x`}{' '}
          <label>
            d'ordre{' '}
            <input
              class="min-w-4 rounded-lg border border-gray-400 px-4 py-1"
              type="number"
              min="0"
              value={n()}
              onInput={(e) => setN(Number(e.target.value))}
            />
          </label>
        </h3>
        <h5>{tex.display`P_{${n()}}(x) = ${expr('\\sin x').taylor('x', 0, n()).expand()}`}</h5>
      </hgroup>
      <Board>
        <Board.Axis from={[0, 0]} to={[1, 0]} ticks={{ visible: false }} />
        <Board.Axis from={[0, 0]} to={[0, 1]} ticks={{ visible: false }} />
        <Board.Plot fn={(x) => Math.sin(x)} fixed />
        <Board.Plot fn={taylor(n())} strokeColor="darkgreen" strokeWidth={3} fixed />
      </Board>
    </>
  )
}

export const MaclaurinSequence = () => {
  return (
    <Sequence id="maclaurin-sequence">
      <Maclaurin f="\cos x" N={[2, 4]} I={[-3, 3]} />
      <Maclaurin f="e^x" N={[3, 5]} I={[-4, 4]} />
      <Maclaurin f="\frac{1}{2 + e^{x}}" N={[4, 7]} I={[-3, 3]} />
    </Sequence>
  )
}
