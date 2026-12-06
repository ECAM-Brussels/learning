import { Board, Latex } from '@learning/components'
import { createMemo, createSignal } from 'solid-js'

import { accent, dark, decimal, muted } from './presentation.demo'

import { Choice, Controls, PlayButton } from './presentation.demo'

const riemannF = (x: number) => 1.5 + Math.sin(x)
// ∫₀⁶ (1.5 + sin x) dx = 9 + 1 − cos 6
const riemannExact = 10 - Math.cos(6)
const riemannTypes = {
  left: 'Gauche',
  right: 'Droite',
  middle: 'Milieu',
  trapezoidal: 'Trapèzes',
} as const
type RiemannType = keyof typeof riemannTypes

function riemannSum(n: number, type: RiemannType) {
  const h = 6 / n
  let sum = 0
  for (let i = 0; i < n; i++) {
    const x = i * h
    sum +=
      type === 'left'
        ? riemannF(x)
        : type === 'right'
          ? riemannF(x + h)
          : type === 'middle'
            ? riemannF(x + h / 2)
            : (riemannF(x) + riemannF(x + h)) / 2
  }
  return sum * h
}

export function Riemann() {
  const max = 40
  const [n, setN] = createSignal(1, { name: 'riemann-n' })
  const [type, setType] = createSignal<RiemannType>('left', { name: 'riemann-type' })
  const [playing, setPlaying] = createSignal(true, { name: 'riemann-playing' })
  let elapsed = 0
  const step = (dt: number) => {
    elapsed += dt
    if (elapsed < (n() >= max ? 2 : 0.25)) return
    elapsed = 0
    setN(n() >= max ? 1 : n() + 1)
  }
  const sum = createMemo(() => riemannSum(n(), type()), { name: 'riemann-sum' })
  return (
    <div>
      <Board
        axis
        boundingBox={[-0.5, 3, 6.5, -0.5]}
        class="h-130 w-265"
        onFrame={playing() ? step : undefined}
      >
        <Board.RiemannSum
          f={riemannF}
          n={n()}
          type={type()}
          domain={[0, 6]}
          fillColor={accent}
          fillOpacity={0.35}
          strokeColor={accent}
        />
        <Board.Plot fn={riemannF} strokeColor={dark} strokeWidth={3} />
      </Board>
      <Controls>
        <PlayButton playing={playing()} onClick={() => setPlaying(!playing())} />
        <input
          type="range"
          min={1}
          max={max}
          value={n()}
          class="w-64 accent-(--m-accent)"
          onInput={(e) => {
            setPlaying(false)
            setN(Number(e.currentTarget.value))
          }}
        />
        <Choice options={riemannTypes} value={type()} onChange={setType} />
      </Controls>
      <p class="mt-3 text-center text-[38px]">
        {n()} rectangles{'\u00a0'}: somme ≈ {decimal(sum())}, intégrale ≈ {decimal(riemannExact)},
        erreur ≈ {decimal(Math.abs(sum() - riemannExact))}
      </p>
    </div>
  )
}

const cubic = (x: number) => x ** 3 / 4 - x
const cubicSlope = (x: number) => (3 * x ** 2) / 4 - 1

export function TangentTrace() {
  const [start, end] = [-2.8, 2.8]
  const [a, setA] = createSignal(start, { name: 'tangent-a' })
  const [playing, setPlaying] = createSignal(true, { name: 'tangent-playing' })
  let hold = 0
  const step = (dt: number) => {
    if (a() < end) return setA(Math.min(a() + dt * 0.9, end))
    hold += dt
    if (hold > 1.5) {
      hold = 0
      setA(start)
    }
  }
  return (
    <div>
      <Board
        axis
        boundingBox={[-3.5, 6.5, 3.5, -4]}
        class="h-160 w-160"
        onFrame={playing() ? step : undefined}
      >
        <Board.Plot fn={cubic} strokeColor={dark} strokeWidth={3}>
          {(curve) => (
            <Board.Glider
              on={curve}
              position={[a(), cubic(a())]}
              name="A"
              size={5}
              color={accent}
              onDrag={(P) => {
                setPlaying(false)
                setA(P.X())
              }}
            >
              {(A) => <Board.Tangent at={A} strokeColor={accent} strokeWidth={2} />}
            </Board.Glider>
          )}
        </Board.Plot>
        <Board.Plot fn={cubicSlope} domain={[start, a()]} strokeColor="#c0392b" strokeWidth={3} />
        <Board.Segment
          from={[a(), cubic(a())]}
          to={[a(), cubicSlope(a())]}
          fixed
          dash={2}
          strokeColor={muted}
        />
        <Board.Point
          position={[a(), cubicSlope(a())]}
          fixed
          name="f'(a)"
          color="#c0392b"
          size={3}
        />
      </Board>
      <Controls>
        <PlayButton playing={playing()} onClick={() => setPlaying(!playing())} />
        <span>
          pente de la tangente{'\u00a0'}: {decimal(cubicSlope(a()), 2)}
        </span>
      </Controls>
    </div>
  )
}

const factorial = (k: number): number => (k <= 1 ? 1 : k * factorial(k - 1))

/** The Taylor polynomial of sin at 0, of degree n. */
function sinTaylor(n: number) {
  const terms: [number, number][] = []
  for (let k = 1; k <= n; k += 2) terms.push([k, (-1) ** ((k - 1) / 2) / factorial(k)])
  return {
    fn: (x: number) => terms.reduce((sum, [k, c]) => sum + c * x ** k, 0),
    latex: terms
      .map(([k], i) => {
        const term = k === 1 ? 'x' : `\\frac{x^{${k}}}{${k}!}`
        return i === 0 ? term : `${i % 2 === 1 ? '-' : '+'} ${term}`
      })
      .join(' '),
  }
}

export function Taylor() {
  const max = 15
  const [n, setN] = createSignal(1, { name: 'taylor-degree' })
  const [playing, setPlaying] = createSignal(true, { name: 'taylor-playing' })
  const polynomial = createMemo(() => sinTaylor(n()), { name: 'taylor-polynomial' })
  let elapsed = 0
  const step = (dt: number) => {
    elapsed += dt
    if (elapsed < (n() >= max ? 2.5 : 1.2)) return
    elapsed = 0
    setN(n() >= max ? 1 : n() + 2)
  }
  return (
    <div>
      <Board
        axis
        boundingBox={[-10, 2.5, 10, -2.5]}
        class="h-110 w-350"
        onFrame={playing() ? step : undefined}
      >
        <Board.Plot fn={Math.sin} strokeColor={muted} strokeWidth={6} />
        <Board.Plot fn={polynomial().fn} strokeColor={accent} strokeWidth={3} />
      </Board>
      <Controls>
        <PlayButton playing={playing()} onClick={() => setPlaying(!playing())} />
        <input
          type="range"
          min={1}
          max={max}
          step={2}
          value={n()}
          class="w-64 accent-(--m-accent)"
          onInput={(e) => {
            setPlaying(false)
            setN(Number(e.currentTarget.value))
          }}
        />
        <span>degré {n()}</span>
      </Controls>
      <Latex
        class="mt-2 text-center"
        displayMode
        value={`\\sin x \\approx ${polynomial().latex}`}
      />
    </div>
  )
}
