import { Heading, Meta, SkillMap } from '@learning/components'
import { getDomain, isSkillId } from '@learning/skills'
import { useParams } from '@solidjs/router'
import { Match, Switch } from 'solid-js'
import { paths } from '../../router'

/** A domain, such as `algebra`, or a skill without a page of its own, which the layout describes. */
export default function SkillPage() {
  const params = useParams<{ id: string }>()
  return (
    <Switch
      fallback={
        <p>
          Cette compétence n'existe pas. <a href={paths.skills()}>Voir toutes les compétences</a>
        </p>
      }
    >
      <Match when={getDomain(params.id)}>
        {(domain) => (
          <Meta href={paths.skills(domain().id)()} title={domain().label.fr} toc={false}>
            <Heading level={1}>{domain().label.fr}</Heading>
            <SkillMap view={domain().view} href={(id) => paths.skills(id)()} />
          </Meta>
        )}
      </Match>
      <Match when={isSkillId(params.id)}>
        <p class="text-gray-500">Cette compétence n'a pas encore de page.</p>
      </Match>
    </Switch>
  )
}
