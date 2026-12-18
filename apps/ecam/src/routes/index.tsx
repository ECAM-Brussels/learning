import { Boundary, Carousel } from '@learning/components'
import { getMyProgress, getUser, login } from '@learning/core'
import { type RouteDefinition } from '@solidjs/router'
import { createMemo, For, Show } from 'solid-js'
import { courses, type Course } from '../courses'
import { paths } from '../router'
import Derivative from './_derivative.mdx'
import Pythagoras from './_pythagoras.mdx'
import Python from './_python.mdx'

export const route = {
  preload() {
    void getUser()
    void getMyProgress()
  },
} satisfies RouteDefinition

export default function Home() {
  return (
    <main class="px-4 pb-12 sm:px-8">
      <Boundary>
        <Heading />
      </Boundary>
      <Boundary fallback={<CourseGrid courses={courses} />}>
        <Courses />
      </Boundary>
      <footer class="mt-20 border-t border-slate-200 pt-6 text-sm text-slate-500">
        learning est un projet open source{'\u00a0'}: son code et ses cours sont{' '}
        <a
          class="text-sky-800 underline underline-offset-2 hover:text-sky-600"
          href="https://github.com/ECAM-Brussels/learning"
        >
          sur GitHub
        </a>
        , et sa{' '}
        <a class="text-sky-800 underline underline-offset-2 hover:text-sky-600" href={paths.doc}>
          documentation
        </a>{' '}
        explique aux enseignant·es comment y créer un cours.
      </footer>
    </main>
  )
}

/** The page's title, after what the site is for visitors who haven't signed in. */
function Heading() {
  const user = createMemo(() => getUser(), { name: 'home-user' })
  return (
    <Show
      when={user() === null}
      fallback={<h1 class="pt-12 pb-8 font-display text-4xl font-semibold text-sky-950">Cours</h1>}
    >
      <Introduction />
      <h2 class="pt-14 pb-6 font-display text-3xl font-semibold text-sky-950">Cours</h2>
    </Show>
  )
}

const examples = [
  { title: 'Analyse', content: Derivative },
  { title: 'Géométrie', content: Pythagoras },
  { title: 'Programmation', content: Python },
]

/** What the site is, beside exercises as its students see them corrected. */
function Introduction() {
  return (
    // The shadow spreads the background over the window's width, which the container doesn't reach.
    <section class="grid items-center gap-12 bg-sky-950 py-14 shadow-[0_0_0_100vmax_var(--color-sky-950)] [clip-path:inset(0_-100vmax)] lg:grid-cols-2 lg:py-16">
      <div>
        <h1 class="font-display text-5xl/tight font-semibold text-balance text-white lg:text-6xl">
          Apprendre en pratiquant
        </h1>
        <p class="mt-6 max-w-lg text-xl/relaxed text-sky-100">
          learning est une plateforme créée par des enseignant·es de l'ECAM, à Bruxelles. Les
          exercices y sont corrigés immédiatement, avec des pistes pour comprendre ses erreurs.
        </p>
        <button
          type="button"
          class="mt-8 cursor-pointer rounded-lg bg-white px-6 py-3 font-display text-lg font-semibold text-sky-950 transition-colors hover:bg-sky-100 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-sky-950 focus-visible:outline-none"
          onClick={async () => {
            await login({ provider: 'microsoft' })
          }}
        >
          Se connecter
        </button>
        <p class="mt-5 max-w-lg text-sky-200">
          Les étudiant·es de l'ECAM y sauvegardent leur progression. Les cours sont aussi
          accessibles sans compte{'\u00a0'}: vos réponses restent alors sur cet appareil.
        </p>
      </div>
      <Carousel
        label="Exemples d'exercices corrigés"
        slides={examples}
        class="w-full max-w-xl justify-self-center overflow-hidden rounded-2xl bg-white text-lg text-slate-800 shadow-2xl lg:justify-self-end"
        slideClass="flex flex-col justify-center gap-5 p-6 *:my-0 sm:p-8 [&_.katex]:whitespace-nowrap [&_:not(pre)>code]:whitespace-nowrap"
      />
    </section>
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
        <h2 class="mb-5 font-display text-2xl font-semibold text-slate-700">Mes cours</h2>
        <CourseGrid courses={mine()} />
      </section>
      <Show when={others().length > 0}>
        <section>
          <h2 class="mb-5 font-display text-2xl font-semibold text-slate-700">Autres cours</h2>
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
              <div class="h-52 overflow-hidden bg-linear-to-br from-sky-700 to-sky-900">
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
                <p class="text-sm text-slate-500">{course.code}</p>
                <h3 class="mt-1 font-display text-xl font-semibold text-slate-800 group-hover:text-sky-800">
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
