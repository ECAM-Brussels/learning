import { Board, Latex } from '@learning/components'
import { createEffect, createMemo, createSignal, For, untrack } from 'solid-js'

import { accent, dark, muted } from './presentation.demo'

import { Controls, PlayButton } from './presentation.demo'

export function Fourier() {
  const max = 12
  const [terms, setTerms] = createSignal(3, { name: 'fourier-terms' })
  const [playing, setPlaying] = createSignal(true, { name: 'fourier-playing' })
  const [cx, x0, amplitude] = [-3, 0.5, 1.2]
  const radii = Array.from({ length: max }, (_, k) => (amplitude * 4) / (Math.PI * (2 * k + 1)))
  // Read by JSXGraph at every redraw: plain values rather than signals.
  let theta = 0
  let shown = untrack(terms)
  let history: [number, number][] = []
  const centers: [number, number][] = Array.from({ length: max + 1 }, () => [cx, 0])
  const place = () => {
    for (let k = 0; k < max; k++) {
      const [x, y] = centers[k]!
      const r = k < shown ? radii[k]! : 0
      centers[k + 1] = [
        x + r * Math.cos((2 * k + 1) * theta),
        y + r * Math.sin((2 * k + 1) * theta),
      ]
    }
  }
  place()
  const tip = () => centers[max]!
  const step = (dt: number, board: JXG.Board) => {
    theta += dt * 1.3
    place()
    history.push([theta, tip()[1]])
    history = history.filter(([t]) => theta - t < 11 - x0)
    board.update()
  }
  const formula = createMemo(
    () => {
      const shown = Array.from({ length: Math.min(terms(), 4) }, (_, k) =>
        k === 0 ? '\\sin \\theta' : `\\frac{\\sin ${2 * k + 1}\\theta}{${2 * k + 1}}`,
      )
      return `\\frac{4}{\\pi}\\left(${shown.join(' + ')}${terms() > 4 ? ' + \\cdots' : ''}\\right)`
    },
    { name: 'fourier-formula' },
  )
  return (
    <div>
      <Board
        boundingBox={[-5.5, 3, 11, -3]}
        class="h-120 w-330"
        onFrame={playing() ? step : undefined}
      >
        <Board.Custom>
          {(board) => {
            const points = centers.map((_, k) =>
              board.create('point', [() => centers[k]![0], () => centers[k]![1]], {
                visible: false,
                withLabel: false,
              }),
            )
            const circles = radii.map((r, k) =>
              board.create('circle', [points[k]!, () => (k < shown ? r : 0)], {
                strokeColor: muted,
                strokeWidth: 1.5,
                fillOpacity: 0,
                fixed: true,
                highlight: false,
              }),
            )
            const arms = radii.map((_, k) =>
              board.create('segment', [points[k]!, points[k + 1]!], {
                strokeColor: dark,
                strokeWidth: 2,
                fixed: true,
                highlight: false,
              }),
            )
            board.create(
              'segment',
              [
                [x0, 0],
                [11, 0],
              ],
              {
                strokeColor: muted,
                strokeWidth: 1,
                fixed: true,
                highlight: false,
              },
            )
            board.create(
              'functiongraph',
              [(x: number) => amplitude * Math.sign(Math.sin(theta - (x - x0))), x0, 11],
              { strokeColor: muted, dash: 2, strokeWidth: 1.5, highlight: false },
            )
            const level = board.create('point', [x0, () => tip()[1]], {
              visible: false,
              withLabel: false,
            })
            board.create('segment', [points[max]!, level], {
              strokeColor: accent,
              dash: 2,
              fixed: true,
              highlight: false,
            })
            const wave = board.create('curve', [[], []], {
              strokeColor: accent,
              strokeWidth: 3,
              highlight: false,
            })
            wave.updateDataArray = function () {
              this.dataX = history.map(([t]) => x0 + theta - t)
              this.dataY = history.map(([, y]) => y)
            }
            board.create('point', [() => tip()[0], () => tip()[1]], {
              color: accent,
              size: 4,
              withLabel: false,
              fixed: true,
            })
            createEffect(terms, (n) => {
              shown = n
              circles.forEach((c, k) => c.setAttribute({ visible: k < n }))
              arms.forEach((s, k) => s.setAttribute({ visible: k < n }))
              history = []
              place()
              board.update()
            })
          }}
        </Board.Custom>
      </Board>
      <Controls>
        <PlayButton playing={playing()} onClick={() => setPlaying(!playing())} />
        <input
          type="range"
          min={1}
          max={max}
          value={terms()}
          class="w-64 accent-(--m-accent)"
          onInput={(e) => setTerms(Number(e.currentTarget.value))}
        />
        <span>{terms()} cercles</span>
      </Controls>
      <Latex class="mt-2 text-center" displayMode value={formula()} />
    </div>
  )
}

