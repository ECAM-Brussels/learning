import {
  BreadCrumbs,
  Heading,
  Hero,
  Meta,
  Page,
  SkillConnections,
  SkillMap,
} from '@learning/components'
import { normalizeUrl } from '@learning/core'
import {
  ancestors,
  defineView,
  dependents,
  findDomain,
  getDomain,
  getSkill,
  isSkillId,
  type SkillId,
} from '@learning/skills'
import { useLocation } from '@solidjs/router'
import type { JSX } from '@solidjs/web/jsx-runtime'
import { createMemo, For, Match, Show, Switch } from 'solid-js'
import { paths } from '../../router'

/**
 * Every page under /skills: a skill's address shows what the graph says of it,
 * then the page written at that address, if any, such as `algebra/factoring/index.mdx`.
 * A skill's or a domain's hero opens the page, above its table of contents.
 */
export default function Layout(props: { children: JSX.Element }) {
  const location = useLocation()
  const path = createMemo(
    () => normalizeUrl(decodeURIComponent(location.pathname)).replace(/^\/skills\/?/, ''),
    { name: 'skills-path' },
  )
  const skill = createMemo(
    () => {
      const id = path()
      return isSkillId(id) ? id : undefined
    },
    { name: 'skill-at-location' },
  )
  return (
    <Page
      home={paths.skills()}
      hero={
        <Switch>
          <Match when={skill()}>{(id) => <SkillHero id={id()} />}</Match>
          <Match when={getDomain(path())}>
            {(domain) => (
              <Hero label="Compétences" title={domain().label.fr}>
                <p class="mt-5 text-xl/relaxed">
                  {domain().view.size} compétences, dans l'ordre où les apprendre.
                </p>
              </Hero>
            )}
          </Match>
        </Switch>
      }
    >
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

function SkillHero(props: { id: SkillId }) {
  const skill = () => getSkill(props.id)
  const isConnected = () => skill().requires.length > 0 || dependents(props.id).length > 0
  return (
    <Hero
      label={findDomain(props.id).label.fr}
      title={skill().label.fr}
      aside={
        isConnected() ? (
          <SkillConnections id={props.id} href={(id) => paths.skills(id)()} />
        ) : undefined
      }
    >
      <Show when={skill().tracks.length > 0}>
        <p class="mt-5 text-xl/relaxed">
          Au programme de{'\u00a0'}: {skill().tracks.join(', ')}
        </p>
      </Show>
    </Hero>
  )
}

/** How to acquire the skill: its parts and its prerequisites, opening the page below the hero. */
function SkillHeader(props: { id: SkillId }) {
  const skill = () => getSkill(props.id)
  return (
    <Show when={skill().children.length > 0 || skill().requires.length > 0}>
      <Heading level={2}>Comment l'acquérir</Heading>
      <SkillMap
        view={defineView({ skills: [props.id] })}
        expanded={[props.id]}
        href={(id) => paths.skills(id)()}
      />
    </Show>
  )
}
