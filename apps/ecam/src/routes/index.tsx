import { Boundary, Card, Carousel, cn, Hero, heroButton } from '@learning/components'
import { findLastPage, getMyProgress, getUser, isAnswered, login } from '@learning/core'
import { type RouteDefinition } from '@solidjs/router'
import { createMemo, For, Show } from 'solid-js'
import { courses, isCoursePage, type Course } from '../courses'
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
        <Opening />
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
function Opening() {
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

/** Exercises as students see them corrected, smaller in a `compact` hero. */
function Examples(props: { compact?: boolean }) {
  return (
    <Carousel
      label="Exemples d'exercices corrigés"
      slides={examples}
      autoPlay
      class={cn(
        'mx-auto w-full max-w-xl overflow-hidden rounded-2xl bg-white text-lg text-slate-800 shadow-2xl lg:mr-0',
        props.compact && 'text-base',
      )}
      slideClass={cn(
        'flex flex-col justify-center gap-5 p-6 *:my-0 sm:p-8 [&_.katex]:whitespace-nowrap [&_:not(pre)>code]:whitespace-nowrap',
        props.compact && 'gap-3 sm:p-5',
      )}
    />
  )
}

/** What the site is, and how to sign in. */
function Introduction() {
  return (
    <Hero title="Apprendre en pratiquant" aside={<Examples />}>
      <p class="mt-6 max-w-lg text-xl/relaxed text-sky-100">
        learning est une plateforme créée par des enseignant·es de l'ECAM, à Bruxelles. Les
        exercices y sont corrigés immédiatement, avec des pistes pour comprendre ses erreurs.
      </p>
      <button
        type="button"
        class={cn(heroButton, 'mt-8')}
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
    </Hero>
  )
}

/** A greeting, and the last page whose exercises the student answered, to go on from there. */
function Welcome(props: { name: string }) {
  const progress = createMemo(() => getMyProgress(), { name: 'welcome-progress' })
  const last = createMemo(
    () => findLastPage((progress() ?? []).filter((page) => isCoursePage(page.url))),
    { name: 'last-page' },
  )
  return (
    <Hero compact title={`Bonjour ${props.name}`} aside={<Examples compact />}>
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
            <a href={page().url} aria-describedby="last-page" class={cn(heroButton, 'mt-6')}>
              Continuer
            </a>
          </>
        )}
      </Show>
    </Hero>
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
    <ul class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      <For each={props.courses}>
        {(course) => (
          <li>
            <Card href={course.url} image={course.banner} label={course.code}>
              {course.title}
            </Card>
          </li>
        )}
      </For>
    </ul>
  )
}
