import { isSkillId } from '@learning/skills'
import { useParams } from '@solidjs/router'
import { Show } from 'solid-js'
import { paths } from '../../router'

/** A skill without a page of its own: the layout shows what the graph says of it. */
export default function SkillPage() {
  const params = useParams<{ id: string }>()
  return (
    <Show
      when={isSkillId(params.id)}
      fallback={
        <p>
          Cette compétence n'existe pas. <a href={paths.skills()}>Voir toutes les compétences</a>
        </p>
      }
    >
      <p class="text-gray-500">Cette compétence n'a pas encore de page.</p>
    </Show>
  )
}
