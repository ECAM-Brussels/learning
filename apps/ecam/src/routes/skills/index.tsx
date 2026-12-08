import { Heading, SkillMap } from '@learning/components'
import { paths } from '../../router'

export default function Skills() {
  return (
    <>
      <Heading level={1}>Compétences</Heading>
      <p>
        Chaque flèche part d'une compétence vers celle qui en a besoin. Dépliez une compétence avec
        le bouton + pour voir celles qui la composent, ou cliquez sur son nom pour ouvrir sa page.
      </p>
      <SkillMap href={(id) => paths.skills(id)()} />
    </>
  )
}
