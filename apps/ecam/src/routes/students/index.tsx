import { faChevronRight } from '@fortawesome/free-solid-svg-icons'
import { Boundary, Fa, Meta, Skeleton, tw } from '@learning/components'
import { getStudents, hasPermissions, type PageEntry, type Student } from '@learning/core'
import { useSearchParams, type RouteDefinition } from '@solidjs/router'
import { createMemo, createSignal, For, Show } from 'solid-js'
import * as v from 'valibot'
import { courses } from '../../courses'
import pages from '../../pages.json'
import { paths } from '../../router'
import { dateFormat, roles } from '../_profile'
import { CourseTable } from './_course'

export const route = {
  search: v.object({ course: v.optional(v.string()) }),
  preload() {
    void hasPermissions(['exercise:read'])
  },
} satisfies RouteDefinition

/** The courses with exercises: those of `doc` and `skills` are no course's. */
const coursesWithExercises = courses.filter((course) =>
  Object.entries(pages as Record<string, PageEntry>).some(
    ([url, page]) => url.startsWith(`${course.url}/`) && page.sequences.length > 0,
  ),
)

export default function Students() {
  const canSee = createMemo(() => hasPermissions(['exercise:read']), { name: 'can-see-students' })
  const [params] = useSearchParams(paths.students)
  return (
    <Meta href={paths.students} title="Étudiant·es">
      <main class="rounded-b-xl bg-white p-8 shadow-sm">
        <h1 class="mb-6 text-3xl font-bold text-sky-900">Étudiant·es</h1>
        <Boundary>
          <Show
            when={canSee()}
            fallback={<p>Seul·es les enseignant·es peuvent voir le profil des étudiant·es.</p>}
          >
            <Courses current={params.course} />
            <Boundary
              fallback={
                <Skeleton label="Chargement des étudiant·es">
                  <Skeleton.Bar class="h-10" />
                  <Skeleton.Bar class="h-10" />
                  <Skeleton.Bar class="h-10" />
                  <Skeleton.Bar class="h-10" />
                </Skeleton>
              }
            >
              <Show when={params.course} fallback={<Directory />}>
                {(course) => <CourseTable course={course()} />}
              </Show>
            </Boundary>
          </Show>
        </Boundary>
      </main>
    </Meta>
  )
}

function Courses(props: { current?: string }) {
  const chip = (active: boolean) => [
    tw`rounded-full border px-3 py-1 text-sm`,
    active
      ? tw`border-sky-800 bg-sky-800 text-white`
      : tw`border-gray-300 text-gray-600 hover:border-sky-800 hover:text-sky-800`,
  ]
  return (
    <nav class="mb-6 flex flex-wrap gap-2" aria-label="Cours">
      <a href={paths.students} class={chip(!props.current)}>
        Tou·tes les étudiant·es
      </a>
      <For each={coursesWithExercises}>
        {(course) => (
          <a
            href={paths.students({ course: course.url })}
            class={chip(props.current === course.url)}
          >
            {course.title}
          </a>
        )}
      </For>
    </nav>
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
        {shown().length} {shown().length > 1 ? 'étudiant·es' : 'étudiant·e'}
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
                  class="group flex items-center gap-3 rounded-lg p-2 hover:bg-sky-50"
                >
                  <span class="min-w-0 flex-1">
                    <span class="flex items-center gap-2">
                      <span class="truncate font-bold text-sky-800">{student.name}</span>
                      <Show when={student.role !== 'student'}>
                        <span class="shrink-0 rounded-full bg-sky-100 px-2 text-xs text-sky-800">
                          {roles[student.role]}
                        </span>
                      </Show>
                    </span>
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
