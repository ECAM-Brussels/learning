import { type JSX } from '@solidjs/web'
import { createContext, createMemo, createUniqueId, For, Show, useContext } from 'solid-js'
import { Latex } from './Latex'

/** A point of a figure, in the figure's units, `y` upwards: `[x, y]`. */
export type FigurePoint = readonly [number, number]

/** What labels a part of a figure: LaTeX, such as `'\vec v'`, or any JSX, such as `tex` from `@learning/core`. */
export type FigureLabel = string | JSX.Element

type Pixel = { x: number; y: number }

/** The part of the plane a figure shows, in its units. */
type View = { left: number; right: number; bottom: number; top: number }

const FigureContext = createContext<
  { view: () => View; unit: () => number; arrow: string } | undefined
>(undefined)

function useFigure() {
  const figure = useContext(FigureContext)
  if (!figure) throw new Error('A part of a figure must be inside <Figure>')
  return {
    ...figure,
    /** Where a point of the figure is drawn, in SVG pixels, `y` downwards. */
    px: (p: FigurePoint): Pixel => ({ x: figure.unit() * p[0], y: -figure.unit() * p[1] }),
  }
}

const plus = (p: Pixel, u: Pixel, k = 1) => ({ x: p.x + k * u.x, y: p.y + k * u.y })
const direction = (from: Pixel, to: Pixel) => {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1
  return { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
}
const centroid = (points: Pixel[]) => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
})
const path = (points: Pixel[], closed = false) =>
  points.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ') + (closed ? ' Z' : '')

/** The area of a polygon, in the figure's units. */
const computeArea = (points: readonly FigurePoint[]) =>
  Math.abs(
    points.reduce((sum, [x, y], i) => {
      const [nx, ny] = points[(i + 1) % points.length]!
      return sum + x * ny - nx * y
    }, 0),
  ) / 2

/** The part of a convex polygon below the height `h`. */
function below(points: readonly FigurePoint[], h: number): FigurePoint[] {
  const kept: FigurePoint[] = []
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]!
    if (p[1] <= h) kept.push(p)
    if (p[1] <= h !== q[1] <= h) {
      const t = (h - p[1]) / (q[1] - p[1])
      kept.push([p[0] + t * (q[0] - p[0]), h])
    }
  })
  return kept
}

/** The part of a convex polygon that `level` of its area of water fills, its surface level. */
function waterIn(points: readonly FigurePoint[], level: number): FigurePoint[] {
  if (level <= 0) return []
  if (level >= 1) return [...points]
  const target = level * computeArea(points)
  let [low, high] = [Math.min(...points.map((p) => p[1])), Math.max(...points.map((p) => p[1]))]
  for (let i = 0; i < 40; i++) {
    const h = (low + high) / 2
    if (computeArea(below(points, h)) < target) low = h
    else high = h
  }
  return below(points, (low + high) / 2)
}

/**
 * Where a label goes: a pixel, and the direction it extends to from there, centred on the pixel without one.
 * Anchored by its near side, a label of any width stays clear of what it labels.
 */
type Placement = { at: Pixel; towards?: Pixel }

/** Where a point's name goes: beside it, away from `from`. */
function nameAt(p: Pixel, from: Pixel): Placement {
  const u = direction(from, p)
  return { at: plus(p, u, 6), towards: u }
}

/** Where a segment's label goes: beside its middle, away from `from`. */
function besideSegment(p: Pixel, q: Pixel, from: Pixel): Placement {
  const middle = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }
  const along = direction(p, q)
  let normal = { x: -along.y, y: along.x }
  if (normal.x * (from.x - middle.x) + normal.y * (from.y - middle.y) > 0)
    normal = { x: -normal.x, y: -normal.y }
  return { at: plus(middle, normal, 5), towards: normal }
}

