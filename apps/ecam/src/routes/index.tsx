import { Boundary, Carousel, cn } from '@learning/components'
import { getMyProgress, getUser, login, type PageProgress } from '@learning/core'
import { type RouteDefinition } from '@solidjs/router'
import { createMemo, For, Show, type ParentComponent } from 'solid-js'
import { courses, type Course } from '../courses'
import { paths } from '../router'
import Construction from './_construction.mdx'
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
        <Hero />
      </Boundary>
      <Boundary fallback={<AllCourses />}>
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

/** What the site is for visitors who haven't signed in, and where to go on for the others. */
function Hero() {
  const user = createMemo(() => getUser(), { name: 'home-user' })
  return (
    <Show when={user()} fallback={<Introduction />}>
      {(user) => <Welcome name={user().name} />}
    </Show>
  )
}

const examples = [
  { title: 'Analyse', content: Derivative },
  { title: 'Géométrie', content: Construction },
  { title: 'Pythagore', content: Pythagoras },
  { title: 'Programmation', content: Python },
]

/**
 * A band as wide as the window, beside exercises as students see them corrected.
 * `compact` keeps the courses below within sight, for those who come for them:
 * it is less high, and leaves the exercises out on a small screen, where they would come first.
 */
const Band: ParentComponent<{ compact?: boolean }> = (props) => (
  // The shadow spreads the background over the window's width, which the container doesn't reach.
  <section
    class={cn(
      'grid items-center gap-12 bg-sky-950 py-14 shadow-[0_0_0_100vmax_var(--color-sky-950)] [clip-path:inset(0_-100vmax)] lg:grid-cols-2 lg:py-16',
      props.compact && 'py-10 lg:py-8',
    )}
  >
    <div>{props.children}</div>
    <Carousel
      label="Exemples d'exercices corrigés"
      slides={examples}
      autoPlay
      class={cn(
        'w-full max-w-xl justify-self-center overflow-hidden rounded-2xl bg-white text-lg text-slate-800 shadow-2xl lg:justify-self-end',
        props.compact && 'hidden text-base lg:block',
      )}
      slideClass={cn(
        'flex flex-col justify-center gap-5 p-6 *:my-0 sm:p-8 [&_.katex]:whitespace-nowrap [&_:not(pre)>code]:whitespace-nowrap',
        props.compact && 'gap-3 sm:p-5',
      )}
    />
  </section>
)

/** What the site is, and how to sign in. */
function Introduction() {
  return (
    <Band>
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
        Les étudiant·es de l'ECAM y sauvegardent leur progression. Les cours sont aussi accessibles
        sans compte{'\u00a0'}: vos réponses restent alors sur cet appareil.
      </p>
    </Band>
  )
}

const isAnswered = (page: PageProgress) => page.exercises.some((e) => e.status !== 'todo')

/** A greeting, and the last page whose exercises the student answered, to go on from there. */
function Welcome(props: { name: string }) {
  const progress = createMemo(() => getMyProgress(), { name: 'welcome-progress' })
  const last = createMemo(
    () =>
      (progress() ?? [])
        // Opening a page saves its exercises without answering any.
        .filter((page) => page.lastActive && isAnswered(page))
        .toSorted((a, b) => b.lastActive!.getTime() - a.lastActive!.getTime())[0],
    { name: 'last-page' },
  )
  return (
    <Band compact>
      <h1 class="font-display text-4xl/tight font-semibold text-balance text-white lg:text-5xl/tight">
        Bonjour {props.name}
      </h1>
      <Show
        when={last()}
        fallback={
          <p class="mt-5 max-w-lg text-xl/relaxed text-sky-100">
            Choisissez un cours ci-dessous pour commencer{'\u00a0'}: vos réponses y seront corrigées
            immédiatement et sauvegardées.
          </p>
        }
      >
        {(page) => (
          <>
            <p id="last-page" class="mt-5 max-w-lg text-xl/relaxed text-sky-100">
              <span class="block text-base text-sky-200">{page().course}</span>
              {page().title}
            </p>
            <a
              href={page().url}
              aria-describedby="last-page"
              class="mt-6 inline-block rounded-lg bg-white px-6 py-3 font-display text-lg font-semibold text-sky-950 transition-colors hover:bg-sky-100 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-sky-950 focus-visible:outline-none"
            >
              Continuer
            </a>
          </>
        )}
      </Show>
    </Band>
  )
}

/** The courses whose exercises the student has answered, the latest first, then the others. */
function Courses() {
  const progress = createMemo(() => getMyProgress(), { name: 'home-progress' })
  const lastActive = createMemo(
    () => {
      const times = new Map<string, number>()
      for (const page of progress() ?? []) {
        if (!page.lastActive || !isAnswered(page)) continue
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
    <Show when={mine().length > 0} fallback={<AllCourses />}>
      <section class="mt-10 mb-12">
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

function AllCourses() {
  return (
    <>
      <h2 class="pt-10 pb-6 font-display text-3xl font-semibold text-sky-950">Cours</h2>
      <CourseGrid courses={courses} />
    </>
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
