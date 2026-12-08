import { Meta, SkillMap } from '@learning/components'
import {
  ancestors,
  defineView,
  dependents,
  getSkill,
  isSkillId,
  type Skill,
  type SkillId,
} from '@learning/skills'
import { useParams } from '@solidjs/router'
import { createMemo, For, Show } from 'solid-js'
import { paths } from '../../router'

export default function SkillPage() {
  const params = useParams<{ id: string }>()
  const skill = createMemo(() => (isSkillId(params.id) ? getSkill(params.id) : undefined), {
    name: 'skill',
  })
  return (
    <Meta href={paths.skills} title={skill()?.label ?? 'Compétence inconnue'}>
      <main class="rounded-b-xl bg-white p-8 shadow-sm">
        <Show
          when={skill()}
          fallback={
            <p>
              Cette compétence n'existe pas.{' '}
              <a href={paths.skills()} class="text-sky-700 underline">
                Voir toutes les compétences
              </a>
            </p>
          }
        >
          {(skill) => <SkillDetails skill={skill()} />}
        </Show>
      </main>
    </Meta>
  )
}

function SkillLinks(props: { ids: readonly SkillId[] }) {
  return (
    <ul class="list-disc pl-6">
      <For each={props.ids}>
        {(id) => (
          <li>
            <a href={paths.skills(id)()} class="text-sky-700 hover:underline">
              {getSkill(id).label}
            </a>
          </li>
        )}
      </For>
    </ul>
  )
}

function SkillDetails(props: { skill: Skill }) {
  const path = () => ancestors(props.skill.id).toReversed()
  const needed = () => dependents(props.skill.id)
  return (
    <>
      <nav class="mb-2 text-sm text-gray-500">
        <a href={paths.skills()} class="hover:underline">
          Compétences
        </a>
        <For each={path()}>
          {(id) => (
            <>
              {' › '}
              <a href={paths.skills(id)()} class="hover:underline">
                {getSkill(id).label}
              </a>
            </>
          )}
        </For>
      </nav>
      <h1 class="mb-4 text-3xl font-bold text-sky-900">{props.skill.label}</h1>
      <Show when={props.skill.tracks.length > 0}>
        <p class="mb-4">
          Au programme de{' '}: {props.skill.tracks.join(', ')}
        </p>
      </Show>
      <div class="mb-6 grid gap-6 md:grid-cols-2">
        <Show when={props.skill.requires.length > 0}>
          <section>
            <h2 class="mb-2 text-xl font-bold text-sky-900">Prérequis</h2>
            <SkillLinks ids={props.skill.requires} />
          </section>
        </Show>
        <Show when={needed().length > 0}>
          <section>
            <h2 class="mb-2 text-xl font-bold text-sky-900">Nécessaire pour</h2>
            <SkillLinks ids={needed()} />
          </section>
        </Show>
      </div>
      <Show when={props.skill.children.length > 0 || props.skill.requires.length > 0}>
        <h2 class="mb-2 text-xl font-bold text-sky-900">Comment l'acquérir</h2>
        <SkillMap
          view={defineView({ skills: [props.skill.id] })}
          expanded={[props.skill.id]}
          href={(id) => paths.skills(id)()}
        />
      </Show>
    </>
  )
}