/** How a label sits along one axis: after the anchor, before it, or centred on it, by the direction it extends to. */
const align = (towards: number | undefined, size: number) => {
  // Within about 22° of the other axis, the label is centred on this one.
  if (towards !== undefined && towards > 0.38) return { offset: 0, flex: 'start' }
  if (towards !== undefined && towards < -0.38) return { offset: -size, flex: 'end' }
  return { offset: -size / 2, flex: 'center' }
}

/** A label at its placement: SVG text can't hold LaTeX, so it is HTML in a `foreignObject`. */
function LabelAt(props: { place: Placement; children: FigureLabel }) {
  const x = () => align(props.place.towards?.x, 200)
  const y = () => align(props.place.towards?.y, 40)
  return (
    <foreignObject
      overflow="visible"
      x={props.place.at.x + x().offset}
      y={props.place.at.y + y().offset}
      width={200}
      height={40}
    >
      <div
        class="flex h-full text-sm leading-none whitespace-nowrap"
        style={{ 'justify-content': x().flex, 'align-items': y().flex }}
      >
        <Show when={typeof props.children === 'string'} fallback={props.children}>
          <Latex value={props.children as string} />
        </Show>
      </div>
    </foreignObject>
  )
}

/**
 * A figure of the plane in SVG, for what doesn't move: a triangle, points on axes, areas.
 * What it holds is drawn by its parts (`Figure.Polygon`, `Figure.Point`…), in its own units, `y` upwards.
 * It shows the points of `fit`, `margin` units around them, rounded out to whole units with `wholeUnits`,
 * and `padding` pixels more for the labels.
 * A unit is `unit` pixels, fewer when the figure would be wider or higher than `size` pixels.
 * A figure that moves, is dragged or plots a function is a `Board`.
 *
 * @example
 * <Figure fit={[[0, 0], [4, 3]]} margin={1} wholeUnits unit={28} label="Repère orthonormé">
 *   <Figure.Grid />
 *   <Figure.Axes />
 *   <Figure.Arrow from={[0, 0]} to={[4, 3]} label="\vec v" />
 * </Figure>
 */
