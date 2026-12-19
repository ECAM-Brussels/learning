import { For, Show } from 'solid-js'
import { cn } from './classes'

/** The colours a vertex or a node can take, besides the default light grey. */
export type DiagramColor = 'blue' | 'orange' | 'gray'

const fills: Record<DiagramColor | 'default', string> = {
  default: '#f1f5f9',
  gray: '#e2e8f0',
  blue: '#bfdbfe',
  orange: '#eb811b',
}
const strokes: Record<DiagramColor | 'default', string> = {
  default: '#475569',
  gray: '#475569',
  blue: '#2563eb',
  orange: '#475569',
}
const ink = (color?: DiagramColor) => (color === 'orange' ? 'white' : '#1e293b')

/** A vertex's neighbours, or, in a weighted graph, the weight of the edge to each of them, as in Python. */
type Neighbours = readonly string[] | Readonly<Record<string, number>>

const isList = (neighbours: Neighbours | undefined): neighbours is readonly string[] =>
  Array.isArray(neighbours)

type GraphDiagramProps = {
  /**
   * Each vertex's neighbours, as a Python adjacency list, or a dictionary of weights for a weighted graph,
   * drawn on the edges; undirected, each edge is in the lists of both its ends.
   */
  graph: Readonly<Record<string, Neighbours>>
  /** Where each vertex is drawn, in units where a vertex has a radius of 24. */
  positions: Readonly<Record<string, readonly [number, number]>>
  /** Draws each edge as an arrow, from the vertex whose list holds it. */
  directed?: boolean
  colors?: Readonly<Record<string, DiagramColor>>
  /** Edges drawn thick and orange, such as those of a search tree, in either direction. */
  highlighted?: readonly (readonly [string, string])[]
  /** A short text in blue above each vertex that has one, such as its distance. */
  labels?: Readonly<Record<string, string | number>>
  /** A row of boxes under the graph, such as a queue or a call stack, after its label. */
  list?: { label?: string; items: readonly string[] }
  /** Sizes the figure: by default, its height follows its content. */
  class?: string
}

/**
 * A graph drawn at the given positions, which stay put from one figure to the next,
 * so that the steps of an algorithm can be shown one after the other.
 */
