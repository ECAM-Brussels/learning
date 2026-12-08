import { visibleGraph, type SkillId, type View } from '@learning/skills'
import { clientOnly } from '@solidjs/web'
import { createMemo, createSignal } from 'solid-js'
import { Boundary } from './Boundary'

const SkillGraph = clientOnly(() => import('./SkillGraph'), { lazy: true })

/**
 * A view of the skill graph whose skills expand and collapse, each linking to `href` of its id.
 * Without a view, the whole graph.
 *
 * @example
 * <SkillMap view={defineView({ skills: ['algebra/factoring'] })} expanded={['algebra/factoring']} href={(id) => paths.skills(id)()} />
 */
export function SkillMap(props: {
  view?: View
  expanded?: readonly SkillId[]
  href: (id: SkillId) => string
}) {
  // Derived from the props: a link to another skill's page starts again from what it expands.
  const [expanded, setExpanded] = createSignal<ReadonlySet<SkillId>>(
    () => new Set(props.expanded),
    { name: 'skill-map-expanded' },
  )
  const graph = createMemo(() => visibleGraph(props.view, expanded()), {
    name: 'skill-map-visible',
  })
  const toggle = (id: string) =>
    setExpanded((previous) => {
      const next = new Set(previous)
      if (!next.delete(id as SkillId)) next.add(id as SkillId)
      return next
    })
  return (
    <Boundary fallback={<p class="text-gray-500">Chargement du graphe...</p>}>
      <SkillGraph
        nodes={graph().nodes.map((node) => ({ ...node, href: props.href(node.id) }))}
        edges={graph().edges}
        onToggle={toggle}
      />
    </Boundary>
  )
}
