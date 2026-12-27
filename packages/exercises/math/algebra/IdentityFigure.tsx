import { Figure, type FigurePoint } from '@learning/components'
import { expr, tex, type Expression } from '@learning/core'
import { createMemo, For, Match, Show, Switch } from 'solid-js'

/**
 * The figures of remarkable identities:
 * `difference` for `a^2 - b^2 = (a - b)(a + b)`,
 * `sum-square` for `(a + b)^2 = a^2 + 2ab + b^2`,
 * `difference-square` for `(a - b)^2 = a^2 - 2ab + b^2`;
 * and `square-to-complete`, `a^2 + 2ab` as the square of side `a + b` without its corner, to complete the square.
 */
export type IdentityKind = 'difference' | 'sum-square' | 'difference-square' | 'square-to-complete'

type Side = Expression<'output'>

/** Lengths drawn, in pixels of the drawing: it only illustrates, its proportions aren't those of `a` and `b`. */
const A = 180
const B = 72
const C = A - B
/** Room around a figure for the lengths along its sides. */
const M = 36

const colors = { a: '#bfdbfe', b: '#fed7aa', ab: '#bbf7d0' }

/** A piece of a figure, from its bottom left corner, `y` upwards. */
type Piece = {
  at: FigurePoint
  width: number
  height: number
  fill?: string
  label?: Side
  dashed?: boolean
}
/** A length along a side, written away from the centre of its figure. */
type Length = { from: FigurePoint; to: FigurePoint; awayFrom: FigurePoint; label: Side }

const of = (template: string, a: Side, b: Side) => expr(template).subs({ a, b })

/** The pieces, the lengths along their sides and the size of each figure. */
type Layout = {
  width: number
  height: number
  pieces: Piece[]
  lengths: Length[]
  arrow?: { from: FigurePoint; to: FigurePoint }
}

function layout(kind: IdentityKind, a: Side, b: Side): Layout {
  const area = (template: string) => of(template, a, b).simplify()
  if (kind === 'sum-square' || kind === 'square-to-complete') {
    const centre: FigurePoint = [(A + B) / 2, (A + B) / 2]
    const corner: Piece =
      kind === 'sum-square'
        ? { at: [A, A], width: B, height: B, fill: colors.b, label: area('b^2') }
        : { at: [A, A], width: B, height: B, dashed: true }
    return {
      width: A + B,
      height: A + B,
      pieces: [
        { at: [0, 0], width: A, height: A, fill: colors.a, label: area('a^2') },
        { at: [A, 0], width: B, height: A, fill: colors.ab, label: area('ab') },
        { at: [0, A], width: A, height: B, fill: colors.ab, label: area('ab') },
        corner,
      ],
      lengths: [
        { from: [0, 0], to: [A, 0], awayFrom: centre, label: a },
        { from: [A, 0], to: [A + B, 0], awayFrom: centre, label: b },
        { from: [0, 0], to: [0, A], awayFrom: centre, label: a },
        { from: [0, A], to: [0, A + B], awayFrom: centre, label: b },
      ],
    }
  }
  if (kind === 'difference-square') {
    const centre: FigurePoint = [A / 2, A / 2]
    return {
      width: A,
      height: A,
      pieces: [
        { at: [0, 0], width: C, height: C, fill: colors.a, label: of('(a - b)^2', a, b) },
        { at: [C, 0], width: B, height: C, fill: colors.ab, label: of('b(a - b)', a, b) },
        { at: [0, C], width: C, height: B, fill: colors.ab, label: of('b(a - b)', a, b) },
        { at: [C, C], width: B, height: B, fill: colors.b, label: area('b^2') },
      ],
      lengths: [
        { from: [0, 0], to: [C, 0], awayFrom: centre, label: of('a - b', a, b) },
        { from: [C, 0], to: [A, 0], awayFrom: centre, label: b },
        { from: [0, 0], to: [0, C], awayFrom: centre, label: of('a - b', a, b) },
        { from: [0, C], to: [0, A], awayFrom: centre, label: b },
      ],
    }
  }
  // The square of side a without the square of side b, cut in two and laid end to end.
  const x = A + 2 * M + 24
  const square: FigurePoint = [A / 2, A / 2]
  const rectangle: FigurePoint = [x + (A + B) / 2, C / 2]
  return {
    width: x + A + B,
    height: A,
    pieces: [
      { at: [0, 0], width: C, height: A, fill: colors.a },
      { at: [C, 0], width: B, height: C, fill: colors.ab },
      { at: [C, C], width: B, height: B, label: area('b^2'), dashed: true },
      { at: [x, 0], width: A, height: C, fill: colors.a },
      { at: [x + A, 0], width: B, height: C, fill: colors.ab },
    ],
    lengths: [
      { from: [0, 0], to: [A, 0], awayFrom: square, label: a },
      { from: [0, 0], to: [0, A], awayFrom: square, label: a },
      { from: [C, A], to: [A, A], awayFrom: square, label: b },
      { from: [x, 0], to: [x + A + B, 0], awayFrom: rectangle, label: of('a + b', a, b) },
      { from: [x, 0], to: [x, C], awayFrom: rectangle, label: of('a - b', a, b) },
    ],
    arrow: { from: [A + 16, A / 2], to: [x - M - 8, A / 2] },
  }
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
      <Figure
        fit={[
          [0, 0],
          [figure().width, figure().height],
        ]}
        unit={1}
        padding={M}
        label="Une identité remarquable, en aires"
      >
        <For each={figure().pieces}>
          {(piece) => (
            <Figure.Rectangle
              at={piece.at}
              width={piece.width}
              height={piece.height}
              fill={piece.fill}
              dashed={piece.dashed}
              label={piece.label && tex`${piece.label}`}
            />
          )}
        </For>
        <For each={figure().lengths}>
          {(length) => (
            <Figure.Length from={length.from} to={length.to} awayFrom={length.awayFrom}>
              {tex`${length.label}`}
            </Figure.Length>
          )}
        </For>
        <Show when={figure().arrow}>
          {(arrow) => <Figure.Arrow from={arrow().from} to={arrow().to} class="text-gray-500" />}
        </Show>
      </Figure>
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
          <Match when={props.kind === 'square-to-complete'}>
            Un carré de côté {tex`${props.a}`} et deux rectangles de côtés {tex`${props.a}`} et{' '}
            {tex`${props.b}`}
            {'\u00a0'}: il leur manque un coin pour former un carré.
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