export function GraphDiagram(props: GraphDiagramProps) {
  const at = (vertex: string) => props.positions[vertex] ?? [0, 0]
  const bounds = () => {
    const points = Object.keys(props.graph).map(at)
    const xs = points.map(([x]) => x)
    const ys = points.map(([, y]) => y)
    return {
      left: Math.min(...xs),
      right: Math.max(...xs),
      top: Math.min(...ys),
      bottom: Math.max(...ys),
    }
  }
  const box = () => {
    const { left, right, top, bottom } = bounds()
    const height = bottom - top + 60 + (props.list ? 80 : 0)
    return { x: left - 60, y: top - 30, width: right - left + 130, height }
  }
  const neighbours = (u: string) => {
    const vs = props.graph[u]
    return isList(vs) ? vs : Object.keys(vs ?? {})
  }
  const weight = (u: string, v: string) => {
    const vs = props.graph[u]
    return isList(vs) ? undefined : vs?.[v]
  }
  const edges = () =>
    Object.keys(props.graph).flatMap((u) =>
      neighbours(u)
        .filter((v) => props.directed || u < v)
        .map((v) => [u, v] as const),
    )
  /** The edge from u to v, stopped short of v's circle so that its arrowhead shows. */
  const line = (u: string, v: string) => {
    const [x1, y1] = at(u)
    const [x2, y2] = at(v)
    const cut = props.directed ? 25 / Math.hypot(x2 - x1, y2 - y1) : 0
    return { x1, y1, x2: x2 - (x2 - x1) * cut, y2: y2 - (y2 - y1) * cut }
  }
  // Drawn as a path rather than a <marker>: markers are found by id across the page,
  // and the first figure to define one is often on a hidden slide, where it doesn't render.
  const arrowhead = (u: string, v: string) => {
    const { x1, y1, x2, y2 } = line(u, v)
    const length = Math.hypot(x2 - x1, y2 - y1)
    const [dx, dy] = [(x2 - x1) / length, (y2 - y1) / length]
    const [bx, by] = [x2 - dx * 14, y2 - dy * 14]
    return `M${x2} ${y2} L${bx - dy * 7} ${by + dx * 7} L${bx + dy * 7} ${by - dx * 7} Z`
  }
  const isHighlighted = (u: string, v: string) =>
    props.highlighted?.some(([a, b]) => (a === u && b === v) || (a === v && b === u)) ?? false
  const listY = () => bounds().bottom + 52
  return (
    <svg
      viewBox={`${box().x} ${box().y} ${box().width} ${box().height}`}
      class={cn('mx-auto max-w-full', props.class)}
      style={props.class ? undefined : { height: `${box().height / 13}rem` }}
    >
      <For each={edges()}>
        {([u, v]) => (
          <>
            <line
              {...line(u, v)}
              stroke={isHighlighted(u, v) ? '#eb811b' : props.directed ? '#475569' : '#94a3b8'}
              stroke-width={isHighlighted(u, v) ? 5 : 2}
            />
            <Show when={props.directed}>
              <path d={arrowhead(u, v)} fill="#475569" />
            </Show>
          </>
        )}
      </For>
      <For each={edges()}>
        {([u, v]) => (
          <Show when={weight(u, v) !== undefined}>
            {/* A white outline keeps the weight readable over its edge. */}
            <text
              x={(at(u)[0] + at(v)[0]) / 2}
              y={(at(u)[1] + at(v)[1]) / 2 + 8}
              text-anchor="middle"
              font-size="22"
              font-weight="bold"
              fill="#1e293b"
              stroke="white"
              stroke-width="8"
              paint-order="stroke"
            >
              {weight(u, v)}
            </text>
          </Show>
        )}
      </For>
      <For each={Object.keys(props.graph)}>
        {(vertex) => {
          const color = () => props.colors?.[vertex]
          return (
            <g>
              <circle
                cx={at(vertex)[0]}
                cy={at(vertex)[1]}
                r="24"
                fill={fills[color() ?? 'default']}
                stroke={strokes[color() ?? 'default']}
                stroke-width="2"
              />
              <text
                x={at(vertex)[0]}
                y={at(vertex)[1] + 9}
                text-anchor="middle"
                font-size="26"
                fill={ink(color())}
              >
                {vertex}
              </text>
              <Show when={props.labels?.[vertex] !== undefined}>
                <text x={at(vertex)[0] + 26} y={at(vertex)[1] - 20} font-size="20" fill="#2563eb">
                  {props.labels?.[vertex]}
                </text>
              </Show>
            </g>
          )
        }}
      </For>
      <Show when={props.list}>
        {(list) => (
          <>
            <text x={bounds().left - 50} y={listY() + 30} font-size="22" fill="#64748b">
              {list().label}
            </text>
            <For each={list().items}>
              {(item, i) => (
                <g>
                  <rect
                    x={bounds().left + 90 + i() * 50}
                    y={listY()}
                    width="42"
                    height="42"
                    rx="6"
                    fill={fills.blue}
                    stroke={strokes.blue}
                  />
                  <text
                    x={bounds().left + 111 + i() * 50}
                    y={listY() + 30}
                    text-anchor="middle"
                    font-size="22"
                    fill="#1e293b"
                  >
                    {item}
                  </text>
                </g>
              )}
            </For>
          </>
        )}
      </Show>
    </svg>
  )
}

/** A node of a tree, with its children from left to right. */
export type TreeNode = {
  label: string | number
  children?: readonly (TreeNode | undefined)[]
  color?: DiagramColor
  /** A short text in blue on the edge from its parent, such as a bit of a Huffman code. */
  edge?: string
}

type Placed = { node: TreeNode; x: number; level: number; parent?: Placed; left: boolean }

/**
 * Leaves evenly spaced, a gap between the trees of a forest, and parents above the middle of their children;
 * `complete` places nodes as in a complete binary tree instead, where a node keeps its place when nodes are added.
 */
function layout(roots: readonly TreeNode[], complete: boolean) {
  const placed: Placed[] = []
  let next = 0
  const tidy = (node: TreeNode, level: number, parent?: Placed, left = false): Placed => {
    const here: Placed = { node, x: 0, level, parent, left }
    placed.push(here)
    const children = (node.children ?? []).filter((child) => child !== undefined)
    if (children.length) {
      const placedChildren = children.map((child, i) =>
        tidy(child, level + 1, here, i < (children.length - 1) / 2),
      )
      here.x = (placedChildren[0]!.x + placedChildren.at(-1)!.x) / 2
    } else here.x = next++
    return here
  }
  const measureDepth = (node?: TreeNode): number =>
    node ? 1 + Math.max(0, ...(node.children ?? []).map(measureDepth)) : 0
  const levels = Math.max(...roots.map(measureDepth)) - 1
  const full = (node: TreeNode, level: number, position: number, parent?: Placed) => {
    const x = (position + 0.5) * 2 ** (levels - level) - 0.5
    const here: Placed = { node, x, level, parent, left: parent !== undefined && x < parent.x }
    placed.push(here)
    node.children?.forEach((child, i) => child && full(child, level + 1, position * 2 + i, here))
  }
  for (const root of roots) {
    if (complete) full(root, 0, 0)
    else {
      tidy(root, 0)
      next += 0.6
    }
  }
  const width = complete ? 2 ** levels - 1 : next - 1.6
  return { placed, width, depth: Math.max(0, ...placed.map((node) => node.level)) }
}