export const Figure = Object.assign(
  (props: {
    fit: FigurePoint[]
    margin?: number
    wholeUnits?: boolean
    unit?: number
    size?: number
    padding?: number
    /** What the figure shows, for screen readers. */
    label: string
    class?: string
    children?: JSX.Element
  }) => {
    const arrow = createUniqueId()
    const view = createMemo(
      () => {
        const xs = props.fit.map((p) => p[0])
        const ys = props.fit.map((p) => p[1])
        const margin = props.margin ?? 0
        const round = props.wholeUnits ? Math : { floor: (n: number) => n, ceil: (n: number) => n }
        return {
          left: round.floor(Math.min(...xs) - margin),
          right: round.ceil(Math.max(...xs) + margin),
          bottom: round.floor(Math.min(...ys) - margin),
          top: round.ceil(Math.max(...ys) + margin),
        }
      },
      { name: 'figure-view' },
    )
    const unit = createMemo(
      () => {
        const extent = Math.max(view().right - view().left, view().top - view().bottom) || 1
        return Math.min(props.unit ?? 40, (props.size ?? Infinity) / extent)
      },
      { name: 'figure-unit' },
    )
    const box = createMemo(
      () => {
        const padding = props.padding ?? 16
        return {
          x: unit() * view().left - padding,
          y: -unit() * view().top - padding,
          width: unit() * (view().right - view().left) + 2 * padding,
          height: unit() * (view().top - view().bottom) + 2 * padding,
        }
      },
      { name: 'figure-box' },
    )
    return (
      <svg
        viewBox={`${box().x} ${box().y} ${box().width} ${box().height}`}
        class={props.class ?? 'mx-auto my-2 block'}
        style={{ width: `${box().width}px`, 'max-width': '100%' }}
        // A label wider than the padding overflows it rather than being cut.
        overflow="visible"
        role="img"
        aria-label={props.label}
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
            <path d="M0 0 L10 5 L0 10 Z" fill="context-stroke" />
          </marker>
        </defs>
        <FigureContext value={{ view, unit, arrow }}>{props.children}</FigureContext>
      </svg>
    )
  },
  {
    /** A light grid over the whole figure, a line every `step` units, 1 by default. */
    Grid: (props: { step?: number }) => {
      const figure = useFigure()
      const lines = (from: number, to: number) => {
        const step = props.step ?? 1
        const first = Math.ceil(from / step)
        return Array.from(
          { length: Math.floor(to / step) - first + 1 },
          (_, i) => (first + i) * step,
        )
      }
      return (
        <g stroke="#e2e8f0">
          <For each={lines(figure.view().left, figure.view().right)}>
            {(x) => (
              <line
                x1={figure.px([x, 0]).x}
                x2={figure.px([x, 0]).x}
                y1={figure.px([0, figure.view().bottom]).y}
                y2={figure.px([0, figure.view().top]).y}
              />
            )}
          </For>
          <For each={lines(figure.view().bottom, figure.view().top)}>
            {(y) => (
              <line
                x1={figure.px([figure.view().left, 0]).x}
                x2={figure.px([figure.view().right, 0]).x}
                y1={figure.px([0, y]).y}
                y2={figure.px([0, y]).y}
              />
            )}
          </For>
        </g>
      )
    },
    /**
     * The axes through the origin, across the figure, with arrows,
     * numbered every `every` units: by default every unit, or every 2 or 5 when the units are small.
     */
    Axes: (props: { every?: number }) => {
      const figure = useFigure()
      const every = () => props.every ?? (figure.unit() >= 18 ? 1 : figure.unit() >= 9 ? 2 : 5)
      const numbers = (from: number, to: number) => {
        const first = Math.ceil(from / every())
        return Array.from(
          { length: Math.floor(to / every()) - first + 1 },
          (_, i) => (first + i) * every(),
        ).filter((n) => n !== 0)
      }
      // A true minus sign, as in print.
      const written = (n: number) => String(n).replace('-', '−')
      return (
        <g stroke="#64748b">
          <line
            x1={figure.px([figure.view().left, 0]).x}
            x2={figure.px([figure.view().right, 0]).x}
            y1={0}
            y2={0}
            marker-end={`url(#${figure.arrow})`}
          />
          <line
            x1={0}
            x2={0}
            y1={figure.px([0, figure.view().bottom]).y}
            y2={figure.px([0, figure.view().top]).y}
            marker-end={`url(#${figure.arrow})`}
          />
          <g font-size="10" fill="#64748b" stroke="none">
            <For each={numbers(figure.view().left, figure.view().right)}>
              {(x) => (
                <text x={figure.px([x, 0]).x} y={12} text-anchor="middle">
                  {written(x)}
                </text>
              )}
            </For>
            <For each={numbers(figure.view().bottom, figure.view().top)}>
              {(y) => (
                <text x={-4} y={figure.px([0, y]).y + 3} text-anchor="end">
                  {written(y)}
                </text>
              )}
            </For>
            <text x={-4} y={12} text-anchor="end">
              0
            </text>
          </g>
        </g>
      )
    },
    /**
     * A point, as a dot unless `dot={false}`, and its `name`,
     * placed away from the points of `nameAwayFrom`, such as the other vertices, or above right of it.
     */
    Point: (props: {
      at: FigurePoint
      name?: FigureLabel
      nameAwayFrom?: FigurePoint[]
      dot?: boolean
    }) => {
      const figure = useFigure()
      const p = () => figure.px(props.at)
      const away = () =>
        props.nameAwayFrom?.length
          ? centroid(props.nameAwayFrom.map((point) => figure.px(point)))
          : plus(p(), { x: -1, y: 1 })
      return (
        <>
          <Show when={props.dot ?? true}>
            <circle cx={p().x} cy={p().y} r="2.5" fill="currentColor" />
          </Show>
          <Show when={props.name}>
            {(name) => <LabelAt place={nameAt(p(), away())}>{name()}</LabelAt>}
          </Show>
        </>
      )
    },
    /** A segment, `dashed` or `thick`. */
    Segment: (props: { from: FigurePoint; to: FigurePoint; dashed?: boolean; thick?: boolean }) => {
      const figure = useFigure()
      return (
        <line
          x1={figure.px(props.from).x}
          y1={figure.px(props.from).y}
          x2={figure.px(props.to).x}
          y2={figure.px(props.to).y}
          stroke="currentColor"
          stroke-width={props.thick ? 2 : 1.5}
          stroke-dasharray={props.dashed ? '4 3' : undefined}
        />
      )
    },
    /**
     * An arrow from a point to another, a vector or a move, and its `label`,
     * beside its middle, away from `labelAwayFrom`, or on its left.
     * It takes the colour of the text, which a `class` such as `text-slate-500` changes.
     */
    Arrow: (props: {
      from: FigurePoint
      to: FigurePoint
      label?: FigureLabel
      labelAwayFrom?: FigurePoint
      class?: string
    }) => {
      const figure = useFigure()
      const [p, q] = [() => figure.px(props.from), () => figure.px(props.to)]
      const away = () => {
        if (props.labelAwayFrom) return figure.px(props.labelAwayFrom)
        const along = direction(p(), q())
        return plus(p(), { x: along.y, y: -along.x }, -1)
      }
      return (
        <g class={props.class}>
          <line
            x1={p().x}
            y1={p().y}
            x2={q().x}
            y2={q().y}
            stroke="currentColor"
            stroke-width="2"
            marker-end={`url(#${figure.arrow})`}
          />
          <Show when={props.label}>
            {(label) => <LabelAt place={besideSegment(p(), q(), away())}>{label()}</LabelAt>}
          </Show>
        </g>
      )
    },
    /**
     * A polygon through `points`, filled with `fill`, `dashed`, or `open`, the last side left out.
     * `names` names its vertices and `sides` labels each side, from a point to the next,
     * outside the polygon; leave a place `undefined` to label nothing there.
     */
    Polygon: (props: {
      points: FigurePoint[]
      names?: (FigureLabel | undefined)[]
      sides?: (FigureLabel | undefined)[]
      fill?: string
      dashed?: boolean
      open?: boolean
    }) => {
      const figure = useFigure()
      const pixels = () => props.points.map((point) => figure.px(point))
      const centre = () => centroid(pixels())
      const pixel = (i: number) => pixels()[i % pixels().length]!
      return (
        <>
          <path
            d={path(pixels(), !props.open)}
            fill={props.open ? 'none' : (props.fill ?? 'none')}
            stroke="currentColor"
            stroke-width="1.5"
            stroke-dasharray={props.dashed ? '4 3' : undefined}
          />
          <For each={props.sides ?? []}>
            {(label, i) => (
              <Show when={label}>
                {(label) => (
                  <LabelAt place={besideSegment(pixel(i()), pixel(i() + 1), centre())}>
                    {label()}
                  </LabelAt>
                )}
              </Show>
            )}
          </For>
          <For each={props.names ?? []}>
            {(name, i) => (
              <Show when={name}>
                {(name) => <LabelAt place={nameAt(pixel(i()), centre())}>{name()}</LabelAt>}
              </Show>
            )}
          </For>
        </>
      )
    },
    /** The mark of a right angle at a vertex, between the sides towards the two points of `towards`, `size` pixels wide. */
    RightAngle: (props: {
      at: FigurePoint
      towards: readonly [FigurePoint, FigurePoint]
      size?: number
    }) => {
      const figure = useFigure()
      const corner = () => {
        const p = figure.px(props.at)
        const size = props.size ?? 12
        const u = direction(p, figure.px(props.towards[0]))
        const v = direction(p, figure.px(props.towards[1]))
        return path([plus(p, u, size), plus(plus(p, u, size), v, size), plus(p, v, size)])
      }
      return <path d={corner()} fill="none" stroke="currentColor" />
    },
    /** The arc of the angle at a vertex, between the sides towards the two points of `between`, and its `label`. */
    Angle: (props: {
      at: FigurePoint
      between: readonly [FigurePoint, FigurePoint]
      label?: FigureLabel
    }) => {
      const figure = useFigure()
      const arc = createMemo(
        () => {
          const vertex = figure.px(props.at)
          const u = direction(vertex, figure.px(props.between[0]))
          const v = direction(vertex, figure.px(props.between[1]))
          const [p, q] = [plus(vertex, u, 26), plus(vertex, v, 26)]
          const sweep = u.x * v.y - u.y * v.x > 0 ? 1 : 0
          return {
            path: `M${p.x} ${p.y} A26 26 0 0 ${sweep} ${q.x} ${q.y}`,
            label: {
              at: plus(vertex, direction({ x: 0, y: 0 }, plus(u, v)), 30),
              towards: direction({ x: 0, y: 0 }, plus(u, v)),
            },
          }
        },
        { name: 'figure-angle' },
      )
      return (
        <>
          <path d={arc().path} fill="none" stroke="currentColor" />
          <Show when={props.label}>
            {(label) => <LabelAt place={arc().label}>{label()}</LabelAt>}
          </Show>
        </>
      )
    },
    /** A rectangle from its bottom left corner `at`, `width` by `height`, filled with `fill` or `dashed`, its `label` inside. */
    Rectangle: (props: {
      at: FigurePoint
      width: number
      height: number
      fill?: string
      dashed?: boolean
      label?: FigureLabel
    }) => {
      const figure = useFigure()
      const corner = () => figure.px([props.at[0], props.at[1] + props.height])
      return (
        <>
          <rect
            x={corner().x}
            y={corner().y}
            width={figure.unit() * props.width}
            height={figure.unit() * props.height}
            fill={props.fill ?? 'none'}
            stroke="currentColor"
            stroke-dasharray={props.dashed ? '4 3' : undefined}
          />
          <Show when={props.label}>
            {(label) => (
              <LabelAt
                place={{
                  at: figure.px([props.at[0] + props.width / 2, props.at[1] + props.height / 2]),
                }}
              >
                {label()}
              </LabelAt>
            )}
          </Show>
        </>
      )
    },
    /** A length written beside the segment from a point to another, away from `awayFrom`, such as the shape's centre. */
    Length: (props: {
      from: FigurePoint
      to: FigurePoint
      awayFrom: FigurePoint
      children: FigureLabel
    }) => {
      const figure = useFigure()
      return (
        <LabelAt
          place={besideSegment(
            figure.px(props.from),
            figure.px(props.to),
            figure.px(props.awayFrom),
          )}
        >
          {props.children}
        </LabelAt>
      )
    },
    /**
     * Water in a convex polygon, a container seen from the side:
     * it fills `level` of its area, from 0 to 1, from the bottom of the figure up, its surface level
     * however the polygon is turned. Draw the polygon after it, so that its sides show over the water.
     */
    Water: (props: { points: FigurePoint[]; level: number }) => {
      const figure = useFigure()
      const water = () => waterIn(props.points, props.level).map((point) => figure.px(point))
      return (
        <Show when={water().length}>
          <path d={path(water(), true)} fill="#7dd3fc" fill-opacity="0.8" />
        </Show>
      )
    },
    /** A label centred on a point, LaTeX or JSX. */
    Label: (props: { at: FigurePoint; children: FigureLabel }) => {
      const figure = useFigure()
      return <LabelAt place={{ at: figure.px(props.at) }}>{props.children}</LabelAt>
    },
  },
)
