import type { Expression } from '@learning/core'
import { createUniqueId, For, Show } from 'solid-js'
import { Label } from './RightTriangle'

/** The side of a square of the grid, in pixels of the drawing. */
const U = 28

/**
 * An arrow from `A` to `B` on a grid, `B` being `x` squares right and `y` squares up of `A`,
 * with, optionally, the right triangle whose hypotenuse it is, its right angle at `C`:
 * `AC` along the grid's rows, `CB` along its columns, labelled with their lengths with `legs`.
 * The points are named with `points`, as `Pythagoras` names them, and the arrow with `vector`, such as `\vec v`.
 * The coordinates are whole numbers.
 */
export function GridFigure(props: {
  x: Expression<'output'>
  y: Expression<'output'>
  triangle?: boolean
  legs?: boolean
  points?: boolean
  vector?: string
}) {
  const arrow = createUniqueId()
  const dx = () => props.x.N()
  const dy = () => props.y.N()
  const columns = () => Math.abs(dx()) + 2
  const rows = () => Math.abs(dy()) + 2
  // In the drawing, y grows downwards.
  const A = () => ({ x: U * (1 + Math.max(0, -dx())), y: U * (1 + Math.max(0, dy())) })
  const B = () => ({ x: A().x + U * dx(), y: A().y - U * dy() })
  const C = () => ({ x: B().x, y: A().y })
  /** Away from the triangle's inside, along each axis. */
  const out = () => ({ x: Math.sign(dx()) || 1, y: -Math.sign(dy()) || 1 })
  const corner = () => {
    const sx = Math.sign(A().x - C().x) * 8
    const sy = Math.sign(B().y - C().y) * 8
    return `M${C().x + sx} ${C().y} L${C().x + sx} ${C().y + sy} L${C().x} ${C().y + sy}`
  }
  return (
    <svg
      viewBox={`0 0 ${U * columns()} ${U * rows()}`}
      class="mx-auto my-2"
      style={{ width: `${(U * columns() * 1.2).toString()}px`, 'max-width': '100%' }}
      role="img"
      aria-label="Flèche sur un quadrillage"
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
      <For each={Array.from({ length: columns() + 1 }, (_, i) => i)}>
        {(i) => <line x1={U * i} y1={0} x2={U * i} y2={U * rows()} stroke="#e2e8f0" />}
      </For>
      <For each={Array.from({ length: rows() + 1 }, (_, i) => i)}>
        {(i) => <line x1={0} y1={U * i} x2={U * columns()} y2={U * i} stroke="#e2e8f0" />}
      </For>
      <Show when={props.triangle && dx() !== 0 && dy() !== 0}>
        <path
          d={`M${A().x} ${A().y} L${C().x} ${C().y} L${B().x} ${B().y}`}
          fill="none"
          stroke="currentColor"
          stroke-dasharray="4 3"
        />
        <path d={corner()} fill="none" stroke="currentColor" />
        <Show when={props.legs}>
          <Label x={(A().x + C().x) / 2} y={A().y - out().y * 14}>
            {String(Math.abs(dx()))}
          </Label>
          <Label x={C().x + out().x * 14} y={(C().y + B().y) / 2}>
            {String(Math.abs(dy()))}
          </Label>
        </Show>
      </Show>
      <line
        x1={A().x}
        y1={A().y}
        x2={B().x}
        y2={B().y}
        stroke="currentColor"
        stroke-width="2"
        marker-end={`url(#${arrow})`}
      />
      <Show when={props.vector}>
        {(name) => (
          <Label x={(A().x + B().x) / 2 - out().x * 14} y={(A().y + B().y) / 2 + out().y * 14}>
            {name()}
          </Label>
        )}
      </Show>
      <Show when={props.points}>
        <Label x={A().x - out().x * 12} y={A().y - out().y * 12}>
          A
        </Label>
        <Label x={B().x + out().x * 12} y={B().y + out().y * 12}>
          B
        </Label>
        <Show when={props.triangle}>
          <Label x={C().x + out().x * 12} y={C().y - out().y * 12}>
            C
          </Label>
        </Show>
      </Show>
    </svg>
  )
}