type TreeDiagramProps = {
  /** A tree, or the trees of a forest, drawn side by side. */
  tree: TreeNode | readonly TreeNode[]
  /** Nodes as circles, or as boxes wide enough for a longer label, such as `fib(5)`. */
  shape?: 'circle' | 'box'
  /** Labels in a monospace font, as code. */
  mono?: boolean
  /** Places nodes as in a complete binary tree, such as a heap: a node keeps its place as nodes come and go. */
  complete?: boolean
  /** Horizontal and vertical distances between nodes, 120 and 110 by default; a circle has a radius of 30. */
  spacing?: readonly [number, number]
  /**
   * The width, in leaves, and the depth the figure keeps room for:
   * the figures of an algorithm's steps then share their size.
   */
  width?: number
  depth?: number
  /** Sizes the figure: by default, its height follows its depth. */
  class?: string
}

/** A tree or a forest, laid out on its own. */
export function TreeDiagram(props: TreeDiagramProps) {
  const roots = (): readonly TreeNode[] => ('label' in props.tree ? [props.tree] : props.tree)
  const placed = () => layout(roots(), props.complete ?? false)
  const dx = () => props.spacing?.[0] ?? 120
  const dy = () => props.spacing?.[1] ?? 110
  const width = () => Math.max(props.width ?? 0, placed().width)
  const depth = () => Math.max(props.depth ?? 0, placed().depth)
  const x = (node: Placed) => 60 + (node.x + (width() - placed().width) / 2) * dx()
  const y = (node: Placed) => 50 + node.level * dy()
  const height = () => 100 + depth() * dy()
  const boxWidth = (label: string | number) => Math.max(84, `${label}`.length * 14)
  return (
    <svg
      viewBox={`0 0 ${120 + width() * dx()} ${height()}`}
      class={cn('mx-auto', props.class)}
      style={props.class ? undefined : { height: `${height() / 16}rem`, 'max-width': '100%' }}
    >
      <For each={placed().placed}>
        {(node) => (
          <Show when={node.parent}>
            {(parent) => (
              <>
                <line
                  x1={x(parent())}
                  y1={y(parent())}
                  x2={x(node)}
                  y2={y(node)}
                  stroke="#94a3b8"
                />
                <Show when={node.node.edge !== undefined}>
                  <text
                    x={(x(parent()) + x(node)) / 2 + (node.left ? -18 : 18)}
                    y={(y(parent()) + y(node)) / 2}
                    text-anchor="middle"
                    font-size="22"
                    font-family="Fira Mono, monospace"
                    fill="#2563eb"
                  >
                    {node.node.edge}
                  </text>
                </Show>
              </>
            )}
          </Show>
        )}
      </For>
      <For each={placed().placed}>
        {(node) => {
          const color = () => node.node.color
          return (
            <g>
              <Show
                when={props.shape === 'box'}
                fallback={
                  <circle
                    cx={x(node)}
                    cy={y(node)}
                    r="30"
                    fill={fills[color() ?? 'default']}
                    stroke={strokes[color() ?? 'default']}
                  />
                }
              >
                <rect
                  x={x(node) - boxWidth(node.node.label) / 2}
                  y={y(node) - 22}
                  width={boxWidth(node.node.label)}
                  height="44"
                  rx="10"
                  fill={fills[color() ?? 'default']}
                  stroke={strokes[color() ?? 'default']}
                />
              </Show>
              <text
                x={x(node)}
                y={y(node) + (props.shape === 'box' ? 8 : 9)}
                text-anchor="middle"
                font-size={props.shape === 'box' ? '24' : '26'}
                font-family={props.mono ? 'Fira Mono, monospace' : undefined}
                fill={ink(color())}
              >
                {node.node.label}
              </text>
            </g>
          )
        }}
      </For>
    </svg>
  )
}
