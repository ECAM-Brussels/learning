import { ancestors, descendants, getSkill, type SkillId, type View } from './index'

export type MasteryState = 'todo' | 'started' | 'mastered'

/** A student's state on the skills they have practised, groups left out. */
export type Mastery = Partial<Record<SkillId, MasteryState>>

const listLeaves = (id: SkillId, view: View) =>
  [id, ...descendants(id)].filter(
    (skill) => view.has(skill) && getSkill(skill).children.length === 0,
  )

/** The state of a skill, or of a group from the skills of the view that make it up. */
export function computeMastery(id: SkillId, mastery: Mastery, view: View) {
  const states = listLeaves(id, view).map((skill) => mastery[skill] ?? 'todo')
  const mastered = states.filter((state) => state === 'mastered').length
  let state: MasteryState = 'started'
  if (states.every((s) => s === 'todo')) state = 'todo'
  else if (mastered === states.length) state = 'mastered'
  return { state, mastered, total: states.length }
}

/**
 * Whether a skill is one to work on next: not mastered, while all its prerequisites are.
 * Those from outside the view don't count, since the course doesn't teach them.
 * A group is one to work on next when one of its skills is.
 */
export function isNext(id: SkillId, mastery: Mastery, view: View): boolean {
  return listLeaves(id, view).some(
    (leaf) =>
      mastery[leaf] !== 'mastered' &&
      [leaf, ...ancestors(leaf)]
        .flatMap((skill) => getSkill(skill).requires)
        .flatMap((prerequisite) => listLeaves(prerequisite, view))
        .every((prerequisite) => mastery[prerequisite] === 'mastered'),
  )
}
