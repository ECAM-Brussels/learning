import { faChevronRight } from '@fortawesome/free-solid-svg-icons'
import { Boundary, Fa, Meta } from '@learning/components'
import { getStudents, hasPermissions, type Student } from '@learning/core'
import { type RouteDefinition } from '@solidjs/router'
import { createMemo, createSignal, For, Show } from 'solid-js'
import { paths } from '../../router'
import { dateFormat } from '../_profile'

export const route = {
  preload() {
    void hasPermissions(['exercise:read'])
    void getStudents()
  },
} satisfies RouteDefinition

export default function Students() {
  const canSee = createMemo(() => hasPermissions(['exercise:read']), { name: 'can-see-students' })
  return (
    <Meta href={paths.students} title="Étudiants">
      <main class="rounded-b-xl bg-white p-8 shadow-sm">
        <h1 class="mb-6 text-3xl font-bold text-sky-900">Étudiants</h1>
        <Boundary>
          <Show
            when={canSee()}
            fallback={<p>Seuls les enseignants peuvent voir le profil des étudiants.</p>}
          >
            <Boundary fallback={<p class="text-gray-500">Chargement des étudiants...</p>}>
              <Directory />
            </Boundary>
          </Show>
        </Boundary>
      </main>
    </Meta>
  )
}

/** Lowercase and without accents, so that "eloise" finds Éloïse. */
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

function Directory() {
  const students = createMemo(() => getStudents(), { name: 'students' })
  const [search, setSearch] = createSignal('', { name: 'student-search' })
  const shown = createMemo(
    () => {
      const words = normalize(search()).split(/\s+/).filter(Boolean)
      return students().filter((student: Student) => {
        const text = normalize(`${student.name} ${student.email}`)
        return words.every((word) => text.includes(word))
      })
    },
    { name: 'shown-students' },
  )
  return (
    <>
      <input
        type="search"
        placeholder="Rechercher par nom ou adresse"
        aria-label="Rechercher un·e étudiant·e"
        class="mb-4 w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-sky-500 focus:outline-none"
        value={search()}
        onInput={(event) => setSearch(event.currentTarget.value)}
      />
      <p class="mb-2 text-sm text-gray-500">
        {shown().length} {shown().length > 1 ? 'étudiants' : 'étudiant·e'}
      </p>
      <Show
        when={shown().length > 0}
        fallback={<p class="text-gray-500">Aucun·e étudiant·e ne correspond à cette recherche.</p>}
      >
        <ul class="-mx-2 divide-y divide-gray-100">
          <For each={shown()}>
            {(student) => (
              <li>
                <a
                  href={paths.students(student.id)}
                  class="group flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-sky-50"
                >
                  <span class="min-w-0 flex-1">
                    <span class="block truncate font-bold text-sky-800">{student.name}</span>
                    <span class="block truncate text-sm text-gray-500">{student.email}</span>
                  </span>
                  <span class="shrink-0 text-right text-xs text-gray-500">
                    <Show when={student.lastActive} fallback="Aucun exercice ouvert">
                      {(date) => <>Actif·ve le {dateFormat.format(date())}</>}
                    </Show>
                  </span>
                  <Fa
                    icon={faChevronRight}
                    class="text-xs text-gray-300 group-hover:text-sky-800"
                  />
                </a>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </>
  )
}
