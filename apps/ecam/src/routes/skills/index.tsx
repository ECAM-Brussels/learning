import { CourseHome, Meta, SkillDomains } from '@learning/components'
import { paths } from '../../router'
import banner from './banner.svg'

export default function Skills() {
  return (
    <Meta toc={false}>
      <CourseHome
        title="Compétences"
        banner={banner}
        intro="Choisissez un domaine pour explorer ses compétences, et voir dans quel ordre les apprendre."
      >
        <SkillDomains href={(id) => paths.skills(id)()} />
      </CourseHome>
    </Meta>
  )
}