const slope = (x: number, y: number) => Math.sin(x) - y / 2

/** The solution of y' = slope(x, y) through (x0, y0), by the Runge-Kutta method of order 4. */
function solve(x0: number, y0: number) {
  const h = 0.02
  const xs: number[] = []
  const ys: number[] = []
  for (const direction of [-1, 1]) {
    let [x, y] = [x0, y0]
    const step = direction * h
    const branch: [number, number][] = []
    while (Math.abs(x) <= 7 && Math.abs(y) < 50) {
      branch.push([x, y])
      const k1 = slope(x, y)
      const k2 = slope(x + step / 2, y + (step / 2) * k1)
      const k3 = slope(x + step / 2, y + (step / 2) * k2)
      const k4 = slope(x + step, y + step * k3)
      y += (step / 6) * (k1 + 2 * k2 + 2 * k3 + k4)
      x += step
    }
    if (direction === -1) branch.reverse().pop()
    for (const [x, y] of branch) {
      xs.push(x)
      ys.push(y)
    }
  }
  return (x: number) => {
    if (x < xs[0]! || x > xs.at(-1)!) return NaN
    const i = Math.min(Math.floor((x - xs[0]!) / h), xs.length - 2)
    const t = (x - xs[i]!) / h
    return ys[i]! + t * (ys[i + 1]! - ys[i]!)
  }
}

export function SlopeField() {
  const [start, setStart] = createSignal<[number, number]>([-5, 3], { name: 'ode-start' })
  const [kept, setKept] = createSignal<((x: number) => number)[]>([], { name: 'ode-kept' })
  const solution = createMemo(() => solve(...start()), { name: 'ode-solution' })
  return (
    <div>
      <Board axis boundingBox={[-6.5, 4, 6.5, -4]} class="h-150 w-244">
        <Board.SlopeField
          fn={slope}
          domain={[
            [-6, 6],
            [-3.5, 3.5],
          ]}
          steps={24}
          strokeColor={muted}
        />
        <For each={kept()}>
          {(fn) => <Board.Plot fn={fn} strokeColor={dark} strokeWidth={2} strokeOpacity={0.5} />}
        </For>
        <Board.Plot fn={solution()} strokeColor={accent} strokeWidth={3} />
        <Board.Point
          position={start()}
          name="(x_0, y_0)"
          color={accent}
          size={5}
          onDrag={(P) => setStart([P.X(), P.Y()])}
        />
      </Board>
      <Controls>
        <button
          type="button"
          class="cursor-pointer rounded bg-(--m-dark) px-4 py-1 text-white"
          onClick={() => setKept([...kept(), solution()])}
        >
          Garder cette solution
        </button>
        <button
          type="button"
          class="cursor-pointer rounded border border-slate-300 bg-white px-4 py-1"
          onClick={() => setKept([])}
        >
          Effacer
        </button>
      </Controls>
    </div>
  )
}

export function Wave() {
  const [t, setT] = createSignal(0, { name: 'wave-time' })
  const [playing, setPlaying] = createSignal(true, { name: 'wave-playing' })
  const surface = createMemo(
    () => {
      const s = t()
      return (x: number, y: number) => {
        const r = Math.hypot(x, y)
        return 1.6 * Math.cos(1.6 * r - s) * Math.exp(-r / 4)
      }
    },
    { name: 'wave-surface' },
  )
  return (
    <div>
      <Board
        boundingBox={[-8, 8, 8, -8]}
        class="h-170 w-170"
        onFrame={playing() ? (dt) => setT(t() + dt * 2) : undefined}
      >
        <Board.View3D
          position={[-6, -6]}
          size={[12, 12]}
          bounds={[
            [-5, 5],
            [-5, 5],
            [-2, 2],
          ]}
        >
          <Board.Plot3D
            fn={surface()}
            domain={[
              [-5, 5],
              [-5, 5],
            ]}
            stepsU={36}
            stepsV={36}
            strokeColor={accent}
            strokeWidth={1}
          />
        </Board.View3D>
      </Board>
      <Controls>
        <PlayButton playing={playing()} onClick={() => setPlaying(!playing())} />
      </Controls>
    </div>
  )
}
