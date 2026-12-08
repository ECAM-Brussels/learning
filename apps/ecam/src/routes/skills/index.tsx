import { Heading, Meta, SkillDomains } from '@learning/components'
import { paths } from '../../router'

export default function Skills() {
  return (
    <Meta toc={false}>
      <Heading level={1}>Compétences</Heading>
      <p>
        Choisissez un domaine pour explorer ses compétences, et voir dans quel ordre les apprendre.
      </p>
      <SkillDomains href={(id) => paths.skills(id)()} />
    </Meta>
  )
}
