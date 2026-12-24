import { algebra } from './algebra'
import { algorithms } from './algorithms'
import { analysis } from './analysis'
import type { IdsOf, RequiresOf, SkillTree, Track, Translated } from './define'
import { geometry } from './geometry'
import { numerical } from './numerical'
import { python } from './python'

export { tracks, type Track, type Translated } from './define'
export * from './mastery'

const trees = [algebra, analysis, geometry, numerical, python, algorithms] as const

type Domain = (typeof trees)[number]
type Ids = Domain extends infer D ? (D extends unknown ? IdsOf<D> : never) : never
/**
 * The id of a skill, such as `'algebra/factoring'`.
 * Through `Exclude`, which changes nothing, an editor names it rather than writing out the whole tree of skills.
 */
export type SkillId = Exclude<Ids, never>
type Prerequisite = Domain extends infer D ? (D extends unknown ? RequiresOf<D> : never) : never
type UnknownPrerequisite = Exclude<Prerequisite, Ids>
// A prerequisite that names no skill fails here, its id in the error.
export const prerequisitesExist: [UnknownPrerequisite] extends [never]
  ? true
  : UnknownPrerequisite = true

export type Skill = {
  id: SkillId
  label: Translated
  parent?: SkillId
  children: readonly SkillId[]
  requires: readonly SkillId[]
  /** Its own tracks, or else those it inherits from its parent. */
  tracks: readonly Track[]
}

function flatten(tree: SkillTree, parent: Skill | undefined, into: Map<SkillId, Skill>) {
  for (const [key, definition] of Object.entries(tree)) {
    const id = key as SkillId
    if (into.has(id)) throw new Error(`The skill ${id} is defined twice`)
    const skill: Skill = {
      id,
      label: definition.label,
      parent: parent?.id,
      children: Object.keys(definition.children ?? {}) as SkillId[],
      requires: (definition.requires ?? []) as SkillId[],
      tracks: definition.tracks ?? parent?.tracks ?? [],
    }
    into.set(id, skill)
    flatten(definition.children ?? {}, skill, into)
  }
  return into
}

export const skills: ReadonlyMap<SkillId, Skill> = trees.reduce<Map<SkillId, Skill>>(
  (all, domain) => flatten(domain, undefined, all),
  new Map(),
)

export function isSkillId(value: unknown): value is SkillId {
  return typeof value === 'string' && skills.has(value as SkillId)
}

export function getSkill(id: SkillId): Skill {
  const skill = skills.get(id)
  if (!skill) throw new Error(`Unknown skill ${id}`)
  return skill
}

/** Its parent, then its parent's parent, up to a skill without one. */
export function ancestors(id: SkillId): SkillId[] {
  const parent = getSkill(id).parent
  return parent ? [parent, ...ancestors(parent)] : []
}

export function descendants(id: SkillId): SkillId[] {
  return getSkill(id).children.flatMap((child) => [child, ...descendants(child)])
}

/** The skills that require it directly. */
export function dependents(id: SkillId): SkillId[] {
  return [...skills.values()].filter((skill) => skill.requires.includes(id)).map((s) => s.id)
}

/** Whether `id` is `ancestor` or in its subgraph. */
export function isWithin(id: SkillId, ancestor: SkillId) {
  return id === ancestor || ancestors(id).includes(ancestor)
}

/** The skills shown for a class, a year or a topic: a selection of the shared graph. */
export type View = ReadonlySet<SkillId>

/**
 * A view: the skills of some tracks, plus some skills, minus others.
 * Naming a skill names its whole subgraph.
 *
 * @example
 * export const skills = defineView({ tracks: ['6M4'], skills: ['algebra/completing-the-square'] })
 */
export function defineView(definition: {
  tracks?: readonly Track[]
  skills?: readonly SkillId[]
  remove?: readonly SkillId[]
}): View {
  const view = new Set<SkillId>()
  for (const skill of skills.values()) {
    if (skill.tracks.some((track) => definition.tracks?.includes(track))) view.add(skill.id)
  }
  for (const id of definition.skills ?? []) {
    for (const skill of [id, ...descendants(id)]) view.add(skill)
  }
  for (const id of definition.remove ?? []) {
    for (const skill of [id, ...descendants(id)]) view.delete(skill)
  }
  return view
}

const domain = <const Id extends string>(id: Id, label: Translated, tree: SkillTree) => ({
  id,
  label,
  view: defineView({ skills: Object.keys(tree) as SkillId[] }),
})

