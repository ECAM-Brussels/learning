import { expr, tex, type Expression } from '@learning/core'
import { createMemo, For, Match, Show, Switch } from 'solid-js'

/**
 * The figures of remarkable identities:
 * `difference` for `a^2 - b^2 = (a - b)(a + b)`,
 * `sum-square` for `(a + b)^2 = a^2 + 2ab + b^2`,
 * `difference-square` for `(a - b)^2 = a^2 - 2ab + b^2`.
 */
export type IdentityKind = 'difference' | 'sum-square' | 'difference-square'

type Side = Expression<'output'>

/** Lengths drawn, in pixels of the drawing: it only illustrates, its proportions aren't those of `a` and `b`. */
const A = 180
const B = 72
const C = A - B
/** Room around a figure for the lengths along its sides. */
const M = 36

const colors = { a: '#bfdbfe', b: '#fed7aa', ab: '#bbf7d0', removed: 'none' }

type Piece = {
  x: number
  y: number
  w: number
  h: number
  color: string
  label?: Side
  dash?: boolean
}
type Length = { x: number; y: number; label: Side }

const of = (template: string, a: Side, b: Side) => expr(template).subs({ a, b })

/** The pieces, the lengths along their sides and the size of each figure; y grows downwards. */
type Layout = {
  width: number
  height: number
  pieces: Piece[]
  lengths: Length[]
  arrow?: { from: number; to: number; y: number }
}

function layout(kind: IdentityKind, a: Side, b: Side): Layout {
  const area = (template: string) => of(template, a, b).simplify()
  if (kind === 'sum-square') {
    const top = B
    return {
      width: A + B,
      height: A + B,
      pieces: [
        { x: 0, y: top, w: A, h: A, color: colors.a, label: area('a^2') },
        { x: A, y: top, w: B, h: A, color: colors.ab, label: area('ab') },
        { x: 0, y: 0, w: A, h: B, color: colors.ab, label: area('ab') },
        { x: A, y: 0, w: B, h: B, color: colors.b, label: area('b^2') },
      ],
      lengths: [
        { x: A / 2, y: A + B + M / 2, label: a },
        { x: A + B / 2, y: A + B + M / 2, label: b },
        { x: -M / 2, y: top + A / 2, label: a },
        { x: -M / 2, y: B / 2, label: b },
      ],
    }
  }
  if (kind === 'difference-square') {
    return {
      width: A,
      height: A,
      pieces: [
        { x: 0, y: B, w: C, h: C, color: colors.a, label: of('(a - b)^2', a, b) },
        { x: C, y: B, w: B, h: C, color: colors.ab, label: of('b(a - b)', a, b) },
        { x: 0, y: 0, w: C, h: B, color: colors.ab, label: of('b(a - b)', a, b) },
        { x: C, y: 0, w: B, h: B, color: colors.b, label: area('b^2') },
      ],
      lengths: [
        { x: C / 2, y: A + M / 2, label: of('a - b', a, b) },
        { x: C + B / 2, y: A + M / 2, label: b },
        { x: -M / 2, y: B + C / 2, label: of('a - b', a, b) },
        { x: -M / 2, y: B / 2, label: b },
      ],
    }
  }
  // The square of side a without the square of side b, cut in two and laid end to end.
  const x = A + 2 * M + 24
  return {
    width: x + A + B,
    height: A,
    pieces: [
      { x: 0, y: 0, w: C, h: A, color: colors.a },
      { x: C, y: B, w: B, h: C, color: colors.ab },
      { x: C, y: 0, w: B, h: B, color: colors.removed, label: area('b^2'), dash: true },
      { x, y: B, w: A, h: C, color: colors.a },
      { x: x + A, y: B, w: B, h: C, color: colors.ab },
    ],
    lengths: [
      { x: A / 2, y: A + M / 2, label: a },
      { x: -M / 2, y: A / 2, label: a },
      { x: C + B / 2, y: -M / 2, label: b },
      { x: x + (A + B) / 2, y: A + M / 2, label: of('a + b', a, b) },
      { x: x - M / 2, y: B + C / 2, label: of('a - b', a, b) },
    ],
    arrow: { from: A + 16, to: x - M - 8, y: A / 2 },
  }
}

