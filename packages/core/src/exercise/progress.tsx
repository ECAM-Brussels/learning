import {
  Boundary,
  cn,
  CourseProgress,
  ProgressBar,
  ProgressCount,
  useLang,
} from '@learning/components'
import { useLocation } from '@solidjs/router'
import { createMemo, Show, useContext } from 'solid-js'
import { getUser } from '../auth'
import { normalizeUrl } from '../pages'
import { hasPermissions } from '../permissions'
import { TeacherLinks } from './context'
import { getMyProgress } from './progress.remote'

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

/** The reader's progress on one page, such as on the card that leads to it; nothing for a guest. */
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
      <Show when={page()}>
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
