import { SkillMap } from '@learning/components'
import { defineView } from '@learning/skills'
import { paths } from '../../router'

export const FactoringGraph = () => (
  <SkillMap
    view={defineView({ skills: ['algebra/factoring'] })}
    expanded={['algebra/factoring']}
    href={(id) => paths.skills(id)()}
  />
)
