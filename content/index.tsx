import { Boundary } from '@learning/components'
import { getMyProgress } from '@learning/core'
import { courses, type Course } from '@learning/ecam/courses'
import { type RouteDefinition } from '@solidjs/router'
import { createMemo, For, Show } from 'solid-js'

export const route = {
  preload() {
    void getMyProgress()
  },
} satisfies RouteDefinition

export default function Home() {
  return (
    <main class="px-4 py-10 sm:px-8">
      <h1 class="mb-10 text-4xl font-bold text-sky-900">Cours</h1>
      <Boundary fallback={<CourseGrid courses={courses} />}>
        <Courses />
      </Boundary>
    </main>
  )
}

/** The courses whose exercises the student has answered, the latest first, then the others. */
function Courses() {
  const progress = createMemo(() => getMyProgress(), { name: 'home-progress' })
  const lastActive = createMemo(
    () => {
      const times = new Map<string, number>()
      for (const page of progress() ?? []) {
        // Opening a page saves its exercises without answering any.
        if (!page.lastActive || page.exercises.every((e) => e.status === 'todo')) continue
        const url = `/${page.url.split('/')[1]}`
        times.set(url, Math.max(times.get(url) ?? 0, page.lastActive.getTime()))
      }
      return times
    },
    { name: 'courses-last-active' },
  )
  const mine = createMemo(
    () =>
      courses
        .filter((course) => lastActive().has(course.url))
        .toSorted((a, b) => lastActive().get(b.url)! - lastActive().get(a.url)!),
    { name: 'my-courses' },
  )
  const others = createMemo(() => courses.filter((course) => !lastActive().has(course.url)), {
    name: 'other-courses',
  })
  return (
    <Show when={mine().length > 0} fallback={<CourseGrid courses={courses} />}>
      <section class="mb-12">
        <h2 class="mb-4 text-xl font-bold text-slate-700">Mes cours</h2>
        <CourseGrid courses={mine()} />
      </section>
      <Show when={others().length > 0}>
        <section>
          <h2 class="mb-4 text-xl font-bold text-slate-700">Autres cours</h2>
          <CourseGrid courses={others()} />
        </section>
      </Show>
    </Show>
  )
}

function CourseGrid(props: { courses: Course[] }) {
  return (
    <ul class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      <For each={props.courses}>
        {(course) => (
          <li>
            <a
              href={course.url}
              class="group flex h-full flex-col overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200 transition hover:shadow-lg hover:ring-sky-300 focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:outline-none"
            >
              <div class="h-44 overflow-hidden bg-linear-to-br from-sky-700 to-sky-900">
                <Show when={course.banner}>
                  {(banner) => (
                    <img
                      src={banner()}
                      alt=""
                      class="size-full object-cover transition duration-300 group-hover:scale-105 motion-reduce:transition-none"
                    />
                  )}
                </Show>
              </div>
              <div class="p-5">
                <p class="text-sm font-semibold text-sky-700">{course.code}</p>
                <h3 class="mt-1 text-xl font-bold text-slate-800 group-hover:text-sky-800">
                  {course.title}
                </h3>
              </div>
            </a>
          </li>
        )}
      </For>
    </ul>
  )
}
