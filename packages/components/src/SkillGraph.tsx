import type { MasteryState } from '@learning/skills'
import ELK, { type ElkExtendedEdge, type ElkNode } from 'elkjs/lib/elk.bundled.js'
import { createMemo, createSignal, For, Show } from 'solid-js'
import { MasteryMark } from './MasteryMark'
import { useLang } from './Meta'

export type SkillGraphNode = {
  id: string
  label: string
  /** The expanded node it is drawn inside. */
  container?: string
  expandable: boolean
  expanded: boolean
  /** A prerequisite from outside what is shown, drawn dashed. */
  boundary: boolean
  /** How many skills it is made of. */
  size?: number
  color?: string
  href?: string
  /** How far the student is, and how many of its skills are mastered if it is a group. */
  mastery?: { state: MasteryState; mastered: number; total: number }
  /** One to work on next, which stands out. */
  next?: boolean
}

type Edge = { from: string; to: string }

export type SkillGraphProps = {
  nodes: readonly SkillGraphNode[]
  /** From prerequisite to skill. */
  edges: readonly Edge[]
  onToggle?: (id: string) => void
  /** Draws dots, whose labels appear on hover; by default, when there are too many skills to label. */
  compact?: boolean
  class?: string
}

const elk = new ELK()

const MAX_LABELLED = 20
const DEFAULT_COLOR = '#257de0'
const INK = '#1e293b'
const MUTED = '#64748b'
const LINE = '#b6c2d1'

const FONT_SIZE = 15
const cardHeight = 42
const dotBox = 40
/** How much a labelled graph shrinks to fit its page before it scrolls instead. */
const MIN_SCALE = 0.75
const header = 42
const padding = 14
const toggleWidth = (node: SkillGraphNode) => (node.mastery ? 56 : 40)

const stateLabels = {
  fr: { todo: 'pas commencée', started: 'en cours', mastered: 'maîtrisée' },
  en: { todo: 'not started', started: 'in progress', mastered: 'mastered' },
}

let canvas: CanvasRenderingContext2D | null | undefined
function textWidth(text: string) {
  canvas ??= document.createElement('canvas').getContext('2d')
  if (!canvas) return text.length * FONT_SIZE * 0.5
  canvas.font = `300 ${FONT_SIZE}px "Fira Sans", sans-serif`
  return canvas.measureText(text).width
}

const cardWidth = (node: SkillGraphNode) =>
  Math.ceil(30 + textWidth(node.label) + (node.expandable ? toggleWidth(node) + 14 : 16))

const count = ({ mastery, size }: SkillGraphNode) =>
  mastery ? `${mastery.mastered}/${mastery.total}` : size

const radius = (node: SkillGraphNode) => Math.min(12, 7 + 1.5 * Math.sqrt(node.size ?? 0))

type Placed = { node: SkillGraphNode; x: number; y: number; width: number; height: number }
type Point = { x: number; y: number }

/** A line through the points, its corners rounded. */
function roundedPath(points: Point[]) {
  const [start, ...rest] = points
  const toward = (from: Point, to: Point, distance: number) => {
    const length = Math.hypot(to.x - from.x, to.y - from.y) || 1
    const t = Math.min(distance, length / 2) / length
    return `${from.x + (to.x - from.x) * t} ${from.y + (to.y - from.y) * t}`
  }
  return rest.reduce((path, point, i) => {
    const next = rest[i + 1]
    if (!next) return `${path} L ${point.x} ${point.y}`
    return `${path} L ${toward(point, points[i]!, 12)} Q ${point.x} ${point.y} ${toward(point, next, 12)}`
  }, `M ${start!.x} ${start!.y}`)
}

