import { Figure, type FigurePoint } from '@learning/components'
import { createMemo, createSignal, onCleanup } from 'solid-js'
import { scaleLegs, type SideNames, type Sides } from './RightTriangle'

/** How long each part of the demonstration lasts, in milliseconds. */
const durations = { turn: 1600, pause: 400, pour: 3000 }
const total = durations.turn + durations.pause + durations.pour

/** From 0 to 1 as `t` does, slowly at both ends. */
const ease = (t: number) => (1 - Math.cos(Math.PI * Math.min(Math.max(t, 0), 1))) / 2

const plus = (p: FigurePoint, x: number, y: number): FigurePoint => [p[0] + x, p[1] + y]

/**
 * The demonstration with water of the theorem of Pythagoras, to scale:
 * the squares on the sides of the right angle are full, that on the hypotenuse empty, above them.
 * "Verser" turns the figure over, "Revoir" again once it is over;
 * the water of the two small squares then fills the big one exactly.
 * It is no proof, but shows what the theorem says: the areas of the squares, not the lengths.
 * With reduced motion, it goes straight to the end.
 *
 * @example
 * <PythagorasWater a={ctx.data.a} b={ctx.data.b} c={ctx.data.c} sides={ctx.data.sides} />
 */
export function PythagorasWater(props: Sides & { sides: SideNames }) {
  const [time, setTime] = createSignal(0, { name: 'pythagoras-water-time' })
  let frame = 0
  onCleanup(() => cancelAnimationFrame(frame))
  const pour = () => {
    cancelAnimationFrame(frame)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTime(total)
      return
    }
    const start = performance.now()
    const step = (now: number) => {
      setTime(Math.min(now - start, total))
      if (now - start < total) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  }

  // The right angle at the origin, each square outside the triangle, turned about the middle of the hypotenuse.
  const shape = createMemo(
    () => {
      const { a, b } = scaleLegs(props)
      const C: FigurePoint = [0, 0]
      const B: FigurePoint = [a, 0]
      const A: FigurePoint = [0, b]
      const squares = {
        a: [C, B, plus(B, 0, -a), plus(C, 0, -a)],
        b: [C, plus(C, -b, 0), plus(A, -b, 0), A],
        c: [A, B, plus(B, b, a), plus(A, b, a)],
      }
      const centre: FigurePoint = [a / 2, b / 2]
      const radius = Math.max(
        ...Object.values(squares)
          .flat()
          .map(([x, y]) => Math.hypot(x - centre[0], y - centre[1])),
      )
      // Turned by this angle, the hypotenuse is level, the right angle below it.
      return { triangle: [A, B, C], squares, centre, radius, start: Math.atan2(b, a) }
    },
    { name: 'pythagoras-water-shape' },
  )
  const turned = (p: FigurePoint): FigurePoint => {
    const { centre, start } = shape()
    const angle = start + Math.PI * ease(time() / durations.turn)
    const [x, y] = [p[0] - centre[0], p[1] - centre[1]]
    return [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)]
  }
  const poured = () => ease((time() - durations.turn - durations.pause) / durations.pour)
  const square = (side: 'a' | 'b' | 'c') => shape().squares[side].map(turned)
  const middle = (side: 'a' | 'b' | 'c') => {
    const points = square(side)
    const x = points.reduce((sum, p) => sum + p[0], 0) / points.length
    const y = points.reduce((sum, p) => sum + p[1], 0) / points.length
    return [x, y] as const
  }
  const fit = (): FigurePoint[] => [
    [-shape().radius, -shape().radius],
    [shape().radius, shape().radius],
  ]

  return (
    <div class="my-2">
      <Figure
        fit={fit()}
        unit={60}
        size={300}
        label={`Carrés construits sur les côtés d'un triangle rectangle, remplis d'eau`}
      >
        <Figure.Water points={square('a')} level={1 - poured()} />
        <Figure.Water points={square('b')} level={1 - poured()} />
        <Figure.Water points={square('c')} level={poured()} />
        <Figure.Polygon points={square('a')} />
        <Figure.Polygon points={square('b')} />
        <Figure.Polygon points={square('c')} />
        <Figure.Polygon points={shape().triangle.map(turned)} fill="#eff6ff" />
        <Figure.RightAngle
          at={turned(shape().triangle[2]!)}
          towards={[turned(shape().triangle[0]!), turned(shape().triangle[1]!)]}
        />
        <Figure.Label at={middle('a')}>{`${props.sides.a}^2`}</Figure.Label>
        <Figure.Label at={middle('b')}>{`${props.sides.b}^2`}</Figure.Label>
        <Figure.Label at={middle('c')}>{`${props.sides.c}^2`}</Figure.Label>
      </Figure>
      <button
        type="button"
        class="mx-auto block cursor-pointer rounded-lg bg-sky-700 px-4 py-1.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-sky-600 disabled:cursor-default disabled:opacity-50"
        disabled={time() > 0 && time() < total}
        onClick={pour}
      >
        {time() === 0 ? 'Verser' : 'Revoir'}
      </button>
    </div>
  )
}