/** A label centred on a point, in KaTeX: SVG text can't hold LaTeX. */
function Label(props: { x: number; y: number; w: number; h: number; children: Side }) {
  return (
    <foreignObject
      overflow="visible"
      x={props.x - props.w / 2}
      y={props.y - props.h / 2}
      width={props.w}
      height={props.h}
    >
      <div class="flex h-full items-center justify-center text-sm leading-none whitespace-nowrap">
        {tex`${props.children}`}
      </div>
    </foreignObject>
  )
}

/**
 * Where a remarkable identity comes from, as areas:
 * the square of side `a + b` cut in four, the square of side `a` without that of side `b` laid out as a rectangle…
 * `a` and `b` label the sides, either letters or a student's expressions;
 * the drawing's proportions stay the same, for lengths it can't know.
 *
 * @example
 * <IdentityFigure kind="difference" a={expr('a')} b={expr('b')} />
 */
export function IdentityFigure(props: { kind: IdentityKind; a: Side; b: Side }) {
  const figure = createMemo(() => layout(props.kind, props.a, props.b), { name: 'identity-figure' })
  return (
    <figure class="my-4">
      <svg
        viewBox={`${-M} ${-M} ${figure().width + 2 * M} ${figure().height + 2 * M}`}
        class="mx-auto block w-full"
        style={{ 'max-width': `${figure().width + 2 * M}px` }}
        role="img"
      >
        <defs>
          <marker
            id="identity-arrow"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#6b7280" />
          </marker>
        </defs>
        <For each={figure().pieces}>
          {(piece) => (
            <>
              <rect
                x={piece.x}
                y={piece.y}
                width={piece.w}
                height={piece.h}
                fill={piece.color}
                stroke="#374151"
                stroke-dasharray={piece.dash ? '4 3' : undefined}
              />
              <Show when={piece.label}>
                {(label) => (
                  <Label
                    x={piece.x + piece.w / 2}
                    y={piece.y + piece.h / 2}
                    w={piece.w}
                    h={piece.h}
                  >
                    {label()}
                  </Label>
                )}
              </Show>
            </>
          )}
        </For>
        <For each={figure().lengths}>
          {(length) => (
            <Label x={length.x} y={length.y} w={2 * A} h={M}>
              {length.label}
            </Label>
          )}
        </For>
        <Show when={figure().arrow}>
          {(arrow) => (
            <line
              x1={arrow().from}
              x2={arrow().to}
              y1={arrow().y}
              y2={arrow().y}
              stroke="#6b7280"
              stroke-width="2"
              marker-end="url(#identity-arrow)"
            />
          )}
        </Show>
      </svg>
      <figcaption class="mt-2 text-center text-sm">
        <Switch>
          <Match when={props.kind === 'difference'}>
            Le carré de côté {tex`${props.a}`} privé du carré de côté {tex`${props.b}`}, coupé en
            deux et remis bout à bout, forme un rectangle de côtés{' '}
            {tex`${of('a - b', props.a, props.b)}`} et {tex`${of('a + b', props.a, props.b)}`}.
          </Match>
          <Match when={props.kind === 'sum-square'}>
            Le carré de côté {tex`${of('a + b', props.a, props.b)}`} se compose d'un carré de côté{' '}
            {tex`${props.a}`}, d'un carré de côté {tex`${props.b}`} et de deux rectangles de côtés{' '}
            {tex`${props.a}`} et {tex`${props.b}`}.
          </Match>
          <Match when={props.kind === 'difference-square'}>
            Le carré de côté {tex`${props.a}`} se compose du carré de côté{' '}
            {tex`${of('a - b', props.a, props.b)}`}, d'un carré de côté {tex`${props.b}`} et de deux
            rectangles de côtés {tex`${props.b}`} et {tex`${of('a - b', props.a, props.b)}`}.
          </Match>
        </Switch>
      </figcaption>
    </figure>
  )
}