async function layout(props: SkillGraphProps) {
  // Read before awaiting: afterwards, until the new graph is shown, the props still give the previous one.
  const { nodes, edges } = props
  const compact = props.compact ?? nodes.length > MAX_LABELLED
  // The boxes are as wide as their labels, measured in the page's font.
  await (document as Partial<Document>).fonts?.ready
  const spacing = {
    'elk.layered.spacing.nodeNodeBetweenLayers': compact ? '28' : '44',
    'elk.spacing.nodeNode': compact ? '4' : '14',
  }
  const childrenOf = (container?: string): ElkNode[] => {
    const siblings = nodes.filter((node) => node.container === container)
    // Cards of one width line up in columns.
    const width = Math.max(...siblings.filter((node) => !node.expanded).map(cardWidth), 0)
    return siblings.map((node) =>
      node.expanded
        ? {
            id: node.id,
            children: childrenOf(node.id),
            layoutOptions: {
              ...spacing,
              'elk.alignment': 'LEFT',
              'elk.padding': `[top=${header},left=${padding},bottom=${padding},right=${padding}]`,
              'elk.nodeSize.constraints': 'MINIMUM_SIZE',
              'elk.nodeSize.minimum': `(${cardWidth(node)}, 0)`,
            },
          }
        : {
            id: node.id,
            width: compact ? dotBox : width,
            height: compact ? dotBox : cardHeight,
            layoutOptions: { 'elk.alignment': 'LEFT' },
          },
    )
  }
  const graph: ElkNode = await elk.layout({
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      // What is learned first is on the left.
      'elk.direction': 'RIGHT',
      'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
      'elk.padding': '[top=0,left=0,bottom=0,right=0]',
      ...spacing,
      'elk.edgeRouting': 'ORTHOGONAL',
      // Only the root accepts it: ELK fails when a container sets it too.
      'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
    },
    children: childrenOf(undefined),
    edges: edges.map(({ from, to }): ElkExtendedEdge => ({
      id: `${from} ${to}`,
      sources: [from],
      targets: [to],
    })),
  })

  // ELK places each node relative to its container, and each edge relative to the node it names as its container.
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const placed = new Map<string, Placed>()
  const place = (children: ElkNode[] | undefined, dx: number, dy: number) => {
    for (const child of children ?? []) {
      const x = dx + (child.x ?? 0)
      const y = dy + (child.y ?? 0)
      const node = byId.get(child.id)
      if (node)
        placed.set(child.id, { node, x, y, width: child.width ?? 0, height: child.height ?? 0 })
      place(child.children, x, y)
    }
  }
  place(graph.children, 0, 0)
  const lines = (graph.edges ?? []).flatMap((edge) => {
    const origin = edge.container ? placed.get(edge.container) : undefined
    return (edge.sections ?? []).map((section) => {
      const points = [section.startPoint, ...(section.bendPoints ?? []), section.endPoint].map(
        (p) => ({ x: p.x + (origin?.x ?? 0), y: p.y + (origin?.y ?? 0) }),
      )
      const end = points.at(-1)!
      return {
        id: edge.id,
        from: edge.sources[0]!,
        to: edge.targets[0]!,
        path: roundedPath([...points.slice(0, -1), { x: end.x - 6, y: end.y }]),
        end,
      }
    })
  })
  return {
    compact,
    nodes: [...placed.values()],
    edges: lines,
    width: graph.width ?? 0,
    height: graph.height ?? 0,
  }
}

/** What leads to a skill and what it leads to, prerequisites of a skill around it included. */
function pathThrough(
  id: string,
  nodes: readonly Placed[],
  edges: readonly (Edge & { id: string })[],
) {
  const containers = new Map(nodes.map(({ node }) => [node.id, node.container]))
  const around = (id: string | undefined): string[] =>
    id === undefined ? [] : [id, ...around(containers.get(id))]
  const reached = new Set([id])
  const lines = new Set<string>()
  const walk = (near: 'from' | 'to', far: 'from' | 'to') => {
    const visited = new Set<string>()
    const visit = (current: string) => {
      if (visited.has(current)) return
      visited.add(current)
      reached.add(current)
      for (const edge of edges) {
        if (!around(current).includes(edge[near])) continue
        lines.add(edge.id)
        visit(edge[far])
      }
    }
    visit(id)
  }
  walk('to', 'from')
  walk('from', 'to')
  const inside = nodes
    .map(({ node }) => node.id)
    .filter((n) => around(n).some((a) => reached.has(a)))
  return { nodes: new Set(inside.flatMap(around)), lines }
}

/**
 * A graph of skills read from left to right, each prerequisite an arrow towards what it serves:
 * an expanded skill is drawn around its subgraph, and its button collapses it.
 * Each skill links to its page, and pointing at one shows the path through it.
 */
