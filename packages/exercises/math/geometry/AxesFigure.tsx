import { createMemo, createUniqueId, For, Show } from 'solid-js'
import { Label } from './RightTriangle'

type Point = { x: number; y: number }

const unit = (p: Point, q: Point) => {
  const length = Math.hypot(q.x - p.x, q.y - p.y) || 1
  return { x: (q.x - p.x) / length, y: (q.y - p.y) / length }
}

/** A number as a tick of an axis writes it, with a true minus sign. */
const tick = (n: number) => String(n).replace('-', '−')

/**
 * Two points of an orthonormal coordinate system, on its axes and a light grid:
 * joined by a segment, or by an arrow named `vector`, such as `\vec v`, from the first to the second.
 * With `triangle`, the right triangle whose hypotenuse they join, its sides parallel to the axes,
 * its right angle at the point with the abscissa of the second and the ordinate of the first;
 * with `legs`, the lengths of its sides.
 * The points are named with `names` (the first, the second, the right angle), none when left out.
 */
export function AxesFigure(props: {
  from: number[]
  to: number[]
  vector?: string
  names?: string
  triangle?: boolean
  legs?: boolean
}) {
  const arrow = createUniqueId()
  const figure = createMemo(
    () => {
      const [x1 = 0, y1 = 0] = props.from
      const [x2 = 0, y2 = 0] = props.to
      const xs = {
        min: Math.floor(Math.min(0, x1, x2)) - 1,
        max: Math.ceil(Math.max(0, x1, x2)) + 1,
      }
      const ys = {
        min: Math.floor(Math.min(0, y1, y2)) - 1,
        max: Math.ceil(Math.max(0, y1, y2)) + 1,
      }
      // Squares of 28 pixels, smaller when the points are far apart, the figure kept within 420 pixels.
      const u = Math.min(28, 420 / Math.max(xs.max - xs.min, ys.max - ys.min))
      // A label every unit, or every 2 or 5 when the squares are small.
      const every = u >= 18 ? 1 : u >= 9 ? 2 : 5
      const at = (x: number, y: number) => ({ x: u * x, y: -u * y })
      const range = (from: number, to: number) =>
        Array.from({ length: to - from + 1 }, (_, i) => from + i)
      const A = at(x1, y1)
      const B = at(x2, y2)
      const C = at(x2, y1)
      const away = (p: Point, from: Point, distance = 14) => {
        const d = unit(from, p)
        return { x: p.x + d.x * distance, y: p.y + d.y * distance }
      }
      const centre = { x: (A.x + B.x + C.x) / 3, y: (A.y + B.y + C.y) / 3 }
      const sx = Math.sign(A.x - C.x) * 8
      const sy = Math.sign(B.y - C.y) * 8
      return {
        u,
        box: {
          x: u * xs.min,
          y: -u * ys.max,
          width: u * (xs.max - xs.min),
          height: u * (ys.max - ys.min),
        },
        columns: range(xs.min, xs.max),
        rows: range(ys.min, ys.max),
        labelled: (n: number) => n !== 0 && n % every === 0,
        A,
        B,
        C,
        flat: x1 === x2 || y1 === y2,
        corner: `M${C.x + sx} ${C.y} L${C.x + sx} ${C.y + sy} L${C.x} ${C.y + sy}`,
        // A point's name, away from the other point, or from the triangle's centre when it is drawn.
        names: props.triangle
          ? [away(A, centre), away(B, centre), away(C, centre)]
          : [away(A, B), away(B, A), C],
        legs: {
          horizontal: { x: (A.x + C.x) / 2, y: C.y + Math.sign(C.y - B.y) * 14 },
          vertical: { x: C.x + Math.sign(C.x - A.x) * 16, y: (B.y + C.y) / 2 },
          lengths: [Math.abs(x2 - x1), Math.abs(y2 - y1)],
        },
        middle: away({ x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }, centre, 16),
      }
    },
    { name: 'axes-figure' },
  )
  return (
    <svg
      viewBox={`${figure().box.x - 16} ${figure().box.y - 16} ${figure().box.width + 32} ${figure().box.height + 32}`}
      class="mx-auto my-2"
      style={{ width: `${(figure().box.width + 32).toString()}px`, 'max-width': '100%' }}
      role="img"
      aria-label="Repère orthonormé"
    >
      <defs>
        <marker
          id={arrow}
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M0 0 L10 5 L0 10 Z" fill="currentColor" />
        </marker>
      </defs>
      <For each={figure().columns}>
        {(x) => (
          <line
            x1={figure().u * x}
            y1={figure().box.y}
            x2={figure().u * x}
            y2={figure().box.y + figure().box.height}
            stroke="#e2e8f0"
          />
        )}
      </For>
      <For each={figure().rows}>
        {(y) => (
          <line
            x1={figure().box.x}
            y1={-figure().u * y}
            x2={figure().box.x + figure().box.width}
            y2={-figure().u * y}
            stroke="#e2e8f0"
          />
        )}
      </For>
      <g stroke="#64748b" fill="#64748b">
        <line
          x1={figure().box.x}
          y1={0}
          x2={figure().box.x + figure().box.width}
          y2={0}
          marker-end={`url(#${arrow})`}
        />
        <line
          x1={0}
          y1={figure().box.y + figure().box.height}
          x2={0}
          y2={figure().box.y}
          marker-end={`url(#${arrow})`}
        />
      </g>
      <g font-size="10" fill="#64748b" stroke="none">
        <For each={figure().columns.filter((x) => figure().labelled(x))}>
          {(x) => (
            <text x={figure().u * x} y={12} text-anchor="middle">
              {tick(x)}
            </text>
          )}
        </For>
        <For each={figure().rows.filter((y) => figure().labelled(y))}>
          {(y) => (
            <text x={-4} y={-figure().u * y + 3} text-anchor="end">
              {tick(y)}
            </text>
          )}
        </For>
        <text x={-4} y={12} text-anchor="end">
          0
        </text>
      </g>
      <Show when={props.triangle && !figure().flat}>
        <path
          d={`M${figure().A.x} ${figure().A.y} L${figure().C.x} ${figure().C.y} L${figure().B.x} ${figure().B.y}`}
          fill="none"
          stroke="currentColor"
          stroke-dasharray="4 3"
        />
        <path d={figure().corner} fill="none" stroke="currentColor" />
        <Show when={props.legs}>
          <Label x={figure().legs.horizontal.x} y={figure().legs.horizontal.y}>
            {String(figure().legs.lengths[0])}
          </Label>
          <Label x={figure().legs.vertical.x} y={figure().legs.vertical.y}>
            {String(figure().legs.lengths[1])}
          </Label>
        </Show>
      </Show>
      <line
        x1={figure().A.x}
        y1={figure().A.y}
        x2={figure().B.x}
        y2={figure().B.y}
        stroke="currentColor"
        stroke-width="2"
        marker-end={props.vector ? `url(#${arrow})` : undefined}
      />
      <Show when={props.vector}>
        {(name) => (
          <Label x={figure().middle.x} y={figure().middle.y}>
            {name()}
          </Label>
        )}
      </Show>
      <Show when={!props.vector}>
        <circle cx={figure().A.x} cy={figure().A.y} r="2.5" fill="currentColor" />
        <circle cx={figure().B.x} cy={figure().B.y} r="2.5" fill="currentColor" />
      </Show>
      <Show when={props.names}>
        {(names) => (
          <For each={[0, 1, 2].filter((i) => i < 2 || (props.triangle && !figure().flat))}>
            {(i) => (
              <Label x={figure().names[i]?.x ?? 0} y={figure().names[i]?.y ?? 0}>
                {names()[i] ?? ''}
              </Label>
            )}
          </For>
        )}
      </Show>
    </svg>
  )
}
