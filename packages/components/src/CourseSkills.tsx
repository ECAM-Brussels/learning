import { getSkill, type Course, type Mastery, type SkillId } from '@learning/skills'
import { For, Show } from 'solid-js'
import { MasteryMark } from './MasteryMark'
import { useLang } from './Meta'
import { SkillMap, skillColor } from './SkillMap'

const legend = {
  fr: {
    todo: 'Pas commencée',
    started: 'En cours',
    mastered: 'Maîtrisée',
    next: 'À travailler ensuite',
  },
  en: {
    todo: 'Not started',
    started: 'In progress',
    mastered: 'Mastered',
    next: 'To work on next',
  },
}
const GREY = '#64748b'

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
  /** The student's mastery (`getMyMastery`), shown on each skill; null for a guest. */
  mastery?: Mastery | null
  href: (session: S) => string
  skillHref: (id: SkillId) => string
}) {
  const lang = useLang()
  return (
    <>
      <SkillMap
        view={props.course.view}
        expanded={props.expanded}
        mastery={props.mastery ?? undefined}
        href={(id) => {
          const session = props.course.findSession(id)
          return session ? props.href(session) : props.skillHref(id)
        }}
      />
      <Show when={props.mastery}>
        <ul class="not-prose mb-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-slate-600">
          <For each={['todo', 'started', 'mastered'] as const}>
            {(state) => (
              <li class="flex items-center gap-2">
                <svg viewBox="-8 -8 16 16" class="size-4" aria-hidden="true">
                  <MasteryMark state={state} color={GREY} />
                </svg>
                {legend[lang()][state]}
              </li>
            )}
          </For>
          <li class="flex items-center gap-2">
            <span class="h-4 w-6 rounded-sm border-2 border-slate-500" />
            {legend[lang()].next}
          </li>
        </ul>
      </Show>
    </>
  )
}

/** The skills each session of a course teaches, in the page's language. */
export function SkillsBySession<S extends string>(props: {
  course: Course<S>
  mastery?: Mastery | null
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
            <ul class={['space-y-1', { 'list-disc pl-5 marker:text-slate-300': !props.mastery }]}>
              <For each={props.course.listSkills(session)}>
                {(id) => (
                  <li class={{ 'flex gap-2': Boolean(props.mastery) }}>
                    <Show when={props.mastery}>
                      {(mastery) => {
                        const state = () => mastery()[id] ?? 'todo'
                        return (
                          <svg
                            viewBox="-8 -8 16 16"
                            class="mt-1 size-4 shrink-0"
                            role="img"
                            aria-label={legend[lang()][state()]}
                          >
                            <MasteryMark state={state()} color={skillColor(id)} />
                          </svg>
                        )
                      }}
                    </Show>
                    <span>
                      {label(id)}
                      {/* Without its group, "Finding a root" doesn't say how. */}
                      <Show when={getSkill(id).parent}>
                        {(parent) => (
                          <span class="text-sm text-slate-500"> – {label(parent())}</span>
                        )}
                      </Show>
                    </span>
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