export default function SkillGraph(props: SkillGraphProps) {
  const lang = useLang()
  const toggleLabel = (expanded: boolean) =>
    lang() === 'en' ? (expanded ? 'Collapse' : 'Expand') : expanded ? 'Replier' : 'Déplier'
  const drawn = createMemo(() => layout(props), { name: 'skill-graph-layout' })
  const [active, setActive] = createSignal<string | undefined>(undefined, {
    name: 'skill-graph-active',
  })
  const path = createMemo(
    () => {
      const id = active()
      if (id === undefined) return undefined
      const found = pathThrough(id, drawn().nodes, drawn().edges)
      // A skill without any arrow leaves the others as they are.
      return found.lines.size > 0 ? found : undefined
    },
    { name: 'skill-graph-path' },
  )
  const faded = (id: string) => {
    const shown = path()
    return shown !== undefined && !shown.nodes.has(id)
  }
  const colorOf = (id: string) =>
    drawn().nodes.find(({ node }) => node.id === id)?.node.color ?? DEFAULT_COLOR
  const hovered = () =>
    drawn().compact
      ? drawn().nodes.find(({ node }) => node.id === active() && !node.expanded)
      : undefined
  const motion = 'motion-safe:transition-all motion-safe:duration-300'

  return (
    <div class={['not-prose', { 'overflow-x-auto': !drawn().compact }, props.class]}>
      <svg
        viewBox={`-4 -4 ${drawn().width + 8} ${drawn().height + 8}`}
        // Labelled, it scrolls on a narrow screen rather than shrink its text too much.
        style={{
          width: `${drawn().width + 8}px`,
          'max-width': '100%',
          'min-width': drawn().compact ? undefined : `${(drawn().width + 8) * MIN_SCALE}px`,
        }}
        class="mx-auto block overflow-visible"
        role="group"
        aria-label={lang() === 'en' ? 'Skill graph' : 'Graphe des compétences'}
      >
        <For each={drawn().nodes.filter((p) => p.node.expanded)} keyed={(p) => p.node.id}>
          {(container) => (
            <rect
              x={container().x}
              y={container().y}
              width={container().width}
              height={container().height}
              rx="16"
              fill={container().node.color ?? DEFAULT_COLOR}
              fill-opacity="0.07"
              stroke={container().node.color ?? DEFAULT_COLOR}
              stroke-opacity="0.35"
              class={motion}
              opacity={faded(container().node.id) ? 0.35 : 1}
            />
          )}
        </For>
        <For each={drawn().edges} keyed={(edge) => edge.id}>
          {(edge) => {
            const lit = () => path()?.lines.has(edge().id) ?? false
            const stroke = () => (lit() ? colorOf(edge().to) : LINE)
            return (
              <g class={motion} opacity={path() && !lit() ? 0.35 : 1}>
                <path
                  d={edge().path}
                  fill="none"
                  stroke={stroke()}
                  stroke-width={lit() ? 2.5 : 1.75}
                  stroke-linecap="round"
                />
                <path
                  d={`M ${edge().end.x} ${edge().end.y} l -8 -4.5 v 9 z`}
                  fill={stroke()}
                  stroke={stroke()}
                  stroke-linejoin="round"
                />
              </g>
            )
          }}
        </For>
        <For each={drawn().nodes} keyed={(p) => p.node.id}>
          {(p) => {
            const node = () => p().node
            const color = () => node().color ?? DEFAULT_COLOR
            const isActive = () => active() === node().id
            const name = () => {
              const mastery = node().mastery
              return mastery
                ? `${node().label}, ${stateLabels[lang()][mastery.state]}`
                : node().label
            }
            const outline = () => {
              if (isActive() || node().next) return color()
              return node().boundary ? '#94a3b8' : '#d5dde7'
            }
            return (
              <g
                class={motion}
                style={{ transform: `translate(${p().x}px, ${p().y}px)` }}
                opacity={faded(node().id) ? 0.35 : 1}
                onPointerEnter={() => setActive(node().id)}
                onPointerLeave={() => setActive(undefined)}
                onFocusIn={() => setActive(node().id)}
                onFocusOut={() => setActive(undefined)}
              >
                <a href={node().href} aria-label={name()} class="outline-none">
                  <Show
                    when={drawn().compact && !node().expanded}
                    fallback={
                      <>
                        <Show when={!node().expanded}>
                          <rect
                            width={p().width}
                            height={p().height}
                            rx="12"
                            fill={node().boundary ? '#f8fafc' : 'white'}
                            stroke={outline()}
                            stroke-width={isActive() || node().next ? 2 : 1.25}
                            stroke-dasharray={node().boundary ? '5 4' : undefined}
                            class={{ 'drop-shadow-sm': !node().boundary }}
                          />
                        </Show>
                        <Show
                          when={node().mastery}
                          fallback={
                            <circle
                              cx="17"
                              cy={cardHeight / 2}
                              r="4.5"
                              fill={node().boundary ? 'white' : color()}
                              stroke={color()}
                              stroke-width="1.5"
                            />
                          }
                        >
                          {(mastery) => (
                            <g transform={`translate(17, ${cardHeight / 2})`}>
                              <MasteryMark state={mastery().state} color={color()} />
                            </g>
                          )}
                        </Show>
                        <text
                          x="30"
                          y={cardHeight / 2 + 5}
                          font-size={String(FONT_SIZE)}
                          font-weight={node().expanded ? 'bold' : undefined}
                          fill={node().boundary ? MUTED : INK}
                        >
                          {node().label}
                        </text>
                      </>
                    }
                  >
                    <rect width={p().width} height={p().height} fill="transparent" />
                    <Show when={node().size}>
                      <circle
                        cx={p().width / 2}
                        cy={p().height / 2}
                        r={radius(node()) + 7}
                        fill={color()}
                        fill-opacity="0.18"
                      />
                    </Show>
                    <Show
                      when={node().mastery}
                      fallback={
                        <circle
                          cx={p().width / 2}
                          cy={p().height / 2}
                          r={radius(node()) + (isActive() ? 2 : 0)}
                          fill={node().boundary ? 'white' : color()}
                          stroke={node().boundary ? color() : 'white'}
                          stroke-width="2"
                          class={motion}
                        />
                      }
                    >
                      {(mastery) => (
                        <g transform={`translate(${p().width / 2}, ${p().height / 2})`}>
                          <MasteryMark
                            state={mastery().state}
                            color={color()}
                            radius={radius(node()) + (isActive() ? 2 : 0)}
                          />
                        </g>
                      )}
                    </Show>
                  </Show>
                </a>
                <Show
                  when={
                    node().expandable && props.onToggle && (!drawn().compact || node().expanded)
                  }
                >
                  <g
                    role="button"
                    tabindex="0"
                    aria-expanded={node().expanded ? 'true' : 'false'}
                    aria-label={`${toggleLabel(node().expanded)} ${node().label}`}
                    class="group cursor-pointer outline-none"
                    style={{
                      transform: `translate(${p().width - toggleWidth(node()) - 8}px, 9px)`,
                    }}
                    onClick={() => props.onToggle?.(node().id)}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' && e.key !== ' ') return
                      e.preventDefault()
                      props.onToggle?.(node().id)
                    }}
                  >
                    <rect
                      width={toggleWidth(node())}
                      height="24"
                      rx="12"
                      fill={color()}
                      class="[fill-opacity:0.12] group-hover:[fill-opacity:0.25] group-focus-visible:[fill-opacity:0.35]"
                    />
                    <text
                      x={(toggleWidth(node()) - 12) / 2}
                      y="17"
                      text-anchor="middle"
                      font-size="13"
                      fill={INK}
                    >
                      {count(node())}
                    </text>
                    <path
                      d={node().expanded ? 'M -16 10 l 4 4 l 4 -4' : 'M -14 8 l 4 4 l -4 4'}
                      transform={`translate(${toggleWidth(node())}, 0)`}
                      fill="none"
                      stroke={INK}
                      stroke-width="1.75"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </g>
                </Show>
              </g>
            )
          }}
        </For>
        <Show when={hovered()}>
          {(p) => {
            const width = () => textWidth(p().node.label) + 20
            return (
              <g
                class="pointer-events-none"
                style={{
                  transform: `translate(${p().x + p().width / 2 - width() / 2}px, ${p().y - 30}px)`,
                }}
              >
                <rect width={width()} height="28" rx="8" fill={INK} />
                <text
                  x={width() / 2}
                  y="19"
                  text-anchor="middle"
                  font-size={String(FONT_SIZE)}
                  fill="white"
                >
                  {p().node.label}
                </text>
              </g>
            )
          }}
        </Show>
      </svg>
    </div>
  )
}
