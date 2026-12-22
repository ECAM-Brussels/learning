import { isWithin, type SkillId } from '@learning/skills'
import { useContext } from 'solid-js'
import { SkillContext } from '../context'
import type { StepProps, StepSchema, TypesOf } from '../stepProps'

/**
 * The skill a step practises: its own when fixed, or what its function finds within the `SkillContext` around it,
 * else the context's.
 */
export function useSkill<S extends StepSchema, B, A>(props: Pick<StepProps<S, B, A>, 'skill'>) {
  const contextSkill = useContext(SkillContext)
  const withinContext = (found: SkillId | undefined) =>
    !contextSkill || (found && isWithin(found, contextSkill)) ? found : contextSkill
  async function findSkill(data: TypesOf<S>['data']) {
    const skill = props.skill
    if (typeof skill === 'string') return skill
    let found: SkillId | undefined
    try {
      found = await skill?.(data)
    } catch (error) {
      // An answer is saved without its skill rather than not at all, for instance while SymAPI is down.
      console.error('Could not find the skill of a step', error)
    }
    return withinContext(found)
  }
  return { withinContext, findSkill }
}

export type StepSkill = ReturnType<typeof useSkill>
