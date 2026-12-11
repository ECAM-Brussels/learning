import { Boundary, CourseSkillMap, SkillsBySession } from '@learning/components'
import { getMyMastery } from '@learning/core'
import { pageEntry, paths } from '@learning/ecam/router'
import { createMemo } from 'solid-js'
import { course } from './_sessions'

type Session = (typeof course.sessions)[number]
const href = (session: Session) => paths.MN1M[session]()

export function CourseSkills() {
  const mastery = createMemo(() => getMyMastery('/MN1M'), { name: 'course-mastery' })
  return (
    <Boundary>
      <CourseSkillMap
        course={course}
        expanded={['numerical/differentiation', 'numerical/optimisation']}
        mastery={mastery()}
        href={href}
        skillHref={(id) => paths.skills(id)()}
      />
      <details>
        <summary class="cursor-pointer text-cyan-800">Compétences par séance</summary>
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
