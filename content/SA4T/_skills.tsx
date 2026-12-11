import { Boundary, CourseSkillMap, SkillsBySession } from '@learning/components'
import { getMyMastery } from '@learning/core'
import { pageEntry, paths } from '@learning/ecam/router'
import { createMemo } from 'solid-js'
import { course } from './_sessions'

type Session = (typeof course.sessions)[number]
const href = (session: Session) => paths.SA4T[session]()

export function CourseSkills() {
  const mastery = createMemo(() => getMyMastery('/SA4T'), { name: 'course-mastery' })
  return (
    <Boundary>
      <CourseSkillMap
        course={course}
        mastery={mastery()}
        href={href}
        skillHref={(id) => paths.skills(id)()}
      />
      <details>
        <summary class="cursor-pointer text-cyan-800">Skills by session</summary>
        <SkillsBySession
          course={course}
          mastery={mastery()}
          href={href}
          title={(session) => pageEntry(href(session))?.title ?? session}
        />
      </details>
    </Boundary>
  )
}
