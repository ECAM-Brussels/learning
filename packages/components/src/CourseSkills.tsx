import { getSkill, type Course, type SkillId } from '@learning/skills'
import { For, Show } from 'solid-js'
import { useLang } from './Meta'
import { SkillMap } from './SkillMap'

/**
 * The map of a course's skills (`defineCourse`), each leading to the session that teaches it,
 * or to `skillHref` for a prerequisite from outside the course.
 *
 * @example
 * <CourseSkillMap course={course} href={(session) => paths.MN1M[session]()} skillHref={(id) => paths.skills(id)()} />
 */
export function CourseSkillMap<S extends string>(props: {
  course: Course<S>
  /** The groups open at first. */
  expanded?: readonly SkillId[]
  href: (session: S) => string
  skillHref: (id: SkillId) => string
}) {
  return (
    <SkillMap
      view={props.course.view}
      expanded={props.expanded}
      href={(id) => {
        const session = props.course.sessionOf(id)
        return session ? props.href(session) : props.skillHref(id)
      }}
    />
  )
}

/** The skills each session of a course teaches, in the page's language. */
export function SkillsBySession<S extends string>(props: {
  course: Course<S>
  href: (session: S) => string
  title: (session: S) => string
}) {
  const lang = useLang()
  const label = (id: SkillId) => getSkill(id).label[lang()]
  return (
    <div class="not-prose my-6 grid gap-4 md:grid-cols-2">
      <For each={props.course.sessions}>
        {(session) => (
          <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 class="mb-2 text-lg">
              <a href={props.href(session)} class="text-cyan-800 hover:underline">
                {props.title(session)}
              </a>
            </h3>
            <ul class="list-disc space-y-1 pl-5 marker:text-slate-300">
              <For each={props.course.skillsOf(session)}>
                {(id) => (
                  <li>
                    {label(id)}
                    {/* Without its group, "Finding a root" doesn't say how. */}
                    <Show when={getSkill(id).parent}>
                      {(parent) => <span class="text-sm text-slate-500"> – {label(parent())}</span>}
                    </Show>
                  </li>
                )}
              </For>
            </ul>
          </section>
        )}
      </For>
    </div>
  )
}
