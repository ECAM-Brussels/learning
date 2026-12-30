import {
  Boundary,
  cn,
  CourseProgress,
  heroButton,
  ProgressBar,
  ProgressCount,
  useLang,
} from '@learning/components'
import { useLocation } from '@solidjs/router'
import { maxBy } from 'es-toolkit'
import { createMemo, Show, useContext } from 'solid-js'
import { getUser } from '../auth'
import { hasPermissions } from '../auth/permissions'
import { normalizeUrl } from '../pages/pages'
import { TeacherLinks } from './context'
import { getMyProgress, type PageProgress } from './progress.remote'

/** The course an address belongs to, `/MN1M` for `/MN1M/03-diff`. */
const findCourse = (url: string) => `/${url.split('/')[1] ?? ''}`

const signIn = {
  fr: 'Connectez-vous pour suivre votre progression.',
  en: 'Log in to follow your progress.',
}

const byStudent = { fr: 'Résultats par étudiant·e', en: 'Results by student' }

/**
 * The reader's progress in a course, which opens onto each of its pages:
 * the course of the current page unless `course` gives its address, such as `/MN1M`.
 * A teacher also finds a link to each student's results in the course.
 *
 * @example
 * import { MyProgress } from '@learning/core'
 *
 * <MyProgress />
 */
export function MyProgress(props: { course?: string; open?: boolean }) {
  const location = useLocation()
  const lang = useLang()
  const course = () => props.course ?? findCourse(location.pathname)
  const user = createMemo(() => getUser(), { name: 'my-progress-user' })
  const pages = createMemo(async () => (await getMyProgress(course())) ?? [], {
    name: 'my-course-progress',
  })
  return (
    <Boundary>
      <Show when={user()} fallback={<p class="text-sm text-gray-500">{signIn[lang()]}</p>}>
        <Show when={pages()[0]}>
          {(first) => (
            <CourseProgress
              title={first().course ?? first().title}
              pages={pages()}
              open={props.open ?? true}
            />
          )}
        </Show>
        <ByStudentLink course={course()} />
      </Show>
    </Boundary>
  )
}

function ByStudentLink(props: { course: string }) {
  const lang = useLang()
  const links = useContext(TeacherLinks)
  const isTeacher = createMemo(() => hasPermissions(['exercise:read']), {
    name: 'my-progress-is-teacher',
  })
  return (
    <Show when={links && isTeacher() && links}>
      {(links) => (
        <p class="not-prose mt-1 text-right text-sm">
          <a href={links().course(props.course)} class="text-sky-800 hover:underline">
            {byStudent[lang()]}
          </a>
        </p>
      )}
    </Show>
  )
}

/** The reader's progress on one page, such as on the card that leads to it; nothing for a guest, or on a page without exercises. */
export function MyPageProgress(props: { url: string; class?: string }) {
  const url = () => normalizeUrl(props.url)
  const page = createMemo(
    async () => {
      const target = url()
      return (await getMyProgress(findCourse(target)))?.find((page) => page.url === target)
    },
    { name: 'my-page-progress' },
  )
  return (
    <Boundary>
      <Show when={page()?.exercises.length ? page() : undefined}>
        {(page) => (
          <div class={cn('flex items-center gap-3', props.class)}>
            <ProgressBar exercises={page().exercises} />
            <ProgressCount exercises={page().exercises} />
          </div>
        )}
      </Show>
    </Boundary>
  )
}

/** Whether the reader answered an exercise of the page: opening it saves its exercises without answering any. */
export const isAnswered = (page: PageProgress) => page.exercises.some((e) => e.status !== 'todo')

/** The page whose exercises the reader answered last. */
export const findLastPage = (pages: readonly PageProgress[]): PageProgress | undefined =>
  maxBy(
    pages.filter((page) => page.lastActive && isAnswered(page)),
    (page) => page.lastActive?.getTime() ?? 0,
  )

const continueLabels = {
  fr: { start: 'Commencer', resume: 'Continuer' },
  en: { start: 'Start', resume: 'Continue' },
}

/**
 * The main link of a course's hero: to the page the reader answered last, named below it,
 * or to `start`, the course's first page, for a guest or a student who hasn't answered any.
 *
 * @example
 * <ContinueLink course="/MN1M" start={paths.MN1M['01-python']()} />
 */
export function ContinueLink(props: { course: string; start: string }) {
  const lang = useLang()
  const last = createMemo(
    async () => findLastPage((await getMyProgress(props.course)) ?? []) ?? null,
    { name: 'course-last-page' },
  )
  const start = () => (
    <a href={props.start} class={heroButton}>
      {continueLabels[lang()].start}
    </a>
  )
  return (
    <Boundary fallback={start()}>
      <Show when={last()} fallback={start()}>
        {(page) => (
          <a href={page().url} class={heroButton}>
            {continueLabels[lang()].resume}
            <span class="block font-sans text-sm font-normal">{page().title}</span>
          </a>
        )}
      </Show>
    </Boundary>
  )
}
