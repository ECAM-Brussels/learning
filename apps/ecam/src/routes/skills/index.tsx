import { Meta, SkillMap } from '@learning/components'
import { paths } from '../../router'

export default function Skills() {
  return (
    <Meta href={paths.skills} title="Compétences">
      <main class="rounded-b-xl bg-white p-8 shadow-sm">
        <h1 class="mb-4 text-3xl font-bold text-sky-900">Compétences</h1>
        <p class="mb-6 max-w-prose">
          Chaque flèche part d'une compétence vers celle qui en a besoin. Dépliez une compétence
          avec le bouton + pour voir celles qui la composent, ou cliquez sur son nom pour ouvrir sa
          page.
        </p>
        <SkillMap href={(id) => paths.skills(id)()} />
      </main>
    </Meta>
  )
}