/** The whole graph, one domain per file: `/skills` shows the domains, each opening its own skills. */
export const domains = [
  domain('algebra', { fr: 'Algèbre', en: 'Algebra' }, algebra),
  domain('analysis', { fr: 'Analyse', en: 'Analysis' }, analysis),
  domain('geometry', { fr: 'Géométrie', en: 'Geometry' }, geometry),
  domain('numerical', { fr: 'Méthodes numériques', en: 'Numerical methods' }, numerical),
  domain('python', { fr: 'Python', en: 'Python' }, python),
  domain('algorithms', { fr: 'Algorithmique', en: 'Algorithms' }, algorithms),
] as const

export type SkillDomain = (typeof domains)[number]
export type DomainId = SkillDomain['id']

export function getDomain(id: string): SkillDomain | undefined {
  return domains.find((domain) => domain.id === id)
}

/** The domain whose file defines a skill, whatever its id starts with. */
export function findDomain(id: SkillId): SkillDomain {
  return domains.find((domain) => domain.view.has(id))!
}

/** The skills of several views, such as the courses of a year. */
export function union(...views: View[]): View {
  return new Set(views.flatMap((view) => [...view]))
}

/**
 * A course's skills, by the session that teaches them.
 * Naming a skill names its whole subgraph, except the skills another session names.
 *
 * @example
 * export const course = defineCourse({
 *   '01-python': ['python/numpy'],
 *   '02-plots': ['python/numpy/linspace', 'python/plotting'],
 * })
 */
export function defineCourse<const S extends string>(taught: Record<S, readonly SkillId[]>) {
  const sessions = Object.keys(taught) as S[]
  const view = defineView({ skills: sessions.flatMap((session) => taught[session]) })
  const findSession = (id: SkillId): S | undefined => {
    for (const skill of [id, ...ancestors(id)]) {
      const session = sessions.find((session) => taught[session].includes(skill))
      if (session) return session
    }
  }
  return {
    sessions,
    view,
    findSession,
    /** What a session teaches, without the skills that only group others. */
    listSkills: (session: S) =>
      [...view].filter((id) => getSkill(id).children.length === 0 && findSession(id) === session),
  }
}

export type Course<S extends string = string> = ReturnType<typeof defineCourse<S>>

export type GraphNode = {
  id: SkillId
  label: Translated
  /** The expanded skill it is drawn inside. */
  container?: SkillId
  expandable: boolean
  expanded: boolean
  /** A prerequisite from outside the view, drawn apart. */
  boundary: boolean
}

export type GraphEdge = { from: SkillId; to: SkillId }

/**
 * What a view shows when only the skills in `expanded` show their subgraph:
 * its top skills, the children of the expanded ones,
 * prerequisites moved to the nearest skill shown, from prerequisite to skill,
 * and the prerequisites from outside the view, as boundary nodes.
 */
export function visibleGraph(
  view: View = new Set(skills.keys()),
  expanded: ReadonlySet<SkillId> = new Set(),
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const nodes = new Map<SkillId, GraphNode>()
  const childrenInView = (id: SkillId) => getSkill(id).children.filter((child) => view.has(child))
  const show = (id: SkillId, container?: SkillId) => {
    const isExpanded = expanded.has(id) && childrenInView(id).length > 0
    nodes.set(id, {
      id,
      label: getSkill(id).label,
      container,
      expandable: childrenInView(id).length > 0,
      expanded: isExpanded,
      boundary: false,
    })
    if (isExpanded) for (const child of childrenInView(id)) show(child, id)
  }
  for (const id of view) {
    const parent = getSkill(id).parent
    if (!parent || !view.has(parent)) show(id)
  }

  // Within the view, a skill's ancestors are in the view up to a top skill, which is shown.
  const shownAs = (id: SkillId): SkillId => {
    const parent = getSkill(id).parent
    return nodes.has(id) || !parent ? id : shownAs(parent)
  }

  const edges = new Map<string, GraphEdge>()
  for (const id of view) {
    for (const prerequisite of getSkill(id).requires) {
      const to = shownAs(id)
      let from = prerequisite
      if (view.has(prerequisite)) from = shownAs(prerequisite)
      else if (!nodes.has(prerequisite)) {
        nodes.set(prerequisite, {
          id: prerequisite,
          label: getSkill(prerequisite).label,
          expandable: false,
          expanded: false,
          boundary: true,
        })
      }
      if (from !== to) edges.set(`${from} ${to}`, { from, to })
    }
  }
  return { nodes: [...nodes.values()], edges: [...edges.values()] }
}
