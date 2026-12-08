import ELK, { type ElkExtendedEdge, type ElkNode } from 'elkjs/lib/elk.bundled.js'
import { createMemo, For, Show } from 'solid-js'

export type SkillGraphNode = {
  id: string
  label: string
  /** The expanded node it is drawn inside. */
  container?: string
  expandable: boolean
  expanded: boolean
  /** A prerequisite from outside what is shown, drawn dashed. */
  boundary: boolean
  href?: string
}

export type SkillGraphProps = {
  nodes: readonly SkillGraphNode[]
  /** From prerequisite to skill. */
  edges: readonly { from: string; to: string }[]
  onToggle?: (id: string) => void
  class?: string
}

const elk = new ELK()
const height = 40
const header = 36
const padding = 12
// The labels are drawn at 14px: an estimate is enough to size the boxes.
const width = (label: string) => Math.max(120, label.length * 7.4 + 48)

type Placed = { node: SkillGraphNode; x: number; y: number; width: number; height: number }

async function layout(props: SkillGraphProps) {
  // Read before awaiting: afterwards, until the new graph is shown, the props still give the previous one.
  const { nodes, edges } = props
  const childrenOf = (container?: string): ElkNode[] =>
    nodes
      .filter((node) => node.container === container)
      .map((node) => ({
        id: node.id,
        width: width(node.label),
        height,
        children: node.expanded ? childrenOf(node.id) : undefined,
        layoutOptions: node.expanded
          ? { 'elk.padding': `[top=${header},left=${padding},bottom=${padding},right=${padding}]` }
          : undefined,
      }))
  const graph: ElkNode = await elk.layout({
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'DOWN',
      'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
      'elk.layered.spacing.nodeNodeBetweenLayers': '40',
      'elk.spacing.nodeNode': '24',
      'elk.edgeRouting': 'ORTHOGONAL',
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
    return (edge.sections ?? []).map((section) =>
      [section.startPoint, ...(section.bendPoints ?? []), section.endPoint]
        .map((p) => `${p.x + (origin?.x ?? 0)},${p.y + (origin?.y ?? 0)}`)
        .join(' '),
    )
  })
  return {
    nodes: [...placed.values()],
    edges: lines,
    width: graph.width ?? 0,
    height: graph.height ?? 0,
  }
}

/**
 * A graph of skills, each prerequisite an arrow towards what it serves:
 * an expanded skill is drawn around its subgraph, and its button collapses it.
 * Each skill links to its page.
 */
export default function SkillGraph(props: SkillGraphProps) {
  const drawn = createMemo(() => layout(props), { name: 'skill-graph-layout' })
  return (
    <svg
      viewBox={`-8 -8 ${drawn().width + 16} ${drawn().height + 16}`}
      class={['not-prose mx-auto max-w-full', props.class]}
      style={{ width: `${drawn().width + 16}px` }}
      role="group"
      aria-label="Graphe des compétences"
    >
      <defs>
        <marker
          id="skill-graph-arrow"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#64748b" />
        </marker>
      </defs>
      <For each={drawn().nodes.filter((p) => p.node.expanded)}>
        {(container) => (
          <rect
            x={container.x}
            y={container.y}
            width={container.width}
            height={container.height}
            rx="12"
            fill="#f8fafc"
            stroke="#93c5fd"
            stroke-width="1.5"
          />
        )}
      </For>
      <For each={drawn().edges}>
        {(points) => (
          <polyline
            points={points}
            fill="none"
            stroke="#64748b"
            stroke-width="1.5"
            marker-end="url(#skill-graph-arrow)"
          />
        )}
      </For>
      <For each={drawn().nodes}>
        {(placed) => {
          const p = () => placed
          const box = () => (p().node.expanded ? { ...p(), height: header - 6 } : p())
          return (
            <g>
              <Show when={!p().node.expanded}>
                <rect
                  x={p().x}
                  y={p().y}
                  width={p().width}
                  height={p().height}
                  rx="8"
                  fill={p().node.boundary ? 'white' : '#dbeafe'}
                  stroke={p().node.boundary ? '#94a3b8' : '#2563eb'}
                  stroke-width="1.5"
                  stroke-dasharray={p().node.boundary ? '5 4' : undefined}
                />
              </Show>
              <a href={p().node.href}>
                <text
                  x={box().x + 12}
                  y={box().y + box().height / 2 + 5}
                  font-size="14"
                  font-weight={p().node.expanded ? 'bold' : undefined}
                  fill={p().node.boundary ? '#64748b' : '#1e293b'}
                  // A halo of the box's colour keeps the label readable where an edge crosses it.
                  stroke={p().node.expanded ? '#f8fafc' : 'none'}
                  stroke-width="6"
                  paint-order="stroke"
                  class="hover:underline"
                >
                  {p().node.label}
                </text>
              </a>
              <Show when={p().node.expandable && props.onToggle}>
                <g
                  role="button"
                  tabindex="0"
                  aria-expanded={p().node.expanded ? 'true' : 'false'}
                  aria-label={`${p().node.expanded ? 'Replier' : 'Déplier'} ${p().node.label}`}
                  class="cursor-pointer"
                  onClick={() => props.onToggle?.(p().node.id)}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' && e.key !== ' ') return
                    e.preventDefault()
                    props.onToggle?.(p().node.id)
                  }}
                >
                  <circle
                    cx={box().x + box().width - 18}
                    cy={box().y + box().height / 2}
                    r="10"
                    fill="white"
                    stroke="#2563eb"
                  />
                  <text
                    x={box().x + box().width - 18}
                    y={box().y + box().height / 2 + 5}
                    text-anchor="middle"
                    font-size="16"
                    fill="#2563eb"
                  >
                    {p().node.expanded ? '−' : '+'}
                  </text>
                </g>
              </Show>
            </g>
          )
        }}
      </For>
    </svg>
  )
}
