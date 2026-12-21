import { BreadCrumbs, Heading, Meta, Page, SkillMap } from '@learning/components'
import { normalizeUrl } from '@learning/core'
import {
  ancestors,
  defineView,
  dependents,
  findDomain,
  getSkill,
  isSkillId,
  type SkillId,
} from '@learning/skills'
import { useLocation } from '@solidjs/router'
import type { JSX } from '@solidjs/web/jsx-runtime'
import { createMemo, For, Show } from 'solid-js'
import { paths } from '../../router'

/**
 * Every page under /skills: a skill's address shows what the graph says of it,
 * then the page written at that address, if any, such as `algebra/factoring/index.mdx`.
 */
export default function Layout(props: { children: JSX.Element }) {
  const location = useLocation()
  const skill = createMemo(
    () => {
      const id = normalizeUrl(decodeURIComponent(location.pathname)).replace(/^\/skills\/?/, '')
      return isSkillId(id) ? id : undefined
    },
    { name: 'skill-at-location' },
  )
  return (
    <Page home={paths.skills()}>
      <BreadCrumbs />
      <Meta href={paths.skills} title="Compétences">
        {/* Keyed by the id: another skill's page builds its levels again. */}
        <For each={skill() ? [skill()!] : []} fallback={props.children}>
          {(id) => (
            <Meta href={paths.skills(findDomain(id).id)()} title={findDomain(id).label.fr}>
              {levels([...ancestors(id).toReversed(), id], () => (
                <>
                  <SkillHeader id={id} />
                  {props.children}
                </>
              ))}
            </Meta>
          )}
        </For>
      </Meta>
    </Page>
  )
}

/** A level of the breadcrumbs for each ancestor of the skill, then the skill itself. */
function levels(ids: readonly SkillId[], content: () => JSX.Element): JSX.Element {
  const [id, ...rest] = ids
  if (!id) return content()
  return (
    <Meta href={paths.skills(id)()} title={getSkill(id).label.fr}>
      {levels(rest, content)}
    </Meta>
  )
}

function SkillLinks(props: { ids: readonly SkillId[] }) {
  return (
    <ul>
      <For each={props.ids}>
        {(id) => (
          <li>
            <a href={paths.skills(id)()}>{getSkill(id).label.fr}</a>
          </li>
        )}
      </For>
    </ul>
  )
}

function SkillHeader(props: { id: SkillId }) {
  const skill = () => getSkill(props.id)
  const needed = () => dependents(props.id)
  return (
    <>
      <Heading level={1}>{skill().label.fr}</Heading>
      <Show when={skill().tracks.length > 0}>
        <p>
          Au programme de{' '}: {skill().tracks.join(', ')}
        </p>
      </Show>
      <div class="grid grid-cols-1 gap-x-6 md:grid-cols-2">
        <Show when={skill().requires.length > 0}>
          <section>
            <Heading level={2}>Prérequis</Heading>
            <SkillLinks ids={skill().requires} />
          </section>
        </Show>
        <Show when={needed().length > 0}>
          <section>
            <Heading level={2}>Nécessaire pour</Heading>
            <SkillLinks ids={needed()} />
          </section>
        </Show>
      </div>
      <Show when={skill().children.length > 0 || skill().requires.length > 0}>
        <Heading level={2}>Comment l'acquérir</Heading>
        <SkillMap
          view={defineView({ skills: [props.id] })}
          expanded={[props.id]}
          href={(id) => paths.skills(id)()}
        />
      </Show>
    </>
  )
}
