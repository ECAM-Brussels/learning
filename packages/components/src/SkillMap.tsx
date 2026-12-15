import {
  computeMastery,
  descendants,
  domains,
  findDomain,
  isNext,
  skills,
  visibleGraph,
  type DomainId,
  type Mastery,
  type SkillId,
  type View,
} from '@learning/skills'
import { clientOnly } from '@solidjs/web'
import { createMemo, createSignal, For } from 'solid-js'
import { Boundary } from './Boundary'
import { useLang, type Lang } from './Meta'

const SkillGraph = clientOnly(() => import('./SkillGraph'), { lazy: true })

/** Told apart by colour-blind readers in this order, that of `domains`. */
const colors: Record<DomainId, string> = {
  algebra: '#257de0',
  analysis: '#f47230',
  geometry: '#7c5cd6',
  numerical: '#00b894',
  python: '#f2a600',
  algorithms: '#ee7fac',
}

/** The colour of a skill's domain. */
export const skillColor = (id: SkillId) => colors[findDomain(id).id]

const everything: View = new Set(skills.keys())

function draw(
  view: View = everything,
  expanded: ReadonlySet<SkillId>,
  lang: Lang,
  mastery?: Mastery,
) {
  const { nodes, edges } = visibleGraph(view, expanded)
  return {
    edges,
    nodes: nodes.map((node) => ({
      ...node,
      label: node.label[lang],
      color: skillColor(node.id),
      size: descendants(node.id).filter((id) => view.has(id)).length,
      ...(mastery && !node.boundary
        ? {
            mastery: computeMastery(node.id, mastery, view),
            next: !node.expanded && isNext(node.id, mastery, view),
          }
        : {}),
    })),
  }
}

/**
 * A view of the skill graph whose skills expand and collapse, each linking to `href` of its id.
 * Without a view, the whole graph.
 * `mastery`, a student's, marks how far they are on each skill and those to work on next.
 * Its labels are in the page's language; wider than its page, it scrolls.
 *
 * @example
 * <SkillMap view={defineView({ skills: ['algebra/factoring'] })} expanded={['algebra/factoring']} href={(id) => paths.skills(id)()} />
 */
export function SkillMap(props: {
  view?: View
  expanded?: readonly SkillId[]
  mastery?: Mastery
  href: (id: SkillId) => string
}) {
  const lang = useLang()
  // Derived from the props: a link to another skill's page starts again from what it expands.
  const [expanded, setExpanded] = createSignal<ReadonlySet<SkillId>>(
    () => new Set(props.expanded),
    { name: 'skill-map-expanded' },
  )
  const graph = createMemo(() => draw(props.view, expanded(), lang(), props.mastery), {
    name: 'skill-map-visible',
  })
  const toggle = (id: string) =>
    setExpanded((previous) => {
      const next = new Set(previous)
      if (!next.delete(id as SkillId)) next.add(id as SkillId)
      return next
    })
  return (
    <Boundary
      fallback={
        <p class="text-gray-500">
          {lang() === 'en' ? 'Loading the graph...' : 'Chargement du graphe...'}
        </p>
      }
    >
      <SkillGraph
        nodes={graph().nodes.map((node) => ({ ...node, href: props.href(node.id) }))}
        edges={graph().edges}
        onToggle={toggle}
        class="my-6"
      />
    </Boundary>
  )
}

/**
 * The domains of the skill graph, each a card linking to `href` of its id,
 * with its top skills as dots whose names appear on hover.
 *
 * @example
 * <SkillDomains href={(id) => paths.skills(id)()} />
 */
export function SkillDomains(props: { href: (id: DomainId) => string }) {
  const lang = useLang()
  const count = (n: number) => `${n} ${lang() === 'en' ? 'skill' : 'compétence'}${n > 1 ? 's' : ''}`
  return (
    <div class="not-prose my-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      <For each={domains}>
        {(domain) => {
          const graph = createMemo(() => draw(domain.view, new Set(), lang()), {
            name: 'skill-domain-graph',
          })
          return (
            <a
              href={props.href(domain.id)}
              class="group relative flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:z-10 hover:border-slate-300 hover:shadow-md"
            >
              <span class="flex items-center gap-2.5 text-lg text-slate-800">
                <span class="size-3 rounded-full" style={{ background: colors[domain.id] }} />
                {domain.label[lang()]}
              </span>
              <span class="mt-0.5 text-sm text-slate-500">{count(domain.view.size)}</span>
              {/* The names are on the domain's page, as links. */}
              <span
                class="mt-4 flex min-h-56 flex-1 items-center justify-center"
                aria-hidden="true"
              >
                <Boundary fallback={<span />}>
                  <SkillGraph nodes={graph().nodes} edges={graph().edges} compact />
                </Boundary>
              </span>
            </a>
          )
        }}
      </For>
    </div>
  )
}
