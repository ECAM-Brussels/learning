import { SkillMap } from '@learning/components'
import { paths } from '@learning/ecam/router'
import { defineView } from '@learning/skills'

export const FactoringGraph = () => (
  <SkillMap
    view={defineView({ skills: ['algebra/factoring'] })}
    expanded={['algebra/factoring']}
    href={(id) => paths.skills(id)()}
  />
)
